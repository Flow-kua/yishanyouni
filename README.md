# 衣衫有你 项目骨架

**这是供团队理解需求和接口的项目骨架，包含可运行的本地参考演示。队友可以大幅修改，也可以从零重建；现有代码、目录、React / FastAPI / SQLite 技术栈均不是必须沿用的方案。**

团队开发遵循共同确认的产品行为、接口输入输出、数据关系和错误规则。需要修改公共契约时，由负责人组织确认并同步调用方。参考演示能够运行，不等于正式产品或真实 AI 服务已经完成。

**交接方式：所有人使用同一份源码与统一规范，分别阅读 A/B/C/D 的任务说明。此前的旧 ZIP 已失效；本次由负责人授权重新打包。骨架可重写，待确认的接口与方案仍需团队共同确定。**

## 先读什么与如何协作

- [逐文件导读](docs/PROJECT_GUIDE.md)：项目当前有什么、每个自有文件负责什么。
- [产品需求](docs/PRD.md)：目标行为与待确认事项。
- [团队分工与重建规范](docs/DEVELOPMENT.md)：A 封装 AI，B 做星云，C 做刘看山，D 做业务后端与数据库，负责人统筹和审查 PR。
- 各自任务：[A AI 封装](docs/tasks/ROLE_A.md)、[B 穿搭星云](docs/tasks/ROLE_B.md)、[C 刘看山](docs/tasks/ROLE_C.md)、[D 业务后端与数据库](docs/tasks/ROLE_D.md)。
- [接口说明与目标草案](docs/API.md)：区分已经存在的演示接口与尚未实现的新接口需求。
- [骨架验证记录](docs/VERIFICATION.md)：只证明参考实现曾验证的范围，不替代团队重建后的验收。

A 已明确的三项 AI 能力是虚拟试衣、穿搭建议、故事卡片生成。当前代码只有识别 Mock、建议 Mock 和试衣拼图 Mock，尚未实现 AI 故事生成；衣物属性识别的最终负责人、卡片生成形式和刘看山方案仍需确认。

**当前能力：衣物、图片、套装、故事真实持久化；衣物识别、搭配助手和虚拟试衣均为显式 Mock。没有登录或多用户隔离，启动地址仅绑定本机。**

界面预览：[首页](docs/preview-home.png)、[穿搭星云](docs/preview-nebula.png)、[手机布局](docs/preview-mobile.png)。截图使用隔离的测试数据，初次启动衣橱为空。

## 查看当前骨架演示

本机已创建 `/home/flow/miniconda3/envs/yishan-mvp`，并安装前端依赖。在项目目录执行：

```bash
bash scripts/start.sh
```

浏览器打开 <http://127.0.0.1:8000>。接口文档为 <http://127.0.0.1:8000/docs>；健康检查为 `/api/health`。脚本先检查环境、构建前端，再启动单进程后端；终端按 `Ctrl+C` 停止。重启使用同一命令，`data/` 中的记录和图片会保留。

端口被占用时使用 `YISHAN_PORT=8001 bash scripts/start.sh`。脚本不停止其他服务。

## 队友解压或克隆后如何启动

先准备 Conda 和 Node.js 22（包含 npm），然后进入含本 README 的项目根目录。ZIP 解压后该目录名为 `yishan-web`，从 GitHub 克隆后通常为 `yishanyouni`。

以下手动启动命令适用于 Windows、macOS 和 Linux 的可用 Conda 终端。Windows 可使用 Miniforge Prompt / Anaconda Prompt；已能执行 `conda` 的 PowerShell 也可以。该命令不依赖 Bash 脚本或作者电脑的 Python 路径。

