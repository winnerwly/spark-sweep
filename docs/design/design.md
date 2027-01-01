# 星火扫雷 · 山谷日夜

[打开交互稿](prototype.html)　[日景 PNG](day.png)　[夜景 PNG](night.png)　[日景 SVG](day.svg)　[夜景 SVG](night.svg)

[macOS 安装窗口预览](install.png)使用游戏标题和日景背景。预览图按访达布局模拟，实际 DMG 中的应用图标、文件夹和名称由系统绘制。将「扫雷」拖到「应用程序」即可安装。

设计基于 980 × 720 的桌面窗口。两张 PNG 均按 2 倍尺寸导出。SVG 中的背景和标题是内嵌位图，控件、图标、数字和棋盘格可独立编辑。界面文字优先使用苹方，Windows 下回退至微软雅黑。

## 预览方式

用浏览器打开 `prototype.html` 即可离线体验。默认展示同一局中级游戏，已翻开 104 个安全格，9 面旗标记了 50 颗雷中的 9 颗。计时器从 01:36 起，在首次有效操作后继续走时。刷新页面可回到示例局面。

- 左上角可选五档难度或自定义棋盘。右上角的月亮和太阳切换日夜，问号打开操作说明。
- 金色回转箭头用于重开。新局首次操作前可从底栏恢复上局。
- 左键翻格，右键插旗。按住数字可预览相邻的未标记格。周围旗数与数字相符时，松开即可翻开这些格子。
- 底栏左侧可锁定插旗模式。右侧可缩放、适应窗口，放大后可以在棋盘上拖动。
- 翻开最后一个安全格时，三轮像素烟花会从两侧升起，持续约 3.7 秒。重开可立即结束动画。系统开启“减少动态效果”时仅显示通关文字。[观看烟花预览](victory.mp4)
- 踩雷后，冲击波会从踩中的格子向外扩散，引爆所有地雷，包括已标记的雷。红底标出踩中的雷，黄底标出插旗正确的雷，红叉标出错旗。放大时若有部分棋盘在窗口外，会自动缩回全盘。开启“减少动态效果”时直接显示雷位。[观看连锁爆炸预览](explosion.mp4)

## 个人记录

点击右上角的奖杯查看个人最佳成绩。默认展示总榜，也可以按初级、中级、高级、专家、大师、自定义分别查看前 10 名。通关后若进入当前模式的前十，点击棋盘下方的名次可直接打开对应榜单。

成绩按用时从短到长排列，以秒为单位。用时相同时，先通关的记录排在前面。每条记录包含难度和本地通关日期、时间，自定义局还会显示行列数和地雷数。查看榜单期间，本局继续计时。

成绩保存在当前浏览器的本地存储中，每种模式保留最快的 10 局。以下设计图使用示例数据，首次打开交互稿时榜单为空。

[日景效果图](records.png)　[夜景效果图](records-night.png)　[日景分层稿](records.svg)　[夜景分层稿](records-night.svg)

## 图层和配色

中级棋盘由 16 × 16 个 29 像素方格组成。未翻开的格子保留凸起的亮边，已翻开的格子用浅色细线划分。标记格同时使用黄色底和红旗图形。

| 图层 | 用途 |
| --- | --- |
| `landscape` | 山谷背景 |
| `header` | 标题、难度、个人记录、日夜切换、操作说明 |
| `popup` | 榜单、模式筛选和逐行成绩 |
| `console / counters` | 剩余雷数、重开、计时 |
| `console / game-board` | 棋盘边框和逐格图层，按行排列，从 `tile-0` 到 `tile-255` |
| `console / tools` | 插旗模式、翻格进度和缩放 |

| 用途 | 日景 | 夜景 |
| --- | --- | --- |
| 面板 | `#FFF2D1` | `#364779` |
| 文字 | `#20344A` | `#FFF3CD` |
| 未翻开 | `#66D9B2` | `#5278B9` |
| 已翻开 | `#FFF3D4` | `#202D50` |
| 旗子底色 | `#FFD673` | `#F3B54A` |

## 插画生成记录

背景与标题使用内置 ImageGen 生成。夜景以日景背景为参照。棋盘局面来自项目的扫雷引擎。

<details>
<summary>日景背景提示词</summary>

