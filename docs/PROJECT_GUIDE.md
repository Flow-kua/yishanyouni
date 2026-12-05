# 项目骨架逐文件导读

这是可运行的参考骨架，共有 **59 个项目自有文件**。队友可以大幅修改或从零重建；这里解释当前文件的作用，不规定团队必须沿用这些文件。

阅读范围是项目自己维护的源码、配置、契约、文档和预览图。`node_modules/` 中的第三方文件、`dist/` 构建产物和运行数据按目录说明，不把第三方库的 README 混入项目文档审查。

## 1. 先理解现在有什么

- 前端：可演示首页、衣橱、星云选择、聊天、穿搭记忆和两个占位入口。
- 业务后端：已有上传、衣物、套装、助手、任务、故事等参考 API。
- 存储：SQLite 参考实现，上传图片与 Mock 拼图另存文件。
- AI：识别、建议、拼图试衣和故事生成均有 Mock；没有真实模型。
- AI: Mock providers cover recognition, recommendations, collage try-on, and story generation; no real model is connected.
- 形象：刘看山仍是中性占位，没有实际角色模型、服装资源或换装。

当前四类 Mock 与真实 AI provider 仍有区别，不能据注册表条目数量误认为真实服务已经接通。
The four Mock providers are still distinct from real AI providers; registry entries do not mean real services are connected.

## 2. 数据如何经过这些文件

1. `main.tsx` 加载 `App.tsx`，页面通过 `services/api.ts` 发出业务请求。
2. `backend/app/main.py` 接收请求并交给对应的 `routers/` 路由。
3. 路由使用 `schemas.py` 校验输入，使用 `db.py` 与数据库交互，需要时调用 `adapters/`。
4. 上传保存媒体引用，套装保存衣物快照，故事与套装关联；后端将结果返回页面。
5. 这些连接方式用于理解参考实现；重建时仍需遵守团队确认的数据含义和对外契约。

## 3. 所有自有文件逐项说明

### 根目录、契约和启动脚本

| 文件 | 简短说明 |
| --- | --- |
| [README.md](../README.md) | 总入口：骨架定位、阅读顺序、运行方式和能力边界。 |
| [.env.example](../.env.example) | 环境变量示例；只有 Mock 配置，没有真实密钥，也不会自动加载。 |
| [.gitignore](../.gitignore) | 忽略安装依赖、构建、业务数据、私人配置和缓存。 |
| [environment.yml](../environment.yml) | 参考演示所需 Conda 依赖；不是重建版本的技术限制。 |
| [environment.lock.yml](../environment.lock.yml) | 本机 Linux 环境的版本记录，不是所有系统通用的锁。 |
| [contracts/openapi.json](../contracts/openapi.json) | 实际 FastAPI 接口与模型导出，包含故事生成请求体 / Exported FastAPI routes and models, including the story-generation request body. |
| [scripts/start.sh](../scripts/start.sh) | 检查 Python 和前端依赖、构建页面、启动仅本机访问的参考服务。 |
| [scripts/test.sh](../scripts/test.sh) | 运行骨架后端测试并构建前端。 |
| [scripts/export_contract.py](../scripts/export_contract.py) | 从实际后端代码重新导出 OpenAPI JSON。 |

### 前端工程与公共文件

