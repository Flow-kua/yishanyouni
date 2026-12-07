# 骨架现有接口与团队目标草案

**下文“现有接口”描述当前参考代码，不代表这些路径、字段和技术实现必须原样继承。团队可从零重建；实施前先确认公共契约，更改时同步调用方和文档。**

## 公开衣橱

私密衣物、穿搭、搭配预览和故事由浏览器保存。公开相关接口只接收用户确认的预览图及公开字段，并和旧版单用户的数据接口分开。

- `GET /api/public/wardrobe` 返回已经公开的单件衣物和穿搭预览。演示衣物通过 `GET /api/public/wardrobe/samples` 读取。
- `POST /api/public/wardrobe` 接收 multipart 字段 `kind`、`title`、`file` 和浏览器生成的 `publication_token`。公开单件衣物还需要 `category` 和 `color`。相同凭据的请求可以安全重试。
- `DELETE /api/public/wardrobe/{id}` 通过 `X-Publication-Token` 验证发布者并撤回公开记录。凭据由发布时的浏览器保存。
- `POST /api/public/wardrobe/{id}/tryon` 由发布者传入公开单品 ID 和模特性别，通过 `GET /api/public/wardrobe/{id}/tryon` 查看任务状态。需要配置 Aidge 与 OSS。成功后只更新这条公开穿搭的封面，本机预览仍保留。

## 发布前试衣

- `GET /api/device-tryon/capabilities` 返回真实试衣是否可用及衣物数量上限。
- `POST /api/device-tryon/jobs` 接收多份 `files`、依次对应的 `categories` 和 `gender`，需要请求头 `X-Device-Tryon: 1`。只提交本次选中的衣物照片，返回任务 ID 与领取令牌。
- `GET /api/device-tryon/jobs/{id}` 查询状态，`GET /api/device-tryon/jobs/{id}/image` 下载效果图。两个请求都需要 `X-Tryon-Token`。处理后结果在进程内存中保留五分钟，浏览器保存后可用同令牌 `DELETE /api/device-tryon/jobs/{id}` 提前释放。
- 确认公开时再调用公开衣橱接口。公开真实试衣效果图时提交 `is_tryon=true`，公开列表会标记为真实试衣。

## 旧版单用户接口的说明范围

下面的后端衣橱及 AI 接口只在受信任的开发服务使用 `YISHAN_ENABLE_SERVER_DEMO=1` 时开放。自动导出的 OpenAPI 涵盖两种模式，运行中的 `/docs` 显示当前服务开放的接口。

所有 JSON 响应统一为 `{"data": ..., "message": "..."}`。错误附 `error.code`，验证失败时有 `error.fields`；错误信息不返回内部堆栈。图片响应为图片本身。当前实现的精确字段、方法和状态码以 [自动导出的 OpenAPI](../contracts/openapi.json) 及运行中的 `/docs` 为准；故事生成已提供 Mock 异步接口，真实 provider 仍需另行接入。

All JSON responses use `{"data": ..., "message": "..."}`. Errors include `error.code`, and validation failures include `error.fields`; error messages never expose internal stack traces. Image routes return the image itself. The generated [OpenAPI contract](../contracts/openapi.json) and running `/docs` are authoritative; story generation is available as an asynchronous Mock route, while real providers remain a separate integration.

## 上传与衣物

- `POST /api/clothes/recognitions`：multipart 的 `file` 为 JPEG、PNG、WebP；返回 `image_ref`、`image_url`、`suggestions`、`status`、`provider`、`is_mock`、`error`。识别失败仍返回图片引用，允许手工确认。
- 重试识别使用同一路径，将 `image_ref` 放入 multipart 字段；`file` 与 `image_ref` 必须二选一。已确认图片不能再次用于创建另一件衣物。
- `GET /api/clothes/drafts`：返回当前身份下未确认上传，防止上传或识别失败产生不可见草稿。
- `POST /api/clothes`：提交 `image_ref,name,category,color`，201 返回衣物；只能使用当前身份未确认图片。
- `GET /api/clothes?category=`：只返回未删除衣物。分类为上衣、下装、鞋、帽子、外套、配饰、袜子、连衣裙、其他。
- `GET/PATCH/DELETE /api/clothes/{id}`：查看、编辑和软删除。编辑允许部分 `name/category/color`，拒绝空名称或显式 null。删除后对新选择隐藏，图片和引用保留。
- `GET /api/clothes/{id}/outfits`：可查询该衣物参与过的历史套装，包含故事和最近试衣任务。
- `GET /api/media/{ref}`：只接受数据库受控引用，不接受文件路径；规范化时清除照片 EXIF。

