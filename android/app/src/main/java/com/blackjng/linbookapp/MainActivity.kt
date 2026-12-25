package com.blackjng.linbookapp

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.webkit.DownloadListener
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

/**
 * 布克AI TV版 —— WebView 外壳
 * 加载 assets 内的 tv.html；遥控器按键由 tv.js 处理。
 * 通过 TVBridge 提供原生 APK 下载（DownloadManager，带系统进度通知）与自动安装。
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private var dm: DownloadManager? = null
    private var curId: Long = -1L
    private val installedIds = HashSet<Long>()
    private val handler = Handler(Looper.getMainLooper())
    private var poll: Runnable? = null
    private var receiverRegistered = false

    inner class TVBridge {
        @JavascriptInterface
        fun downloadApk(url: String, name: String) {
            runOnUiThread {
                val safeName = if (name.endsWith(".apk", true)) name else "linbookapp-update.apk"
                startDownload(url, safeName)
            }
        }
    }

    private fun js(code: String) {
        runOnUiThread {
            try { web.evaluateJavascript(code, null) } catch (e: Exception) {}
        }
    }

    private fun startDownload(url: String, name: String) {
        val manager = dm ?: return
        // 取消上一次仍在进行的下载，避免重复
        if (curId > 0) {
            try { manager.remove(curId) } catch (e: Exception) {}
        }
        js("window.TVUpdate&&window.TVUpdate.onProgress(0,'downloading');")
        try {
            val req = DownloadManager.Request(Uri.parse(url)).apply {
                setTitle("布克AI TV 更新")
                setDescription(name)
                setMimeType("application/vnd.android.package-archive")
                try {
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                } catch (e: Exception) {
                    setDestinationInExternalFilesDir(this@MainActivity, Environment.DIRECTORY_DOWNLOADS, name)
                }
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setAllowedOverMetered(true)
                setAllowedOverRoaming(true)
            }
            curId = manager.enqueue(req)
            startPolling(curId)
        } catch (e: Exception) {
            val msg = (e.message ?: "无法发起下载").replace("'", " ").replace("\n", " ")
            js("window.TVUpdate&&window.TVUpdate.onFail('$msg');")
        }
    }

    private fun startPolling(id: Long) {
        poll?.let { handler.removeCallbacks(it) }
        val task = object : Runnable {
            override fun run() {
                if (id != curId) return
                try {
                    val q = DownloadManager.Query().setFilterById(id)
                    val c = dm?.query(q)
                    if (c != null) {
                        try {
                            if (c.moveToFirst()) {
                                val statusIdx = c.getColumnIndex(DownloadManager.COLUMN_STATUS)
                                val doneIdx = c.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
                                val totalIdx = c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)
                                val status = if (statusIdx >= 0) c.getInt(statusIdx) else -1
                                val done = if (doneIdx >= 0) c.getLong(doneIdx) else 0L
                                val total = if (totalIdx >= 0) c.getLong(totalIdx) else 0L
                                val pct = if (total > 0) Math.min(99, (done * 100 / total).toInt()) else 0
                                when (status) {
                                    DownloadManager.STATUS_RUNNING,
                                    DownloadManager.STATUS_PENDING,
                                    DownloadManager.STATUS_PAUSED -> {
                                        js("window.TVUpdate&&window.TVUpdate.onProgress($pct,'downloading');")
                                        handler.postDelayed(this, 400)
                                        return
                                    }
                                    DownloadManager.STATUS_SUCCESSFUL -> {
                                        js("window.TVUpdate&&window.TVUpdate.onProgress(100,'done');")
                                        installApk(id)
                                        return
                                    }
                                    DownloadManager.STATUS_FAILED -> {
                                        js("window.TVUpdate&&window.TVUpdate.onFail('下载失败，请换代理线路重试');")
                                        return
                                    }
                                }
                            }
                        } finally {
                            c.close()
                        }
                    }
                } catch (e: Exception) {}
                handler.postDelayed(this, 600)
            }
        }
        poll = task
        handler.postDelayed(task, 400)
    }

    private fun installApk(id: Long) {
        if (installedIds.contains(id)) return
        installedIds.add(id)
        val uri: Uri? = try { dm?.getUriForDownloadedFile(id) } catch (e: Exception) { null }
        if (uri == null) {
            js("window.TVUpdate&&window.TVUpdate.onDone('下载完成，请到「下载」目录手动安装');")
            return
        }
        try {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
            js("window.TVUpdate&&window.TVUpdate.onDone('下载完成，正在安装新版本…');")
        } catch (e: Exception) {
            js("window.TVUpdate&&window.TVUpdate.onDone('已下载到「下载」目录，请手动打开安装');")
        }
    }

    private val onDownloadComplete = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val id = intent?.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) ?: -1L
            if (id > 0 && id == curId) {
                poll?.let { handler.removeCallbacks(it) }
                js("window.TVUpdate&&window.TVUpdate.onProgress(100,'done');")
                installApk(id)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        web = WebView(this)
        setContentView(web)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            try { allowFileAccessFromFileURLs = true } catch (e: Exception) {}
            try { allowUniversalAccessFromFileURLs = true } catch (e: Exception) {}
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = false
        }
        web.addJavascriptInterface(TVBridge(), "TVBridge")
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                view?.requestFocus()
            }
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                if (url != null && (url.contains(".apk") || url.contains("package-archive"))) {
                    startDownload(url, "linbookapp-update.apk")
                    return true
                }
                return false
            }
        }
        // 兼容网页直接触发的下载请求
        web.setDownloadListener { url, _, _, _, _ -> startDownload(url, "linbookapp-update.apk") }
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        web.loadUrl("file:///android_asset/tv.html")

        try {
            registerReceiver(onDownloadComplete, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE))
            receiverRegistered = true
        } catch (e: Exception) {}
    }

    // 遥控器返回键：交回给网页处理（关闭播放器/弹窗），网页不消费时退出
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            web.evaluateJavascript(
                "(function(){var p=document.getElementById('player');" +
                "if(p&&p.classList.contains('show')){document.getElementById('pBack').click();return true;}" +
                "var m=document.getElementById('updMask');" +
                "if(m&&m.classList.contains('show')){m.classList.remove('show');if(window.TVFocus&&window.TVFocus.rebuild)window.TVFocus.rebuild();return true;}" +
                "return false;})()"
            ) { result ->
                if (result != "true") finish()
            }
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        poll?.let { handler.removeCallbacks(it) }
        if (receiverRegistered) {
            try { unregisterReceiver(onDownloadComplete) } catch (e: Exception) {}
        }
        web.destroy()
        super.onDestroy()
    }
}