```text
conda --version
node --version
npm --version
conda env create -f environment.yml
conda activate yishan-mvp
npm ci --prefix frontend
npm run build --prefix frontend
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

浏览器打开 <http://127.0.0.1:8000>，接口文档为 <http://127.0.0.1:8000/docs>。数据库首次启动自动创建，无需另外安装数据库服务器。按 `Ctrl+C` 停止，下次重新激活环境后执行最后一条启动命令即可；修改前端后先重新构建。

如已有同名环境，先确认其用途和依赖，不删除或覆盖；可以另选环境名，并使用自己选择的环境。安装位置和依赖安装由每位队友在自己的电脑上确认。端口被占用时，把最后一条命令的 `8000` 换成 `8001`，浏览器地址也对应修改。

`environment.yml` 声明参考实现的依赖；`environment.lock.yml` 是作者 Linux 环境的版本记录，不作为 Windows/macOS 的通用环境锁。前端按 `frontend/package-lock.json` 安装。Windows/macOS 启动步骤依据相同的 Python、npm 与 Uvicorn 命令整理，尚未在对应系统真机验证。

使用 Bash 启动脚本的队友，需将自己的解释器路径传给 `YISHAN_PYTHON`；脚本默认路径属于作者本机，不要直接当作你的路径。

## GitHub 与 PR 协作

仓库：<https://github.com/Flow-kua/yishanyouni>。所有人使用同一个代码基线，角色差异写在 `docs/tasks/`，不要分别维护四套不同源码包。

可以用 HTTPS 克隆并建立自己的分支，以下以 A 为例：

```text
git clone https://github.com/Flow-kua/yishanyouni.git
cd yishanyouni
git switch -c feat/role-a-ai
```

B、C、D 可分别使用 `feat/role-b-nebula`、`feat/role-c-avatar`、`feat/role-d-backend`。修改后先用 `git status` 检查文件，只提交本人任务需要的改动，再提交到自己的分支并向主分支发起 PR，由负责人审查合并。直接推送分支需要仓库写权限；权限由负责人安排，或者使用 Fork 后提交 PR 的方式。

项目 `.gitignore` 已排除 `node_modules/`、构建目录、业务数据库、`.env`、压缩包、缓存和日志，保留 `.env.example`。它只决定哪些文件应默认忽略，不替代提交前检查，也不会自动移除已经被 Git 跟踪的文件。不要把外层整个 Hackathon 文件夹当作项目仓库根目录。

## 开发模式

两个终端分别执行：

```bash
# 终端一：项目根目录
cd backend
/home/flow/miniconda3/envs/yishan-mvp/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

```bash
# 终端二：项目根目录
cd frontend
npm run dev -- --host 127.0.0.1
```

访问 Vite 打印的地址（通常为 `http://127.0.0.1:5173`）。Vite 将 `/api` 请求代理给 8000 端口，包括图片；只有开发模式需要同时运行两个服务。实际启动以 `scripts/start.sh` 为准。

## 当前参考代码能够演示的流程

1. 首页快捷上传或「我的衣橱 → 上传衣物」，选 JPEG、PNG 或 WebP 图片。默认最大 8 MB、最多 2400 万像素；图片解码校验后转成最长边不超过 2048 的 JPEG，移除原始 EXIF 信息。
2. 确认或修改名称、类别和颜色。模拟识别只填默认值，不分析图片。未确认图片在衣橱的「待确认照片」中可恢复、重试或继续保存。
3. 至少保存两件衣物，到「穿搭星云」选择。类别和顺序自由，支持上一层、替换、移除、清空；每套最多 20 件。同一件衣物不可重复选择。
4. 打开助手，在 AI 主导或用户主导模式发送场景、问题；应用建议后才改变选择。助手使用按类别补齐的演示规则，可读取最近 5 轮上下文；没有外部来源，返回空来源列表。清空聊天不影响选择。
5. 确认套装，先保存套装与空白故事，再创建模拟试衣任务。结果是带 `MOCK` 标记的衣物拼图，不是真人试衣。
6. 「穿搭记忆」里编辑故事、日期，保存并重新打开。可以删除故事卡片后重建；套装仍保留。
7. 在衣橱删除一件已使用衣物：新选择中不再出现，历史套装仍可回看原名称、图片和故事。
8. 停止、重启服务，确认衣物、图片、故事仍存在。

「刘看山」使用中性占位插画并标注待授权；「穿搭社区」只有建设中页面。

## 数据与配置

默认数据目录为项目根目录 `data/`，其中 `yishan.sqlite3` 为业务数据库，`media/` 保存规范化图片及 Mock 拼图。 运行哪一份项目代码，默认就使用那份代码目录下的 `data/`；当前工作区副本与整理后的交付目录不会自动共用数据库。首次启动自动执行版本化迁移，启用外键和 WAL。`data/`、`.env`、数据库和日志已加入忽略规则。