非法文件返回 415、超限返回 413；格式错误返回 422；记录不存在或不属于当前身份返回 404；重复确认图片返回 409。

### 衣物扩展属性 / Extended clothing attributes

衣物共有 10 个公开属性：`name`、`category`、`color`、`material`、`pattern`、`style`、`season`、`occasion`、`fit`、`color_group`。创建时前三项基础属性必填；后七项扩展属性全部可空，未提供或明确清空时返回 `null`。

A clothing record exposes 10 public attributes: `name`, `category`, `color`, `material`, `pattern`, `style`, `season`, `occasion`, `fit`, and `color_group`. The first three basic attributes are required on creation; all seven extended attributes are nullable and return `null` when absent or cleared.

单值枚举为 `material`（材质）、`pattern`（图案）、`fit`（版型）和 `color_group`（标准色系：黑、白、灰、红、橙、黄、绿、蓝、紫、棕、粉、多色）；多值字段 `style`（风格）、`season`（季节）和 `occasion`（场合）使用 JSON 字符串数组，例如 `"style": ["休闲", "街头"]`。枚举值不合法，或数组中含有不合法元素时返回 422。

Single-value enums are `material`, `pattern`, `fit`, and `color_group` (normalized color groups: 黑, 白, 灰, 红, 橙, 黄, 绿, 蓝, 紫, 棕, 粉, 多色). The multi-value fields `style`, `season`, and `occasion` use JSON arrays, for example `"style": ["休闲", "街头"]`. An invalid enum or invalid array element returns 422.

`PATCH /api/clothes/{id}` 支持只提交需要修改的字段：省略字段保持原值；扩展属性显式提交 `null` 会清除该值，数组字段也可用 `null` 清空。基础属性不能显式提交 `null`。

`PATCH /api/clothes/{id}` accepts partial updates: omitted fields remain unchanged; explicitly sending `null` clears an extended attribute, including a multi-value field. Basic attributes cannot be explicitly set to `null`.

套装创建时只保存名称、类别、自由颜色和图片引用的历史快照；之后修改衣物扩展属性不会回写历史套装，套装详情中的扩展属性保持为空（`null`）。

When an outfit is created, its historical snapshot stores only name, category, free-form color, and image reference. Later edits to clothing extended attributes never rewrite that snapshot; extended attributes remain empty (`null`) in the outfit detail snapshot.

### 识别建议契约 / Recognition suggestion contract

识别接口 `POST /api/clothes/recognitions` 返回的 `suggestions` 包含 9 个核心属性：`name`、`category`、`color`、`material`、`pattern`、`style`、`season`、`occasion`、`fit`。识别不出的字段使用 `null`（基础字符串字段也可能由失败 Mock 返回空字符串）；其中 `style`、`season`、`occasion` 为 JSON 数组。当前模型同时接受可选的标准色系 `color_group`，用于识别归一化结果向衣物创建表单传递。

The `suggestions` object returned by `POST /api/clothes/recognitions` contains 9 core attributes: `name`, `category`, `color`, `material`, `pattern`, `style`, `season`, `occasion`, and `fit`. Unrecognized fields are `null` (a failed Mock may also return empty strings for basic text fields); `style`, `season`, and `occasion` are JSON arrays. The current model also accepts optional normalized `color_group` so a recognition result can be passed into the clothing creation form.