| 文件 | 简短说明 |
| --- | --- |
| [frontend/package.json](../frontend/package.json) | 声明 React、Vite、TypeScript 依赖及开发、构建命令。 |
| [frontend/package-lock.json](../frontend/package-lock.json) | 锁定前端依赖版本；不需要逐个阅读其中的第三方包条目。 |
| [frontend/index.html](../frontend/index.html) | 网页入口、标题、描述，以及 React 挂载位置。 |
| [frontend/vite.config.ts](../frontend/vite.config.ts) | 开发与构建配置；开发时将 /api 代理给本机 8000 端口。 |
| [frontend/tsconfig.json](../frontend/tsconfig.json) | TypeScript 类型检查、模块与 JSX 编译规则。 |
| [frontend/src/main.tsx](../frontend/src/main.tsx) | 把 React 应用挂载到网页入口，并加载样式。 |
| [frontend/src/style.css](../frontend/src/style.css) | 参考界面的布局、颜色、卡片、弹窗及手机适配。 |
| [frontend/src/services/api.ts](../frontend/src/services/api.ts) | 统一发请求、处理 JSON 或图片上传、超时和错误。 |
| [frontend/src/types/index.ts](../frontend/src/types/index.ts) | 前端使用的衣物、套装、故事、任务、会话等数据类型。 |

### 前端页面与组件

| 文件 | 简短说明 |
| --- | --- |
| [frontend/src/pages/App.tsx](../frontend/src/pages/App.tsx) | 应用总控：导航、读取数据、保存当前选择、确认搭配、管理弹窗；衣橱和记忆列表、两个占位页也在这里。 |
| [frontend/src/pages/Home.tsx](../frontend/src/pages/Home.tsx) | 首页入口、快捷上传、参考插画和最近的穿搭记忆。 |
| [frontend/src/pages/Nebula.tsx](../frontend/src/pages/Nebula.tsx) | 星云选择、回退、替换、移除、分类与已选衣物展示。 |
| [frontend/src/components/Assistant.tsx](../frontend/src/components/Assistant.tsx) | 两种助手模式、聊天、清空记录及用户应用建议；当前回复为 Mock。 |
| [frontend/src/components/UploadModal.tsx](../frontend/src/components/UploadModal.tsx) | 首页与衣橱共用的文件选择、预览、模拟识别和属性确认。 |
| [frontend/src/components/ClothingDetail.tsx](../frontend/src/components/ClothingDetail.tsx) | 衣物属性编辑、确认软删除、关联历史套装和故事。 |
| [frontend/src/components/OutfitDetail.tsx](../frontend/src/components/OutfitDetail.tsx) | 套装详情、试衣状态与重试、空白故事的编辑保存删除及重建；没有 AI 生成故事。 |
| [frontend/src/components/Modal.tsx](../frontend/src/components/Modal.tsx) | 公共弹窗、关闭及焦点处理、错误与重试提示。 |
| [frontend/src/components/Icon.tsx](../frontend/src/components/Icon.tsx) | 参考图标和首页衣物插画；不是刘看山模型或真实试衣素材。 |

### 后端公共基础

| 文件 | 简短说明 |
| --- | --- |
| [backend/requirements.txt](../backend/requirements.txt) | 参考后端运行依赖：FastAPI、Uvicorn、图片上传和 Pillow。 |
| [backend/requirements-dev.txt](../backend/requirements-dev.txt) | 在运行依赖上增加 pytest、httpx，用于测试。 |
| [backend/app/__init__.py](../backend/app/__init__.py) | 标记 Python 应用包并说明本地单用户定位。 |
| [backend/app/main.py](../backend/app/main.py) | 后端总入口、启动时建库、路由注册、统一错误、图片和构建后前端的同源服务。 |
| [backend/app/config.py](../backend/app/config.py) | 数据目录、上传限制、provider 注册表校验和 Mock 失败开关 / Data paths, upload limits, registry validation, and Mock failure switches. |
| [backend/app/db.py](../backend/app/db.py) | SQLite 连接、事务、稳定 ID、UTC 时间、迁移及中断任务恢复。 |
| [backend/app/common.py](../backend/app/common.py) | 公共成功和错误返回、固定身份查询、图片地址与套装详情聚合。 |
| [backend/app/schemas.py](../backend/app/schemas.py) | 当前 Pydantic 输入输出模型；是基础字段和当前响应，不是最终丰富属性规范。 |
| [backend/app/migrations/001_initial.sql](../backend/app/migrations/001_initial.sql) | 初始表、外键、唯一约束和索引；展示衣物、套装、故事等关系。 |

