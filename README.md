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

当前支持浏览器私密衣橱和服务器公开衣橱。衣物、图片、套装和故事可以在同一浏览器继续查看。

| 能力 | 当前状态 |
| --- | --- |
| 衣物录入、属性编辑与分类浏览 | 照片和属性保存在浏览器 |
| 星云选择、套装保存与历史回看 | 支持本地演示 |
| 故事卡片的手动编辑与保存 | 支持本地演示 |
| 衣物属性与搭配建议 | 手动填写衣物属性，按当前衣橱给出本机搭配建议 |
| 搭配预览 | 本机生成衣物拼图 |
| 故事草稿 | 支持用本机模板生成，之后可手动编辑 |
| 刘看山虚拟形象 | 后续开发目标 |
| 公开衣橱 | 主动分享衣物或穿搭预览，可从同一部署撤回 |

默认模式把个人衣物、搭配、试衣效果和故事保存在当前浏览器。配置 Aidge 和 OSS 后，可以先选模特生成试衣效果，处理过程会临时上传选中的照片。生成后可选择「仅保存在本机」或「公开到衣橱」，确认公开时只分享显示的名称和效果图。衣物详情也提供单件公开入口，确认时上传所选衣物的照片、类别和颜色。公开衣橱由所有访问同一套部署的浏览器共享。

Private wardrobe data stays in the browser. The shared wardrobe displays only starter samples and explicitly published photos or outfit previews.

## 配置变量 / Configuration variables

激活 `yishan-mvp` 后，在项目根目录运行 `python scripts/configure_ai.py`，可打开本地 AI 配置窗口。窗口将配置保存到 Git 忽略的 `.env`，也可以参照 `.env.example` 手动填写。

保存后用 `bash scripts/start.sh` 启动或重启开发服务。这个脚本会加载 `.env`，进程已有的同名环境变量优先。直接用 Uvicorn 启动 `app.main:app` 时，服务从启动环境获取配置。

选用通义千问时，衣物识别、穿搭建议和故事生成可共用一个百炼 API Key。使用工作空间密钥时，在配置窗口同时填写该工作空间的 OpenAI 兼容地址。衣物识别默认用 `qwen3-vl-plus`，建议与故事默认用 `qwen-flash`。选择照片后会自动回填可识别的属性，检查后即可保存。

| 变量 / Variable | 默认值 / Default | 说明 / Description |
| --- | --- | --- |
| `YISHAN_RECOGNITION_PROVIDER` | `mock` | 衣物识别 provider；必须在注册表中登记 / Clothing-recognition provider; must be registered. |
| `YISHAN_STYLIST_PROVIDER` | `mock` | 穿搭助手 provider；必须在注册表中登记 / Stylist provider; must be registered. |
| `YISHAN_TRYON_PROVIDER` | `mock` | 试衣 provider；必须在注册表中登记 / Try-on provider; must be registered. |
| `YISHAN_STORY_PROVIDER` | `mock` | 故事生成 provider；必须在注册表中登记 / Story-generation provider; must be registered. |
| `YISHAN_DATA_DIR` | `data/` | SQLite 与媒体目录 / SQLite and media directory. |
| `YISHAN_SEED_DEMO_WARDROBE` | `1` | 开放演示衣物供浏览器首次加入衣橱。在旧版开发模式下也会导入本地后端。设为 `0` 可跳过。 |
| `YISHAN_ENABLE_SERVER_DEMO` | `0` | 只在受信任的本地开发环境使用 `1` 并访问 `/?mode=server-demo#home`，此时会启用旧版单用户的后端保存和云 AI 流程。 |
| `YISHAN_CHAT_ROUNDS` | `5` | 助手上下文轮数，范围 1–20 / Stylist context rounds, 1–20. |
| `YISHAN_MAX_UPLOAD_MB` | `8` | 图片上传上限，范围 1–20 MB / Upload limit, 1–20 MB. |
| `YISHAN_MOCK_RECOGNITION_FAIL` | `0` | 设为 `1` 模拟识别失败 / Set to `1` to simulate recognition failure. |
| `YISHAN_MOCK_TRYON_FAIL` | `0` | 设为 `1` 模拟试衣失败 / Set to `1` to simulate try-on failure. |
| `YISHAN_OSS_ENDPOINT` / `YISHAN_OSS_BUCKET` / `YISHAN_ALI_AK_ID` / `YISHAN_ALI_AK_SECRET` | 空 / Empty | 试衣图片的 OSS 外网域名、Bucket 和有读写权限的凭证。Bucket 可保持私有，后端向 Aidge 提供 10 分钟有效的图片链接。 |

Provider configuration is validated during startup. An unregistered value raises an error listing the available values; the default behavior remains all-Mock.

## 技术概览

当前参考实现采用 **React + TypeScript + Vite** 构建前端，使用 **FastAPI** 提供业务接口，使用 **SQLite 与本地文件存储**保存业务数据和图片。

## 本地体验

<details>
<summary>展开启动步骤</summary>

准备 Conda 和 Node.js 22，在项目根目录执行：

```text
conda env create -f environment.yml
conda activate yishan-mvp
npm ci --prefix frontend
npm run build --prefix frontend
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

打开 <http://127.0.0.1:8000> 体验页面，接口文档位于 <http://127.0.0.1:8000/docs>。按 `Ctrl+C` 停止服务，后续重新激活环境并执行最后一条命令即可启动；修改前端后先重新构建。

如已有同名 Conda 环境，先确认其用途，也可以另选环境名。数据默认保存在项目的 `data/` 中，首次启动自动初始化数据库。

项目自带 10 件上衣和 10 条裤子，默认在公开衣橱可见并首次加入浏览器衣橱。浏览器中的私密记录跟随当前浏览器配置，清除网站数据会删除这些记录。旧版单用户后端记录仍留在原数据目录，可在受信任的本地开发模式下访问。

Windows/macOS 启动步骤尚未真机验证；`environment.lock.yml` 仅记录原 Linux 参考环境。

</details>

## 后续方向

- 验证真实衣物识别、穿搭建议、虚拟试衣与故事生成服务。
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