`.env.example` 仅作变量说明，**不会自动读取**。如需切换数据目录，可在当前启动命令前设置变量：

```bash
YISHAN_DATA_DIR=/你选择的本地数据目录 bash scripts/start.sh
```

| 变量 | 默认值 | 含义 |
| --- | --- | --- |
| `YISHAN_PYTHON` | 本机批准的 Conda 解释器路径 | 启动和测试脚本使用的 Python |
| `YISHAN_PORT` | `8000` | 单服务启动端口 |
| `YISHAN_DATA_DIR` | 项目 `data/` | 数据库、图片目录 |
| `YISHAN_MAX_UPLOAD_MB` | `8` | 允许 1–20 MB，前端读取后端值 |
| `YISHAN_CHAT_ROUNDS` | `5` | 默认上下文轮数，允许 1–20 |
| `YISHAN_*_PROVIDER` | `mock` | 识别、助手、试衣目前只注册 Mock |
| `YISHAN_STORY_PROVIDER` | `mock` | 故事生成 provider，默认 mock；真实适配器由 A 交付后注册 |
| `YISHAN_MOCK_RECOGNITION_FAIL` | `0` | `1` 时模拟识别失败，仍可手填 |
| `YISHAN_MOCK_TRYON_FAIL` | `0` | `1` 时模拟试衣失败，允许重试 |

失败场景示例：`YISHAN_MOCK_TRYON_FAIL=1 bash scripts/start.sh`。创建套装后查看失败状态，编辑并保存故事；停止服务，恢复默认值启动，再从详情重试拼图，验证记录保留。测试此场景时建议指定专用 `YISHAN_DATA_DIR`。

## 验证和接口契约

```bash
bash scripts/test.sh
# 更改路由或模型后，重新导出实际 OpenAPI
/home/flow/miniconda3/envs/yishan-mvp/bin/python scripts/export_contract.py
```

后端测试使用 pytest 临时目录，不使用真实业务数据库。覆盖识别失败、非法文件、草稿恢复、并发幂等提交、故事约束、软删除快照、助手上下文与输出校验、试衣失败重试、跨身份拒绝访问及重启持久化。前端构建包含 TypeScript 检查。实际验证记录见 [验收记录](docs/VERIFICATION.md)。

API 字段和错误结构见从代码导出的 [OpenAPI JSON](contracts/openapi.json)；调用及数据规则见 [接口说明](docs/API.md)。模块分工与扩展位置见 [开发说明](docs/DEVELOPMENT.md)。

## 骨架边界与待实现内容

- 固定身份 `local-demo`，同一服务实例的所有访问者会看到同一份数据。私有图片不具备真正的账号访问控制；公开部署前需要身份认证、数据隔离及图片权限。
- 尚未实现丰富衣物属性与精简展示字段的完整分层，也没有 AI 故事卡片生成、真实刘看山形象或 3D 换装。
- 默认不上传真人照片，尚未接入真实模型、试衣供应商或知乎 MCP；真实适配器必须先实现统一协议，再配置超时、输出校验、凭据和数据使用约定，不能只改 provider 名字。未经实现的 provider 会在启动时明确报错。
- 试衣使用进程内后台任务，按单进程运行；重启中断的任务标记为失败，用户可新建任务重试。尚无独立任务队列或多进程恢复机制。
- 衣物软删除；图片保留以支持历史快照。未确认草稿可恢复，没有自动清理图片策略。衣橱选择暂存在浏览器 sessionStorage，助手会话 ID 保存在 localStorage；衣物、套装、故事和聊天正文保存在后端数据库。
- 尚未实现分页、多人协作和面向公网的上传限流。当前定位是可运行的本地项目骨架；重建版本需要重新验证。

实现时参考了 [FastAPI 文件上传文档](https://fastapi.tiangolo.com/tutorial/request-files/)、[Vite 后端集成文档](https://vite.dev/guide/backend-integration.html) 和 [Python sqlite3 文档](https://docs.python.org/3.12/library/sqlite3.html)。
