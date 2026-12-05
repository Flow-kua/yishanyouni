# 极光冰雪世界 V2 验收

基线为 95655fd。V1 对照图在 v1，V2 桌面图在 v2，手机图在 mobile。每组 inspection.json 附页面可见文案、失效图片及横向溢出检查。桌面视口为 1440 × 900，手机视口为 390 × 844。

## 页面与实现

五个内页共用 InteriorScene、左上返回世界地图、站酷快乐体标题与右上角通知及角色入口。V2 保留 hash 导航、响应式断点及减少动态效果偏好。

| 页面 | V1 布局、组件与行为 | 本次检查 |
| --- | --- | --- |
| 世界地图 | Home，顶部导航、五个可点击岛屿、底部开始探索。标题为楷体回退，岛屿悬停或聚焦时放大。首次打开直接进入地图，未实现独立入场影片。 | V2 五个入口均已点击并成功返回 |
| 我的小窝 | AvatarPage，左侧角色场景，右侧昵称、比例、外观、表情、换装和配饰面板。角色呼吸与点击反馈、本地保存、同款预览及分享卡。 | 在独立浏览器会话保存昵称，刷新后核对，生成 PNG 分享卡 |
| 我的衣橱 | App，左侧向导、右侧衣物面板，上方上传、分类、排序与网格切换。列表和草稿由 API 提供。 | V1 检查时显示连接提示，无法由空列表判断数据库内容。V2 独立库初始为空 |
| 穿搭星云 | Nebula，左侧衣物选择、分类与确认，右侧 Mock 助手，下方风格选项。中央保留小间距。 | Mock 标识可见，V2 API 健康检查返回 mock |
| 穿搭记忆 | App，记忆列表与最近记忆分栏，右上进入新建穿搭。卡片与故事依赖 API。 | 检查空态、返回地图和新建入口的渲染 |
| 穿搭社区 | CommunityScene，精选穿搭、热门话题、社区精选、穿搭时刻。 | 真实状态为筹备中 |

## 素材映射

运行时文件统一位于 frontend/public/ice-v2/。originals/ 按页码保存原始嵌入 JPEG，命名为两位页码加 -0.jpg。直接读取嵌入图像，排除 PDF 纸张边距。黑底图在 RGB 层已合成，透明图使用亮度估算边缘透明度并校正边缘颜色，原始透明度无法精确还原。

| 页码 | 文件（相对素材目录） | 用途 |
| --- | --- | --- |
| 1 | effects/jelly.webp、crystal.webp、spark.webp | 首页漂浮水母和星光、内页前景冰晶 |
| 2 | interiors/community.webp | 社区主场景 |
| 3 | interiors/wardrobe.webp | 衣橱主场景 |
| 4 | interiors/nebula.webp | 星云主场景 |
| 5 | icons/ 下 wardrobe、liukanshan、nebula、memories、community、back、bell、avatar 的 WebP | 五岛标签、内页标题、返回、通知和角色入口。star.webp 为候选装饰 |
| 6 | interiors/liukanshan.webp | 小窝主场景及分享卡背景 |
| 7 | interiors/memories.webp | 记忆主场景 |
| 8 | islands/nebula.webp | 地图星云岛 |
| 9 | backgrounds/polar-night.webp | 小窝角色预览底景 |
| 10 | originals/10-0.jpg | 夜色候选，验收目录留存 |
| 11 | islands/community.webp | 地图社区岛、社区精选插画 |
| 12 | islands/memories.webp | 地图记忆岛 |
| 13 | islands/liukanshan.webp | 地图小窝岛、装扮台 |
| 14 | originals/14-0.jpg | 星云环境候选，验收目录留存 |
| 15 | islands/wardrobe.webp | 地图衣橱岛 |
| 16 | backgrounds/ice-sea.webp | 首页冰海与极光 |
| 17 | originals/17-0.jpg | 明亮冰海候选，验收目录留存 |
| 18 | originals/18-0.jpg | 总体构图参考 |
| V1 角色 | characters/idle.png、idle.gif | 首页、小窝换装及内页向导，沿用已确认角色 |

## 独立运行

从 V2 根目录打开两个 PowerShell 终端。后端使用独立 data 目录与 8016 端口。UTF-8 模式用于读取含中文的迁移文件。

~~~powershell
$env:YISHAN_DATA_DIR = Join-Path (Get-Location) 'data'
.\.venv\Scripts\python.exe -X utf8 -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8016
~~~

~~~powershell
npm.cmd --prefix frontend run dev
~~~

浏览器打开 http://127.0.0.1:4176/#home 。构建命令为 npm.cmd --prefix frontend run build 。Vite 的 /api 只代理到 8016。两个版本的浏览器存储按端口隔离。
