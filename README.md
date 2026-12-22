# spark-sweep

SparkSweep（星火扫雷）是一款用 Tauri 2、Vue 3 和 TypeScript 构建的离线桌面扫雷游戏。支持五档预设难度和最大 40 × 40 的自定义棋盘，可用鼠标或键盘操作。

界面和预设难度沿用原版扫雷 HTML，游戏规则位于 `src/game.ts`。

## 本地开发

需要 Node.js 22.18+、npm、稳定版 Rust 和对应平台的 [Tauri 系统依赖](https://v2.tauri.app/start/prerequisites/)。如果刚用 rustup 安装 Rust 且终端找不到 cargo，在 macOS 上先执行 `source "$HOME/.cargo/env"`。

```sh
npm ci
npm run tauri dev
```

运行 `npm run tauri build` 构建当前平台的安装包。产物在 `src-tauri/target/release/bundle/`。仅开发前端时使用 `npm run dev`。

## 验证

- `npm test` 运行规则测试。
- `npm run build` 检查类型并打包前端。
- 启动 `npm run dev` 后，在另一终端执行 `npm run test:ui`。界面测试默认使用本机 Google Chrome。运行 `npx playwright install webkit` 后，可用 `BROWSER=webkit npm run test:ui` 验证 WebKit。

## 操作

- 左键或 Enter 翻格，方向键移动。首次翻格开始计时。
- 按住 Ctrl 或 Shift 时，点击未翻开的格子可切换旗子，点击已翻开的数字仍可快速清理。键盘 Enter 遵循相同规则。松开修饰键后恢复原模式。点击插旗按钮可保持标记模式，Esc 退出。右键、F 或触屏长按可直接切换旗子。
- 按住数字可预览周围未标记的格子，移出后松开可取消。旗数匹配时单击数字会快速翻格，错旗可能导致踩雷。
- 底栏显示已翻开的安全格数量和安全格总数。右下角可缩小、适应窗口或放大棋盘。
- 点击当前难度保留进度。按 F2 或点击重新开始可重开。误重开或切换难度后，在新局首次翻格或插旗前可用“恢复上局”、⌘Z 或 Ctrl+Z 返回上一局。计时从原来的开局时刻继续计算。恢复记录仅在当前窗口保留。

## 大师模式性能回归

先执行 `npm run build`，再用 `npx vite preview --port 1420 --strictPort` 启动生产版预览。以下命令在另一终端运行。测量时避免同时执行其他测试或编译。

- `BROWSER=webkit npm run test:number` 验证按住预览、快速清理、旗数不匹配、取消、重开和减少动态效果。
- `BROWSER=webkit npm run test:explosion` 检查爆心首帧、逐颗引爆、途中重开和减少动态效果。每帧最多点燃一颗新雷，只有未插旗的雷参与连锁爆炸。
- `BROWSER=webkit npm run test:wave` 验证 40 × 40 棋盘上展开波的方向、遮盖区域、操作打断、恢复上局和减少动态效果。
- `BROWSER=webkit npm run bench:interaction` 在固定雷局上测试大师模式连续按下和松开数字，以及 40 × 40 棋盘一次翻开 1564 格的处理耗时和帧间隔。
- `BROWSER=webkit npm run bench:master` 在相同的 24 × 36 棋盘上运行三轮，分别记录输入处理与布局耗时、帧间隔。默认窗口为 980 × 720。省略环境变量可用本机 Chrome 复测。
- `URL` 可以指向另一个本机预览地址，便于比较版本。测试只在页面内固定随机序列，正式游戏仍会随机布雷。

`src/board.ts` 维护可聚焦的原生格子按钮，复用同尺寸棋盘。游戏逻辑返回本次翻开的索引，日常操作不需要重绘整盘。`src/tiles.ts` 为当前格子尺寸生成可平铺的图案。单次翻开超过 12 格时，`src/wave.ts` 按离点击位置的距离分批移除覆盖图案，共用一张画布。`src/explosion.ts` 在踩雷时临时创建一张画布，距离爆心越远的地雷越晚起爆。动画结束或切换棋盘时释放画布。
