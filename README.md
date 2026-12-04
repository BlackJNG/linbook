# 布克AI（linbook）

儿童拼音 / 绘本 / 思维训练学习应用。多端可用：直接打开 `index.html`，或使用单文件版 `布克AI-单文件版.html`。

## 功能

- **书架**：2000+ 绘本 / 音频 / 视频书，分类浏览、搜索、收藏（红心）
- **拼音**：声母 / 韵母 / 整体认读真人发音，拼一拼随机出题
- **点读**：点字发音（真人音频优先，系统 TTS 兜底）
- **思维训练**：18 个小游戏（五子棋、数独、华容道等），本地化部署，免登录

## 数据

数据源在 `data/`（JSON），方便 TV 版等其他版本复用：

| 文件 | 说明 |
|---|---|
| `data/books.json` | 书单（id/name/cat/cover/kind/url/eps） |
| `data/video-covers.json` | 视频首帧封面（base64） |
| `data/pinyin-audio.json` | 拼音真人发音映射 |
| `data/games.json` | 思维训练游戏清单 |

## 部署

纯静态站点，直接部署到 GitHub Pages / Cloudflare Pages 即可，构建命令留空，根目录发布。

## 说明

内容资源来自公开渠道，仅作个人学习使用。