## 套装和故事

当前 `POST /api/outfits` 必须带 `Idempotency-Key` 请求头（8–128 字符）。下面为结构示例，实际调用须将衣物 ID 替换为查询衣橱得到的有效 ID：

```json
{"clothing_ids": ["32位衣物ID"], "style": "周末散步"}
```

`clothing_ids` 1–20 个且不可重复。每件衣物必须属于当前身份且未删除。在同一事务中保存套装、关联衣物快照与空白故事。响应 201 的 `data` 包含套装 `id`、`items`、`story.id` 和 `tryon_task`（此时可为空）。

同一身份、同一幂等键和同一请求返回原记录；同一键搭配不同请求返回 409。服务端写事务串行校验，数据库唯一约束兜底。客户端网络重试保留同一键；前端确认按钮有同步锁和忙碌状态。

- `GET /api/outfits`、`GET /api/outfits/{id}`：按创建时间查看套装，返回衣物快照、当前故事和最近任务。后续改衣物属性不会改历史快照。
- `GET /api/stories`、`GET /api/stories/{id}`：故事列表和详情。
- `PATCH /api/stories/{id}`：提交 `title`（最多120字）、`content`（最多10000字）、`date`（ISO 日期）。标题和内容可为空。
- `DELETE /api/stories/{id}`：仅删除故事，不删除套装和快照。
- `POST /api/stories`：提交 `outfit_id` 为没有故事的套装创建新卡片；已有卡片返回409。

### 故事生成 / Story generation

`POST /api/stories/{sid}/generations` 为指定故事卡片创建异步生成任务，202 返回 `id`、`status`、`provider` 和 `is_mock`。同一故事已有 `pending` 或 `processing` 任务时复用该任务；故事不属于当前身份返回404，故事适配器未就绪返回502（`STORY_PROVIDER_NOT_READY`）。

请求体可省略以兼容旧调用；也可提交 `{"prompt": "海边散步，写得轻快一些"}`。`prompt` 可为 `null`，服务端会去除首尾空白并限制为最多 2000 字，再传给故事适配器。

`POST /api/stories/{sid}/generations` creates an asynchronous generation for the story card and returns 202 with `id`, `status`, `provider`, and `is_mock`. If the story already has a `pending` or `processing` generation, that task is reused. A story outside the current owner returns 404; an unavailable story adapter returns 502 (`STORY_PROVIDER_NOT_READY`).

The request body is optional for backward compatibility; it may contain `{"prompt": "Write it as a light seaside walk"}`. `prompt` may be `null`; the server strips surrounding whitespace, limits it to 2,000 characters, and passes it to the story adapter.

`GET /api/story-generations/{gid}` 查询任务状态 `pending → processing → succeeded/failed`。成功时返回 `title`、`content` 和可选的 `card_image_url`；失败时返回不含堆栈或凭据的可读 `error`。生成输入包含套装风格、衣物快照及可用扩展属性，并使用最近一次成功试衣结果作为效果图。

适配器抛出超时后，任务会落为 `failed`，`error` 固定为“故事生成超时，请重试”，不暴露异常细节；其他异常使用“故事生成失败，请重试”。

`GET /api/story-generations/{gid}` reads the task state `pending → processing → succeeded/failed`. A successful task includes `title`, `content`, and an optional `card_image_url`; a failed task includes a readable `error` without stack traces or credentials. Generation input includes outfit style, clothing snapshots with available extended attributes, and the latest successful try-on result when present.

When the adapter times out, the task becomes `failed` with the fixed error “故事生成超时，请重试”; exception details are not exposed. Other failures use “故事生成失败，请重试”.

`POST /api/stories/{sid}/adopt` 使用 `{"generation_id": "32位生成任务ID"}` 采纳同一故事且已成功的生成结果，写回标题、正文和卡片图片引用，并返回更新后的故事。标题和正文分别最多保存120和10000字；生成未成功或属于其他故事时返回409。