Use case: stylized-concept
Asset type: original full bleed 2D pixel-art landscape BACKGROUND plate for a cozy desktop puzzle game, no UI. Landscape aspect ratio 1.4:1 (roughly 4:3).
Draw a beautiful, fresh, very bright summer alpine valley entirely in crisp hand-placed square pixel art like an exceptionally polished indie pixel adventure. A luminous cyan blue sky with bold sculpted fluffy ivory-white cumulus cloud banks out at the far left and right sides, sunlit aquamarine distant ridges fading into atmospheric haze, layers of fir trees stepping down to a turquoise alpine lake, a warm grassy meadow sloping in along the bottom with little clusters of blocky white daisies with gold centers and a few tiny orange blossoms. Darker framing foliage at the extreme bottom corners. The picturesque focal point is a small charming wooden forest lookout tower with a vibrant vermilion red pyramid roof and a tiny red windsock on a grassy cliff on the FAR RIGHT edge at x=90%, y=51%, with blue-green pines behind it. On the FAR LEFT edge at x=8%, y=42% a beautiful blue alpine peak tipped in white snow and a few soaring pixel bird silhouettes in the open sky above. The middle will be covered by the game. Keep these special elements in the outer 17% at left and right. Horizon at about 65% height. Leave the top central sky clean. A clear day, relaxed and cheerful.
Style: masterfully composed, very intentional chunky square pixel clusters, hard stepped pixel edges, authentic low resolution 16 bit game art, limited palette with graphic light and shade and clean silhouettes, like a native 420x306 artwork scaled up nearest-neighbor. Harmonious saturated sky blue and turquoise, spring yellow-greens and cool teal shadows. Rich luminous color, no harsh black outlines. Keep distant layers much lighter and less busy. Frame goes completely to all four edges.
Constraints: Environment only. No UI, no lettering or symbols, no watermarks, no game board, no buttons, no borders, no people, no creatures, no large foreground objects, no camera or effects. No painterly strokes or blurry details, no realism, no smooth vector shapes, no gradient bloom.

</details>

<details>
<summary>夜景背景提示词</summary>

Use case: lighting-weather
Edit the attached original daytime pixel-art alpine valley background into the beautiful cool NIGHT version of the very same scene. Keep the composition and locations of all geography, mountains, clouds, tower, trees, water and foreground flowers identical and preserve its chunky hand-placed square pixel art style. Change only the light, sky and time of day. A luminous starry indigo and ultramarine twilight night, a lovely small warm butter-yellow pixel crescent moon high on the far LEFT (x=12%, y=16%), a scattering of tiny pinprick stars in the top, only a couple of larger twinkling cross stars. Replace the three birds with stars. A gentle lavender mauve glow at the horizon, quiet blue clouds with pale lilac moonlit edges, violet snowcapped mountains on the far left, dark blue-green forest, sparkling dark azure lake. Keep the red roofed lookout tower on the far right where it is but now with welcoming, softly glowing golden yellow light in its windows. Deep teal blue grass with a few clusters of pixel fireflies and daisies still gently visible in moonlight. Richly colored, legible at night, calm, serene, cozy. Hard stepped pixel edges and extremely clean silhouettes same as reference, no smooth gradients, no streaks or noise. No interface, no lettering or labels, no border, no figures. Full bleed landscape aspect ratio 1.4:1 matching source.

</details>

<details>
<summary>标题提示词</summary>

Create a NEW standalone transparent PNG wordmark sprite for an original Chinese pixel-art arcade puzzle game. Very wide landscape 3:1 canvas. There is only one item in this entire image: a bold four-character custom-lettered logotype reading EXACTLY “星火扫雷” in simplified Chinese. Four characters 星 火 扫 雷, correctly written, in that exact left-to-right order, one horizontal line, no other writing or Latin letters or numerals. It must read clearly at just 240 pixels wide. This is the actual game title asset, no mockup. Fill nearly the full width of the canvas with the letters, extremely tight transparent padding. Keep the four large chunky glyphs upright and individually legible with intentional geometric cut corners, solid pixel grid-aligned outlines and small stepped bevels. A playful hand-designed retro 16-bit pixel arcade title in a compact wide block silhouette. Use bold thick strokes, consistent baseline with only a tiny bounce, big clean counters and clear spacing. The first pair 星火 is bright sunshine yellow at the top stepping into rich tangerine and hot vermilion at the bottom, like glowing fire. The second pair 扫雷 is warm white stepping through glacial mint to saturated turquoise at the bottom, like an alpine lake. Above the upper right corner of 雷, attach a tiny vivid red pixel pennant fluttering from a short upright dark pole. At far left a small bright four-point yellow star spark floats with two tiny flecks. The words are the overwhelming focus. Strong unified thick deep midnight navy outline around each glyph, dark indigo hard stepped bottom-right extrusion a few pixels deep and a thin continuous ivory-white pixel keyline along the outside contour for clarity on bright blue sky or night sky. Crisp square pixel clusters, deliberate stair steps, flat solid shaded color bands, sharp clean edges, no blurry gradients. Absolutely NO round bombs or other mascots, no circular badge, no panel or rectangular backing, no ribbons, ground, scenery, background, checkerboard, glow, frame, subtitles, or extra symbols. True transparent background outside and in all gaps.

</details>