### 后端业务路由

| 文件 | 简短说明 |
| --- | --- |
| [backend/app/routers/__init__.py](../backend/app/routers/__init__.py) | 路由目录的 Python 包标记，当前为空文件。 |
| [backend/app/routers/clothes.py](../backend/app/routers/clothes.py) | 图片校验与保存、识别草稿、基础衣物的增查改及软删除、历史关联查询。 |
| [backend/app/routers/outfits.py](../backend/app/routers/outfits.py) | 校验选择，使用幂等键保存套装、衣物快照及空白故事，查询套装。 |
| [backend/app/routers/stylist.py](../backend/app/routers/stylist.py) | 组织衣橱和聊天上下文、调用建议 Mock、校验推荐 ID、保存或清空对话。 |
| [backend/app/routers/tryon.py](../backend/app/routers/tryon.py) | 创建及查询试衣任务、后台执行、保存拼图结果、记录失败并允许重试。 |
| [backend/app/routers/stories.py](../backend/app/routers/stories.py) | 故事创建、查询、编辑、删除；生成任务由 story_generations 路由处理 / Story CRUD; generation tasks are handled by the story_generations router. |

### AI 适配器与业务测试

| 文件 | 简短说明 |
| --- | --- |
| [backend/app/adapters/__init__.py](../backend/app/adapters/__init__.py) | 按能力维护 provider 注册表，并按配置创建四个 Mock 实例 / Capability-based registry and four configured Mock instances. |
| [backend/app/adapters/base.py](../backend/app/adapters/base.py) | 识别、建议、试衣和故事生成的 Python 协议 / Python protocols for recognition, recommendations, try-on, and story generation. |
| [backend/app/adapters/mock.py](../backend/app/adapters/mock.py) | 默认识别属性、分类建议、Mock 拼图和占位故事 / Default recognition, category recommendations, Mock collage, and placeholder story. |
| [backend/tests/conftest.py](../backend/tests/conftest.py) | 创建独立测试应用和临时数据库，准备测试图片与常用创建操作。 |
| [backend/tests/test_business.py](../backend/tests/test_business.py) | 验证上传、选择、幂等、历史保留、故事、任务、助手、身份边界和重启等骨架行为。 |

### 项目文档与预览

| 文件 | 简短说明 |
| --- | --- |
| [docs/PRD.md](../docs/PRD.md) | 团队重建需求草案，保留产品流程并区分现状、新增目标和待确认事项。 |
| [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md) | A/B/C/D 与负责人的职责、重建自由度、统一规范和 PR 交接要求。 |
| [docs/API.md](../docs/API.md) | 当前接口、故事 prompt、超时语义及错误契约 / Current routes, story prompt, timeout semantics, and error contract. |
| [docs/VERIFICATION.md](../docs/VERIFICATION.md) | 骨架参考实现的既有验证记录；不证明真实 AI 或重建产品已经完成。 |
| [docs/PROJECT_GUIDE.md](../docs/PROJECT_GUIDE.md) | 本文件：逐个解释全部项目自有文件，并汇总文档审查问题。 |
| [docs/tasks/ROLE_A.md](../docs/tasks/ROLE_A.md) | A 的 AI 封装任务、输入输出、对接人和验证要求。 |
| [docs/tasks/ROLE_B.md](../docs/tasks/ROLE_B.md) | B 的星云交互任务、业务接口对接和验收步骤。 |
| [docs/tasks/ROLE_C.md](../docs/tasks/ROLE_C.md) | C 的虚拟形象方案、服装范围、资源和展示验收。 |
| [docs/tasks/ROLE_D.md](../docs/tasks/ROLE_D.md) | D 的业务后端、数据库、属性分层和数据一致性任务。 |
| [docs/preview-home.png](../docs/preview-home.png) | 参考骨架桌面首页截图，非正式视觉设计定稿。 |
| [docs/preview-nebula.png](../docs/preview-nebula.png) | 使用测试衣物和模拟助手的星云截图。 |
| [docs/preview-mobile.png](../docs/preview-mobile.png) | 手机宽度下参考页面截图，包含隔离的测试数据。 |

