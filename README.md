# 布克AI TV版（linbookapp）

适配电视遥控器的布克AI版本，目标设备：极米 Z7X / Z6X 及兼容 Android TV。

## 组成

- `tv.html` + `tv.js` + `tv-update.js`：电视版界面（横屏大卡片、方向键焦点导航、确认键打开）
- `data/`：JSON 数据源（与 linbook 共用）
- `games/`：18 个本地化思维训练游戏
- `android/`：Android WebView 外壳工程，把 TV 版打包成可安装的 APK
- `.github/workflows/release.yml`：打 tag 自动构建 APK、生成 update.json、发布 Release

## 遥控器操作

- 方向键：移动焦点
- 确认键（OK）：打开书 / 播放 / 发音
- 返回键：关闭播放器 / 退出

## 构建 APK

用 Android Studio 打开 `android/` 目录，或命令行：

```bash
cd android
./gradlew assembleRelease
```

签名密钥通过环境变量注入（不写入仓库）：
`KEYSTORE_FILE`、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD`。

## 自动更新

- TV 版启动时读取 GitHub Release 的 `latest/download/update.json`
- 版本更新时顶部显示「有新版」，确认后下载 APK
- 下载走多线路回退：GitHub 直连 → `v4.gh-proxy.org` → `ghfast.top`，适配国内网络
- 发布新版本：配置 4 个签名 secrets 后，推送 `v*` tag 即可自动构建并发布

更新机制参考 [hongguoTV](https://github.com/N3urda/hongguoTV) 的 `AppUpdates` 设计。

## 说明

内容资源来自公开渠道，仅作个人学习使用。
