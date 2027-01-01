# spark-sweep

SparkSweep（星火扫雷）是一款用 Tauri 2、Vue 3 和 TypeScript 构建的离线桌面扫雷游戏。支持五档预设难度和最大 40 × 40 的自定义棋盘，可用鼠标或键盘操作。

[下载最新版本](https://github.com/winnerwly/spark-sweep/releases/latest) · Windows x64 安装程序和 macOS 通用磁盘映像。安装说明与校验值见发布页。

桌面版采用像素风格的山谷场景，支持日夜切换、通关烟花、全盘连锁爆炸和个人最佳成绩榜。场景图片、图标和数字均随应用打包，游玩无需联网。

## 项目结构

| 目录                                    | 职责                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [src/game](src/game/)                   | `engine.ts` 实现游戏规则，`useGameSession.ts` 管理计时与重开，`records.ts` 保存和排序通关记录          |
| [src/board](src/board/)                 | `BoardView.ts` 更新格子，`useBoard.ts` 管理布局、缩放和焦点，`useBoardInput.ts` 处理鼠标、触摸和快捷键 |
| [src/board/effects](src/board/effects/) | `wave.ts` 绘制大面积展开，`explosion.ts` 绘制从踩雷位置向外扩散的爆炸                                  |
| [src/components](src/components/)       | 难度菜单、计数器、状态栏、自定义棋盘、个人记录和通关烟花                                               |
| [src/assets](src/assets/)               | 日夜场景与标题图片。像素图标和数字定义在 [pixel.ts](src/pixel.ts)                                      |
| [src/styles](src/styles/)               | `index.css` 按顺序引入基础样式、控件、面板、棋盘、动效和响应式布局                                     |
| [src-tauri](src-tauri/)                 | Rust 桌面入口、窗口配置和打包资源，应用图标源文件为 `icons/icon.svg`                                   |
| [tests](tests/)                         | `unit/` 规则单测、`e2e/` 浏览器交互测试、`bench/` 性能基准                                             |

前端从 [main.ts](src/main.ts) 启动，由 [App.vue](src/App.vue) 连接游戏状态、棋盘和界面组件。Vue 渲染操作栏和状态栏，棋盘按钮由 `BoardView` 维护。每次翻格只更新游戏引擎返回的格子，切换到相同尺寸的棋盘时复用按钮。

## 本地开发

需要 Node.js 22.18+、npm、稳定版 Rust 和对应平台的 [Tauri 系统依赖](https://v2.tauri.app/start/prerequisites/)。如果刚用 rustup 安装 Rust 且终端找不到 cargo，在 macOS 上先执行 `source "$HOME/.cargo/env"`。

```sh
npm ci
npm run tauri dev
```

运行 `npm run tauri build` 构建当前平台的安装包。产物在 `src-tauri/target/release/bundle/`。仅开发前端时使用 `npm run dev`。

### macOS 拖拽安装窗口

打开 DMG 后，将左侧的「扫雷」拖到右侧的「应用程序」。两个图标由访达提供。可编辑的[安装背景](src-tauri/dmg/background.html)沿用游戏的山谷和标题。修改背景后，在装有 Chrome 的 Mac 上运行 `node src-tauri/dmg/render.mjs` 更新普通屏和 Retina 两份图片。窗口大小和图标坐标由 [Tauri 配置](src-tauri/tauri.conf.json) 中的 `bundle.macOS.dmg` 控制。

在仓库根目录执行以下命令可复现发布流程中的安装窗口。示例使用本机架构和临时签名，输出文件需使用新路径。打包脚本会只读挂载成品，校验签名、拖拽目标和图标位置，并用 macOS 解析访达的背景书签，确认能从该卷加载正确尺寸的图片。

```sh
npm run tauri build -- --bundles app
stage=$(mktemp -d)
ditto src-tauri/target/release/bundle/macos/扫雷.app "$stage/扫雷.app"
codesign --force --sign - "$stage/扫雷.app"
python3 -m venv "$stage/tools"
"$stage/tools/bin/python" -m pip install -r src-tauri/dmg/requirements.txt
mkdir -p release
"$stage/tools/bin/python" src-tauri/dmg/build.py "$stage/扫雷.app" release/星火扫雷.dmg
```

## 发布

推送与项目版本对应的标签（如 `v0.2.4`）会触发 [Release 工作流](.github/workflows/release.yml)。GitHub Actions 在 Windows 和 macOS 上分别测试并打包，两端成功后才创建公开 Release，附带安装包和 `SHA256SUMS.txt`。发布说明取自 `docs/releases/<标签>.md`，缺省时由 GitHub 自动生成。普通分支提交不会触发发布。

如果构建失败且尚未发布，可将修复后的工作流推到对应的 `release/v0.2.4` 这类重试分支。重试只从已有标签取源码，不会移动标签或覆盖已发布的版本。

## 验证

- `npm test` 运行游戏规则和个人记录测试。
- `npm run build` 检查类型并打包前端。
- 启动 `npm run dev` 后，在另一终端执行 `npm run test:e2e`，依次运行载入动画、界面、数字反馈、展开波和爆炸测试。只需检查基本操作时可运行 `npm run test:ui`。
- 浏览器脚本默认使用本机 Google Chrome。运行 `npx playwright install webkit` 后，可用 `BROWSER=webkit npm run test:e2e` 验证 WebKit。通过 `URL` 环境变量可指定其他预览地址。

## 操作

- 启动时点击画面，或按 Enter、空格、Esc 可跳过载入动画。开启系统的“减少动态效果”后会直接进入棋盘。重开和切换难度不会重播动画。
- 左键或 Enter 翻格，方向键移动。首次翻格开始计时。
- 左上角可选初级、中级、高级、专家、大师或自定义棋盘。右上角的月亮或太阳按钮切换日夜场景，应用会在本机记住选择。
- 按住 Ctrl 或 Shift 时，点击未翻开的格子可切换旗子，点击已翻开的数字仍可快速清理。键盘 Enter 遵循相同规则。松开修饰键后恢复原模式。点击插旗按钮可保持标记模式，Esc 退出。右键、F 或触屏长按可直接切换旗子。
- 按住数字可预览周围未标记的格子，移出后松开可取消。旗数匹配时单击数字会快速翻格，错旗可能导致踩雷。
- 底栏显示已翻开的安全格数量和安全格总数。右下角可缩小、适应窗口或放大棋盘。
- 点击当前难度保留进度。按 F2 或点击重新开始可重开。误重开或切换难度后，在新局首次翻格或插旗前可用“恢复上局”、⌘Z 或 Ctrl+Z 返回上一局。计时从原来的开局时刻继续计算。恢复记录仅在当前窗口保留。
- 点击「个人记录」查看总榜或各难度前十名。通关后点底部成绩可直接查看当前难度榜。查看榜单时本局继续计时，按 Esc 返回棋盘。
- 个人榜在本机保存每个模式用时最短的 10 局，同秒成绩按通关先后排序。每条记录包含用时、难度、通关日期和时间，自定义局还会显示棋盘尺寸和雷数。若系统禁止存储，成绩仅在当前窗口有效。
- 胜利时两侧会放烟花，踩雷时所有地雷依次引爆，包括已正确插旗的地雷。系统开启减少动态效果时直接显示结果。

## 大师模式性能回归

先执行 `npm run build`，再用 `npx vite preview --port 1420 --strictPort` 启动生产版预览。以下命令在另一终端运行。测量时避免同时执行其他测试或编译。

- `BROWSER=webkit npm run test:number` 验证按住预览、快速清理、旗数不匹配、取消、重开和减少动态效果。
- `BROWSER=webkit npm run test:explosion` 检查爆心首帧、全盘连锁爆炸、正确插旗和错旗、密集雷区、途中重开和减少动态效果。
- `BROWSER=webkit npm run test:wave` 验证 40 × 40 棋盘上展开波的方向、遮盖区域、操作打断、恢复上局和减少动态效果。
- `BROWSER=webkit npm run bench:interaction` 在固定雷局上测试大师模式连续按下和松开数字，以及 40 × 40 棋盘一次翻开 1564 格的处理耗时和帧间隔。
- `BROWSER=webkit npm run bench:master` 在相同的 24 × 36 棋盘上运行三轮，分别记录输入处理与布局耗时、帧间隔。默认窗口为 980 × 720。省略环境变量可用本机 Chrome 复测。

性能测试只在测试页面内固定随机序列，正式游戏仍会随机布雷。单次翻开超过 12 格时，共用一张画布按距离分批移除覆盖图案。动画结束或切换棋盘时释放画布。
