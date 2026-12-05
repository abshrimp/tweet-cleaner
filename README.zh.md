<h1 align="center">推文清理工具</h1>

<p align="center">
  <a href="README.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <strong>简体中文</strong> · <a href="https://tweet-cleaner.pages.dev/">网站</a>
</p>

<p align="center">
  <a href="https://github.com/abshrimp/tweet-cleaner/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/abshrimp/tweet-cleaner" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/abshrimp/tweet-cleaner" alt="License"></a>
  <a href="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml"><img src="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml/badge.svg?branch=main" alt="Test"></a>
  <img src="https://img.shields.io/badge/Languages-4-0078D4" alt="Languages">
</p>

一款非官方浏览器工具，用于按条件筛选、查看并批量删除自己在 X（原 Twitter）上发布的帖子，以及取消转发。主要通过书签脚本（Bookmarklet）运行，无需关联账号或输入密码。

<p align="center">
  <img src="assets/img/screenshot.webp" alt="推文清理工具截图" width="600">
</p>

## 功能

- 按发布日期、正文、帖子类型、互动数量、媒体等条件筛选和排除帖子
- 查看帖子列表、图片预览和展开后的链接，支持单独选择和批量选择
- 公开账号可选择通过 FxTwitter 获取帖子
- 在浏览器本地保存帖子，并即时筛选已保存的结果
- 从当前加载的 X JavaScript 中获取 API 定义，并按构建版本缓存
- 四档请求间隔、删除操作前确认以及遇到错误时停止
- 支持日语、英语、韩语和简体中文界面

## 使用方法

1. 打开[网站](https://tweet-cleaner.pages.dev/)，根据所用设备注册书签脚本。
2. 在浏览器中登录 X，运行已保存的书签。
3. 阅读使用注意事项，然后获取自己的帖子。
4. 设置筛选条件，选择要删除的帖子，最终确认后执行删除。

可在网站顶部或工具的“设置与数据”菜单中切换界面语言。初始语言遵循浏览器的语言偏好设置。

## 限制与注意事项

本项目不是 X 的官方服务，也与 X 无关联。非官方 API、浏览器行为或上游获取范围限制的变化可能影响工具的可用性。无法保证获取结果包含全部历史帖子。删除操作不可撤销，也无法保证避免账号受到使用限制。

对于通过 FxTwitter 获取的转发，如果无法确定转发时间，则使用原帖的发布时间。FxTwitter 请求遇到 HTTP 429 时，将按照 Retry-After 指定的时间等待后继续获取；若未指定，则从 10 秒开始进行指数退避。遇到其他网络错误或 X API 请求频率限制时，操作将停止，不会自动重试。

认证信息仅在 X 上处理。如果选择获取公开帖子，公开账号 ID 和用户名将传送至发布网站及 FxTwitter。详情请参阅[隐私说明（英语）](PRIVACY.en.md)。

## 开发

需要 Node.js 22 或更高版本。构建无需外部 npm 软件包。OGP 图片和图标保存在 `assets/` 中，并在构建时从本地复制。

```sh
npm test
npm run build
```

构建后，`bookmarklet/` 包含静态网站文件，`extension/` 包含适用于 Chromium 系浏览器的扩展程序。源代码位于 `src/`，构建脚本位于 `scripts/`，测试位于 `tests/`。

浏览器测试使用模拟数据，不会连接真实的 X 账号。

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python tests/browser_test.py
python tests/landing_test.py
python tests/bridge_browser_test.py
python tests/i18n_browser_test.py
python tests/image_loader_browser_test.py
```

## 部署

可通过 Cloudflare Pages 的 Git 集成功能部署网站。使用构建变量 `SHORTCUT_URL` 和 `PAYLOAD_IMAGE_URL` 分别指定快捷指令和源码归档的 URL。设置 `ADS_ENABLED=false` 可关闭广告（默认开启）。有关构建设置，请参阅[部署说明（英语）](DEPLOYMENT.en.md)。

## 问题反馈

请在 [GitHub Issues](https://github.com/abshrimp/tweet-cleaner/issues) 中提供浏览器名称、复现步骤和错误消息。请勿附上 Cookie、认证请求头或非公开帖子数据。

### 源码图片归档

`npm run build` 还会生成 `artifacts/cleanup.png`，并输出用于发布的副本 `cleanup.png` 和清单文件 `payload.json`。通过 gzip 压缩的 UTF-8 源码与长度头部和 SHA-256 完整性校验信息一起存储在无损 RGB PNG 图片中。可在本地执行以下命令恢复源码：

```sh
node scripts/image-archive.mjs decode artifacts/cleanup.png recovered.js
```

所有书签脚本注册方式均采用精简的图片加载器。加载器恢复源码，校验注册时固定的 SHA-256 值，然后以经典脚本（classic script）的方式运行。页面必须提供可用的脚本 nonce。载荷更新后需要重新注册书签脚本。如果 X 的 CSP 或 CORS 阻止加载，请使用扩展程序。请勿调整图片尺寸或重新编码图片。

## 许可证

本项目源代码依据 [MIT License](LICENSE) 发布。第三方商标和素材的相关权利归各自权利人所有。