`POST /api/stories/{sid}/adopt` adopts a succeeded generation belonging to the same story with `{"generation_id": "32-character generation ID"}`. It writes the title, content, and card image reference back to the story and returns the updated story. Stored title and content are truncated to 120 and 10000 characters; a non-succeeded generation or a generation from another story returns 409.

## 数字人配置 / Avatar configuration

`GET /api/avatar/config` 返回当前身份保存的数字人配置；空库或尚未保存配置时返回 `{"data": {"config": {}}}`。`PUT /api/avatar/config` 使用 `{"config": {...}}` 保存或整体替换配置，返回配置 `id`、`owner_id`、`config` 和 `updated_at`。配置中的衣物或素材只能保存受控 ID/名称，不得保存本地文件路径；衣橱为空时仍可保存空的 `clothing_ids`。

`GET /api/avatar/config` returns the current user's avatar configuration; an empty library or no saved configuration returns `{"data": {"config": {}}}`. `PUT /api/avatar/config` saves or replaces the full configuration with `{"config": {...}}` and returns `id`, `owner_id`, `config`, and `updated_at`. Clothing or asset references must be controlled IDs/names, never local file paths; an empty `clothing_ids` list is valid when the wardrobe is empty.

## 助手

`POST /api/stylist/recommend` 与 `POST /api/stylist/chat` 的统一输入：

```json
{"text": "周末去逛展", "selected_ids": [], "session_id": null, "context_rounds": 5}
```

文本最多2000字。上下文由服务端按会话读取，默认最近5轮、最多20轮。不存在的会话返回404，失效衣物选择返回422。输出 `clothing_ids,content,reason,style,sources,provider,is_mock,session_id,context_rounds`。输出衣物ID须属于当前有效衣橱，不合格返回502。服务异常或超时返回502/504。

默认 Mock 仅按类别补齐，来源始终为空；不能当作真实风格理解或知乎检索。请求不修改套装和当前选择，前端在用户点击「应用」后才更新本地选择。

`GET /api/stylist/sessions/{id}` 读取对话；`DELETE /api/stylist/sessions/{id}/messages` 清空聊天，不操作衣物选择。

## 试衣任务

1. 客户端先调用 `POST /api/outfits` 保存套装和故事。
2. 成功后调用 `POST /api/tryon/tasks`，传 `{"outfit_id": "套装ID", "gender": "female", "clothing_ids": ["衣物ID"]}`，202 返回任务。`gender` 可选（`male`/`female`，默认 `female`）。`clothing_ids` 可选，须为套装内的非空子集，省略时使用整套。通过 `GET /api/health` 的 `tryon_max_items` 获取单次件数上限，aidge 为 6，超出返回 422 `TRYON_TOO_MANY_ITEMS`。套装与故事保留，任务记录模特和实际试穿衣物。
3. 用 `GET /api/tryon/tasks/{id}` 查询 `pending → processing → succeeded/failed`，前端也可刷新套装详情。

运行中的同套装任务复用；完成或失败后可再创建新任务。成功的 `result_url` 是生成的效果图（Mock 为带醒目标记的衣物拼图，真实适配器为模特上身图）；失败有可读 `error`，不会回滚套装或故事。服务启动时将未完成任务标记为失败；用户可重试。

超时任务会落为 `failed`，`error` 固定为“试衣生成超时，请重试”，不暴露异常细节；普通失败继续使用现有失败文案。

Step 2 accepts an optional `gender` (`male`/`female`, default `female`) and optional `clothing_ids` containing a non-empty subset of the outfit. Omitting the list uses the complete outfit. The health endpoint exposes `tryon_max_items`, which is 6 for aidge. A larger selection returns 422 `TRYON_TOO_MANY_ITEMS`. The task records the model and selected items.

An in-flight task for the same outfit is reused; a completed or failed task can be retried. A successful `result_url` is the generated result image (a labeled Mock collage, or a model try-on image from the real provider); failures are readable and do not roll back the outfit or story. On startup, unfinished tasks become failed and can be retried. A timeout uses the fixed error “试衣生成超时，请重试” without exposing exception details; ordinary failures keep the existing failure message.

