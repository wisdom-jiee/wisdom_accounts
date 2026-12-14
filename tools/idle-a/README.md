# 首页仿生人视频制作

版本 v3 沿用 v2 的 W、A、B、C、D 成片，补齐 E、F、G、H、I。所有文件都放在 previews 下，页面仍使用 public/homepage-videos 中的旧素材。

## 复现与修改

在项目根目录打开 PowerShell 7.4 或更新版。制作时使用 Zig 0.14.1 编译 C++17，FFmpeg 9.0.2 负责解码和 H.264 压缩。命令行需要能找到 zig 和 ffmpeg，或向 render.ps1 传入 -Zig 和 -FFmpeg 可执行文件的完整路径。工具不访问网络。单独使用制作包时，先把压缩包解开到一个空目录，在其中运行以下命令。

```powershell
# 生成一套新成片，原有版本不动
./tools/idle-a/render.ps1 -Clips All -OutputDir ./previews/revision
# 调整 pose.h 等源文件后，只重做 E 和 I，并用同目录里的其余片段更新连播
./tools/idle-a/render.ps1 -Clips E,I -OutputDir ./previews/revision
./tools/idle-a/boards.ps1 -OutputDir ./previews/revision
./tools/idle-a/verify.ps1 -OutputDir ./previews/revision
```

省略 -OutputDir 时会写入 previews/portraits-v3，同名输出会被覆盖。省略 -Clips 时会生成 E 至 I，缺少 W 至 D 时会尝试读取 previews/portraits-v2。单独重做某段时，只有相关片段齐全才会刷新连播。curves.csv 总是导出当前源代码的十段参数，如果改了多段，请重渲染所有被改动的段落。

## 修改入口

| 文件 | 作用 |
| --- | --- |
| src/assets/hero-still.jpg | 1920 × 768 原图，坐标标定的依据 |
| expression.png、smile.png、read.png | ImageGen 生成的闭眼闭唇、笑容与下视纹理。均为 1254 × 1254，换图需重新标定 |
| pose.h | W、A～I 对应 0～9，时间单位为秒。beat 控制过渡，wink 控制眨眼，inhale 控制呼吸 |
| hair.h | 发束方向、弹性、运动延迟和高光 |
| indicator.h | 在原图蓝环的纹理坐标上计算发光颜色，保持原有透视和灯圈宽度 |
| idle.cpp | 网格、视差、表情、遮挡、贴图及 RGB 输出。以单张照片估计深度，适合本机位的小角度运动 |
| render.ps1 | 编译、编码、导出参数，合并带章节的 MP4。调整时长需同步 pose.h、render.ps1、verify.ps1 与 boards.ps1 |
| boards.ps1、verify.ps1 | 每段八张关键画面的对照图、解码和衔接检查 |

## 时间线与灯色

| 十段连播起点 | 段 | 设计 |
| --- | --- | --- |
| 00:00 | W | 欢迎，蓝灯微亮，点头 |
| 00:06 | A | 两次呼吸，视线微调 |
| 00:15 | B | 转移重心后放松 |
| 00:24 | C | 侧视，眼睛先于头部转动 |
| 00:32 | D | 闭唇浅笑，脸颊和眼角跟随 |
| 00:39 | E | 输入时看一眼下方，回视镜头 |
| 00:44 | F | 睁眼阅读，琥珀黄指示灯 |
| 00:51 | G | 一次慢眨眼，重新聚焦，琥珀黄指示灯 |
| 00:57 | H | 开头 0.36 秒内由琥珀黄回蓝，轻点头确认 |
| 01:00 | I | 短暂红灯、疑惑与歉意，约 2.64 秒回蓝 |

F、G 起止均为黄色，H 以黄色开始。进入处理状态时的蓝转黄由播放器的交叉淡化完成。连播样片是按顺序直连的独立动作展示，H 和 I 属于不同结果。连播没有模拟后端响应、随机打断或页面跳转。

## 版本保留

- previews/待机 A.mp4 是首版。history/idle-v1.cpp 和 history/render-v1.ps1 为首版源码，复现时放回独立副本的 tools/idle-a 目录并分别命名为 idle.cpp 和 render.ps1，沿用 expression.png。
- history/portraits-v2.zip 保存前五段的源码、贴图和原图。解压后将 hero-still.jpg 放入 src/assets，其余文件放入 tools/idle-a。原成片和首版对比片在 previews/portraits-v2。
- v3 制作包按项目相对目录保存所有十段的源码和纹理、关键帧对照图与参数。曲线文件是只读的逐帧导出，修改动作请编辑 pose.h。frame 从 0 开始，seconds 为片内秒，角度单位为度。输出仅为便于复盘的关键图与成片，未存储无压缩的逐帧 RGB。
