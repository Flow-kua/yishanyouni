# 衣衫有你

> 穿上今天的好心情，让每一次搭配都有故事。

**数字衣橱 · 穿搭探索 · 故事记录**

衣衫有你是一款围绕个人衣橱与穿搭记忆的 Web 项目。将已有衣物收进数字衣橱，在「穿搭星云」中探索组合，再把一次搭配和背后的故事一起保存。

我们希望让熟悉的衣物拥有新的可能，也让日常穿搭成为值得回看的生活片段。

## 核心体验

| 模块 | 可以做什么 |
| --- | --- |
| 我的衣橱 | 上传衣物图片，确认或修改属性，分类浏览、查看详情和管理衣物。 |
| 穿搭星云 | 从已有衣物中自由选择、回退、替换和组合，探索适合自己的搭配。 |
| 搭配助手 | 输入场景或想法，查看建议，并由用户决定是否应用到当前选择。 |
| 穿搭记忆 | 保存套装，编辑故事与日期，重新打开并回顾自己的穿搭记录。 |

## 从衣物到故事

**上传衣物 → 确认属性 → 探索搭配 → 保存穿搭 → 记录故事**

选择与聊天记录分别维护，应用建议后才会改变搭配。衣物移出当前衣橱后，已有穿搭仍保留历史记录；试衣失败也不影响已保存的套装和手动故事编辑。

## 当前进度

目前提供可运行的本地单用户参考演示，衣物、图片、套装和故事支持持久化保存。

| 能力 | 当前状态 |
| --- | --- |
| 衣物上传、属性编辑与分类浏览 | 支持本地演示 |
| 星云选择、套装保存与历史回看 | 支持本地演示 |
| 故事卡片的手动编辑与保存 | 支持本地演示 |
| 衣物识别与搭配建议 | Mock 演示 |
| 虚拟试衣 | Mock 衣物拼图 |
| AI 故事生成、刘看山虚拟形象 | 后续开发目标 |
| 穿搭社区 | 建设中占位页面 |

识别、建议和试衣尚未接入真实 AI 服务。当前版本用于本地演示；多人使用和公开部署前，需要补齐身份认证、数据隔离与图片访问控制。

## 技术概览

当前参考实现采用 **React + TypeScript + Vite** 构建前端，使用 **FastAPI** 提供业务接口，使用 **SQLite 与本地文件存储**保存业务数据和图片。

## 本地体验

<details>
<summary>展开启动步骤</summary>

准备 Conda 和 Node.js 22，在项目根目录执行。

Prepare Conda and Node.js 22, then run the following commands from the repository root:

```text
conda env create -f environment.yml
conda activate yishan-mvp
npm ci --prefix frontend
npm run build --prefix frontend
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

打开 <http://127.0.0.1:8000> 体验页面，接口文档位于 <http://127.0.0.1:8000/docs>。按 `Ctrl+C` 停止服务，后续重新激活环境并执行最后一条命令即可启动；修改前端后先重新构建。

Open <http://127.0.0.1:8000> for the app and <http://127.0.0.1:8000/docs> for the API docs. Press `Ctrl+C` to stop the server; reactivate the environment and rerun the last command to start it again. Rebuild the frontend after frontend changes.

如已有同名 Conda 环境，先确认其用途，也可以另选环境名。数据默认保存在项目的 `data/` 中，首次启动自动初始化数据库。

Windows/macOS 启动步骤尚未真机验证；`environment.lock.yml` 仅记录原 Linux 参考环境。
Windows/macOS startup steps have not been verified on physical machines; `environment.lock.yml` records only the original Linux reference environment.

### 后端启动与测试 / Backend startup and testing

在 Windows PowerShell 中，先进入后端目录；环境变量只对当前 PowerShell 会话生效：
In Windows PowerShell, first enter the backend directory; environment variables apply only to the current PowerShell session:

```powershell
cd backend
$env:YISHAN_PYTHON = "C:\path\to\python.exe"
$env:YISHAN_PORT = "8000"
```

直接运行后端测试和启动命令：
Run the backend tests and server directly:

```powershell
python -m pytest -q -p no:cacheprovider
python -m uvicorn app.main:app --reload
```

如果 PowerShell 中的 `python` 已经指向目标环境，可以省略 `YISHAN_PYTHON`；也可以按需设置其他 `YISHAN_...` 环境变量。`.env.example` 不会自动加载。
If PowerShell's `python` already points to the target environment, `YISHAN_PYTHON` may be omitted; set other `YISHAN_...` variables as needed. `.env.example` is not loaded automatically.

`scripts/start.sh` 和 `scripts/test.sh` 是 Bash 脚本，在 Windows 上需要通过 Git Bash 或 WSL 运行；PowerShell 请使用上面的直接命令。
`scripts/start.sh` and `scripts/test.sh` are Bash scripts and require Git Bash or WSL on Windows; use the direct commands above in PowerShell.

</details>

## 后续方向

- 接入真实衣物识别、穿搭建议与虚拟试衣服务。
- 增加 AI 故事卡片生成能力。
- 确认并实现刘看山虚拟形象方案。
- 完善身份认证、用户数据隔离及部署方案。

## 项目文档

| 想了解的内容 | 文档入口 |
| --- | --- |
| 产品范围、交互流程与后续计划 | [产品需求](docs/PRD.md) |
| 模块协作与开发约定 | [开发说明](docs/DEVELOPMENT.md) |
| 业务接口与数据规则 | [接口说明](docs/API.md) |
| 现有代码与文件职责 | [项目导读](docs/PROJECT_GUIDE.md) |
| 参考演示的验证范围 | [验证记录](docs/VERIFICATION.md) |

---

**衣衫有你，让穿搭有故事。**