## 删除和访问范围

每个业务实体有 `owner_id`，服务端固定当前身份，不接受前端指定身份。`OutfitItem` 保留名称、分类、颜色及图片快照，引用衣物采用软删除；`Story` 物理删除但套装保留；`TryOnTask` 保留历史状态。SQLite 启用外键，无级联删除套装的入口。

该设计只为将来身份系统预留位置。当前固定身份不是登录或多人权限能力，不能直接公开部署。


## 团队重建前需要确认的目标契约

下面是本轮讨论后的目标语义，不是已经实现的新接口。具体路由、字段名、必填项、响应示例和错误码，由负责人组织 A、D 与调用方确认后固定。

| 业务能力 | 输入需要说明什么 | 输出需要说明什么 | 职责 |
| --- | --- | --- | --- |
| 上传与属性识别 | 受控图片引用、文件校验结果、识别请求 | 完整识别结果、可展示建议、来源与失败信息 | D 管理上传和保存；识别能力归属待确认 |
| 完整属性存储与衣橱展示 | 确认后的基础属性、扩展属性、用户修正信息 | 衣橱列表的精简字段；详情与建议服务所需字段分别定义 | D 设计结构，调用方及负责人确认 |
| 虚拟试衣 | 套装 ID、有效衣物图片、经用户选择的可选参考照片 | 任务 ID、状态、结果引用、来源、错误 | A 封装 AI；D 校验与保存；B 发起业务流程 |
| 穿搭建议 | 当前有效衣橱及完整属性、已选 ID、需求和对话上下文 | 推荐 ID、理由、可选风格、可核验来源、模型标记 | A 封装 AI；D 提供权威数据并校验；B 展示和应用 |
| 故事卡片生成 | 套装信息、可用效果图、用户提供的提示；准确范围待确认 | 文字或卡片图片引用、状态、来源和错误；形式待确认 | A 封装 AI；D 与套装及故事关联；页面按确认规则展示 |
| 穿搭记忆 | 查询条件、套装或故事 ID、用户编辑内容 | 历史衣物快照、效果图、故事与任务状态 | D 提供持久化接口，前端通过接口读写 |

完整属性不等于必须全部显示在衣橱列表，也不等于把全部内部字段返回浏览器。D 维护权威数据，分别定义列表展示、详情编辑和供 AI 使用的数据形状；前端通常提交 ID，服务端再读取完整数据。

当前衣物记录只实现基础字段。`media.recognition` 保存了暂存识别响应 JSON，但还不是完整属性规范、字段版本、用户修正和展示响应的成熟方案。扩展字段、枚举、单位、缺失值和修改优先级仍需确认。

### 三类 AI 封装与业务 API 的边界

A 提供试衣、建议、故事生成的服务端能力；D 组织业务路由、校验、数据库及文件访问。A 可提供模块函数或独立服务，最终方式由团队确认；页面不能直接持有供应商密钥。

当前存在的 `POST /api/stories` 只创建空白故事卡片，`PATCH /api/stories/{id}` 只保存用户编辑内容，二者都不会调用故事生成 AI。`POST /api/clothes/recognitions` 是衣物识别演示，也不能当成故事生成接口。新增故事生成路径、同步或异步方式、是否自动保存及覆盖规则尚未确定。

### 先统一再实现的检查表

- 每个业务接口写清方法和路径、输入类型与必填项、输出结构、状态及错误、一个可运行的示例。
- 统一衣物、套装、故事和任务 ID 的含义及关联关系；重复提交、删除、失败重试的行为保持一致。
- 完整属性、前端精简字段、AI 需要的字段分别列明，避免调用方猜字段。
- 保留 `provider` / `is_mock` 等来源标识；错误不得泄露凭据，真实来源不可伪造。
- 完成重建后从新代码导出实际 OpenAPI，验证前后端调用一致，再替换参考契约。