## 4. 自动生成目录与外层文件

| 位置 | 怎么理解 |
| --- | --- |
| `frontend/node_modules/` | 安装得到的第三方依赖，通常不逐文件导读，也不随源码交接；可按锁文件重新安装。 |
| `frontend/dist/` | 构建生成的 HTML、JS、CSS，带哈希的文件名会随源码改变；不要手改来开发。 |
| 项目 `data/` | 启动后自动产生 SQLite 文件及媒体文件，具体在哪一份项目下由运行代码和配置决定；不作为团队源码。 |
| `__pycache__/`、`.pytest_cache/` | Python 和测试缓存，非业务源文件。 |
| 外层 `PRD_衣衫有你_MVP.md` | 与项目内 `docs/PRD.md` 同内容的便于阅读副本，本轮保持同步。 |
| 外层队友交接 ZIP | 本次生成统一交接包，包含最新文档与四份任务单；此前旧包失效，不应再发送。 |
| 外层 `.agents/`、`.specify/` | 先前工具配置与模板，独立于本骨架；本轮不修改或删除，也不作为业务实现。 |

若直接查看数据库，常见的业务表是 `users`、`media`、`clothes`、`outfits`、`outfit_items`、`stories`、`tryon_tasks`、`stylist_sessions`、`chat_messages`；另有迁移版本表。它们是现有 SQL 的实现示例，团队可在确认业务关系后重设计存储。

## 5. 本轮 Markdown 审查发现及处理

| 原问题 | 已作的修订 |
| --- | --- |
| README 将演示称为本地 MVP，容易让队友以为不能重写或已经交付 | 明确骨架、参考演示、允许大幅改写或从零重建，技术栈不强制。 |
| 分工仍按旧页面切分 | 更新为 A 统一 AI、B 星云、C 刘看山、D 业务后端与数据库、负责人统筹 PR。 |
| PRD 排除了 AI 自动生成故事，与最新讨论冲突 | 将故事卡片生成列为新目标，并标记当前没有代码、形式和应用规则待确认。 |
| 后端完整属性与前端精简返回没有明确区分 | 补充数据分层原则，并说明当前基础字段尚未完成丰富属性规范。 |
| 静态占位的原表述容易限制 C 或误称已完成形象 | 将静态、3D、服装和换装范围列为 C 与负责人待确认的方案；当前仍占位。 |
| 实际 OpenAPI 可能被误当成所有未来目标已经存在 | 区分当前代码契约与目标草案，不新增不存在的接口到实际 OpenAPI。 |
| 验证记录可能被误读为正式产品验收 | 记录仅覆盖参考实现和 Mock，新增目标及重建后的代码须重新验收。 |
| 旧压缩包早于最新讨论 | 负责人已授权重新打包，以新统一交接包为准；旧包不修改。 |

## 6. 请负责人优先审阅的内容

1. [README](../README.md)：是否准确说明“骨架、允许重建、统一交接”。
2. [团队分工](DEVELOPMENT.md)：A/B/C/D 的职责是否符合你的安排，公共前端页面是否需要另行分配。
3. [PRD](PRD.md)：完整属性、AI 故事生成及刘看山目标的待确认范围。
4. [API](API.md)：先看目标契约部分，再对照已有接口；确认后才交给 D 实现。
5. [验证记录](VERIFICATION.md)：哪些只是骨架验证，哪些仍没有实现。

本次交接补齐四份角色任务说明并由负责人授权重新打包，没有替团队选择供应商、确定 3D 方案或冻结全部新接口，也没有删除运行代码或改动业务数据库。
