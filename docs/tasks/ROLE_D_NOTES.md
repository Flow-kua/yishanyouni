# 角色 D 规划记录（待对齐事项）

> 用途：记录规划中确定的、与队友有对接或分工关系的决策。
> **规划完成后，逐条通知「需同步」列中的人员，说明清楚后再开始动工。**

## 已确认决策（需同步队友）

| # | 决策 | 内容 | 需同步 | 状态 |
|---|------|------|--------|------|
| 1 | 技术路线 | 在现有 FastAPI + SQLite 骨架上扩展，不从零重建；公开契约沿用骨架的 data/message/error 结构 | 负责人、A、B、C | 待通知 |
| 2 | 衣物识别归属 | 上传后的 AI 衣物属性识别归 A，作为 A 的第四项能力；D 负责上传、校验、调用与结果落库，失败仍可手填 | A、负责人 | 待通知 |
| 3 | 扩展属性字段集 | 基础 3（名称/类别/颜色）+ 扩展 6（材质/图案/风格/季节/场合/版型），全部可空。枚举 v1.2：A 补充（材质+亚麻/麻、羽绒；图案+波点、字母/Logo、刺绣；风格+国风/民族、学院；场合+户外）；B 核对后新增 `colorGroup` 标准色字段（12 色系，可空；color 保持自由文本，来源=识别归一化/前端色卡选择，D 不做文本自动映射）。image_url/id/多值数组已确认。category=其他 归位由 B 前端决定，D 不加字段。待负责人冻结 | A（已同意）、B（已核对）、负责人 | A/B 已回复 |
| 4 | 衣物响应字段 | 列表与详情均返回全部属性（同一形状，详情多时间戳/识别状态）；原始识别 JSON 等内部字段不进响应 | B | B 已核对（star.md v1.0），两处修正已回：字段名是 color_group 蛇形非 colorGroup；故事生成已实现定版非"待定"。**盯办：若 B 前端仍按 colorGroup 驼峰读取，联调时针对性修改** |
| 5 | 识别建议契约 | 识别输出扩为 9 属性建议，识别不出的字段留空；D 的 Suggestions 模型与草稿 JSON 同步扩展 | A、公共页面前端负责人（待定，见 8） | A 已同意 |
| 6 | 与 C 的对接 | C 已回复：需要持久化（角色配置 JSON + 服装选择 + 素材引用）。设计：新表 avatar_configs（owner_id 唯一、config JSON、updated_at），GET/PUT /api/avatar/config。红线：素材只存 ID/名称，**不存任意本地路径**（契约规则）；待澄清：服装选择"对应ID"是衣橱衣物 ID 还是 C 的素材 ID。C 的方案范围（静态/3D/换装）仍需负责人确认 | C、负责人 | C 已回复 |
| 7 | 历史快照 | outfit_items 保持现有 name/category/color/image 快照，扩展属性不进快照 | B（知道历史展示不含扩展属性） | 待通知 |
| 8 | 公共页面前端负责人 | UploadModal（上传确认弹窗）、ClothingDetail（衣物详情）需改版显示/编辑新字段；前端负责人待负责人指定，D 不包办前端 | 负责人 | 待通知 |

## A 的 PR 到后的联调批次（检查清单，未派发）

1. config：`__post_init__` 从"只许 mock"改为注册表驱动（注册了哪个 provider 才允许哪个值），未注册仍启动报错
2. providers 注册：`adapters/__init__.py` 里 story/真实适配器按 A 的交付注册（A 的文件，联调时验证不越界）
3. 输出校验：识别 9 属性建议映射、建议接口推荐 ID 归属校验、试衣/故事失败与超时语义
4. 文档同步：`.env.example`、README 变量表、API.md 的来源标记说明
5. 验证：全量 pytest + 真实/失败/超时三条端到端冒烟

## D 内部技术决策

| # | 决策 | 内容 |
|---|------|------|
| 9 | 属性三层落库 | 简化方案：识别原始输出完整存草稿层 JSON；确认时最终值写 clothes 表；不做逐字段建议/确认双列（确认后不允许重新识别，无覆盖冲突）；**不加 confirmed_at**（确认 = 建行，created_at 即确认时间） |
| 10 | 枚举校验位置 | 新扩展字段的枚举只在应用层校验（Pydantic Literal），不加 SQLite CHECK；现有 category 的 CHECK 保留不动。**【D 本人尚未完全理解，需向负责人/队友请教：为什么改 SQLite CHECK 要重建表；应用层校验与数据库校验的兜底差异是什么】** |
| 11 | 实现补丁清单 | ① `config.py:22-23` 会拒绝非 mock provider，且缺 story provider 变量——A 接真实服务时一起改，并同步 `.env.example` 与 README 变量表；② `ClothingCreate`/`ClothingPatch`/`Suggestions` 三个模型扩输入，`clothes.py:81` 位置式 INSERT 改列数；③ `main.py:61` health 的 providers 加 story；④ stories 表预留卡片图片可空字段 |
| 12 | 刘看山持久化（C 对接） | 任务 2+3 完成后排入队列：`003_avatar.sql`（avatar_configs 表）+ 新路由 avatar.py（GET/PUT /api/avatar/config，注册进 main.py）+ 模型。素材只存 ID 不存路径 |

## 线上沟通确认（逐条状态）

| 事项 | 状态 | 说明 |
|------|------|------|
| A↔D 调用方式 | ✅ 已与 A 确认 | 进程内模块函数 + Mock，沿用骨架 adapters 协议；最终听团队/负责人 |
| 试衣协议 | ✅ 已与 A 确认 | Mock 阶段同步先跑（D 路由层已是任务化轮询，不卡接口），协议预留异步扩展 |
| 故事生成输出形式 | ✅ A 已同意 | 文字 + 可选卡片图 |
| 故事生成契约 | ✅ v1.0 已对齐 + D 定版 | A 的 STORY_GENERATION v1.0 吸收 D 三个补充点（任务化/卡片图仿 tryon/采纳走 D 侧接口）。`generate(outfit_summary, effect_images, prompt, card_image_path=None) -> {title, content}`。四项由 D 定版：时机=按钮触发、保存规则=候选 B（预览+采纳）、提示非必填、形式=文字+可选卡片图（未实现前恒空）。通知团队照此执行，负责人有异议再改 |
| D 侧故事接口（定稿待实施） | ✅ 设计完成 | POST /api/stories/{sid}/generations（202，进行中复用）、GET /api/story-generations/{gid}、POST /api/stories/{sid}/adopt（校验归属+状态→写 stories）。配套：005 迁移 story_generations、db.py 重启恢复、story provider 未注册守卫 502、测试用假 adapter |
