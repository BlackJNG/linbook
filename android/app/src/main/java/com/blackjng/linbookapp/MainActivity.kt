package com.blackjng.linbookapp

import android.os.Bundle
import android.view.KeyEvent
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import androidx.appcompat.app.AppCompatActivity

/**
 * 布克AI TV版 —— 极简 WebView 外壳
 * 加载 assets 内的 tv.html，支持遥控器按键（WebView 内的 tv.js 处理方向键/确认键）。
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                // 页面加载后聚焦 body，确保遥控器按键能被 tv.js 捕获
                view?.requestFocus()
            }
            // 站内游戏页在 WebView 内打开
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean = false
        }
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        web.loadUrl("file:///android_asset/tv.html")
    }

    // 遥控器返回键：交回给网页处理（关闭播放器），网页不消费时退出
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            web.evaluateJavascript(
                "(function(){var p=document.getElementById('player');" +
                "if(p&&p.classList.contains('show')){document.getElementById('pBack').click();return true;}" +
                "return false;})()"
            ) { result ->
                if (result != "true") finish()
            }
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
