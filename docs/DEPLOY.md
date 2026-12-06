# 部署指南

衣衫有你 = FastAPI 后端 + SQLite + 媒体文件，前端构建产物由后端同源托管。公开衣橱通过同一台服务共享，个人衣橱和草稿保存在用户浏览器。
**架构约束**：后台任务（试衣/故事生成）与数据库都在单个进程内，必须单实例常驻运行，
不能多 worker、不能用无状态 Serverless。部署后访问 `http://服务器IP:8000` 即可使用。将 `YISHAN_ENABLE_SERVER_DEMO` 保持为 `0`，以关闭旧版单用户演示的共享衣物、故事和媒体接口。公开部署可在反代层按需要限制发布者。

## 方式一：Docker（推荐）

服务器只需安装 Docker。

```bash
# 1) 构建镜像（国内网络默认走 npmmirror + 阿里云 pip 镜像）
docker build -t yishanyouni .

# 2) 准备 .env（真实 AI 需要；只演示流程可全用 mock）
#    变量清单见下方「环境变量」，复制到服务器 .env（不要提交进 git）

# 3) 运行：数据目录挂到宿主机，重启不丢
docker run -d --name yishanyouni -p 8000:8000 --env-file .env \
  -v "$PWD/data:/app/data" --restart unless-stopped yishanyouni

# 4) 验证
curl http://127.0.0.1:8000/api/health
```

日常操作：`docker logs -f yishanyouni`（看日志）、`docker restart yishanyouni`（重启）、
更新版本 = 重新 build 后 `docker rm -f yishanyouni` 再 run。

## 方式二：裸机部署

服务器装 Conda + Node.js 22：

```bash
# 前端
cd frontend && npm ci --registry=https://registry.npmmirror.com && npm run build && cd ..
# 后端
conda create -n yishan-mvp python=3.12 -y && conda activate yishan-mvp
pip install -r backend/requirements.txt
# 配置环境变量后启动（tmux 常驻示例）
cd backend && tmux new -s yishan 'python -m uvicorn app.main:app --host 0.0.0.0 --port 8000'
```

## 环境变量清单

| 变量 | 必填 | 说明 |
|---|---|---|
| `YISHAN_DATA_DIR` | 否 | 数据目录（SQLite+图片），默认项目 data/；Docker 已设为 /app/data |
| `YISHAN_SEED_DEMO_WARDROBE` | 否 | 默认 `1`，开放 20 件演示衣物供浏览器首次加入衣橱。设 `0` 可关闭。 |
| `YISHAN_RECOGNITION_PROVIDER` | 否 | `mock` / `glm`（真实识别需配下两行） |
| `YISHAN_RECOGNITION_API_KEY` / `YISHAN_RECOGNITION_MODEL` | glm 时 | 智谱 GLM-4V 密钥与模型 |
| `YISHAN_STYLIST_PROVIDER` | 否 | `mock` / `glm`（真实建议需配 key 与知乎 secret） |
| `YISHAN_STYLIST_API_KEY` / `YISHAN_STYLIST_MODEL` | glm 时 | 智谱 GLM-4 密钥与模型 |
| `YISHAN_ZHIHU_ACCESS_SECRET` / `YISHAN_ZHIHU_BASE_URL` | glm 时 | 知乎开放平台 secret 与地址 |
| `YISHAN_TRYON_PROVIDER` | 否 | `mock` / `aidge`（真实试衣**必须同时配 OSS**，图片需公网 URL） |
| `YISHAN_TRYON_API_KEY` / `YISHAN_TRYON_ENDPOINT` | aidge 时 | 阿里云 Aidge 密钥与 endpoint |
| `YISHAN_TRYON_MODEL_TEMPLATE_URL_FEMALE/MALE` | 否 | 官方模特模板，已有默认值 |
| `YISHAN_STORY_PROVIDER` | 否 | `mock` / `glm`（真实故事需配下两行） |
| `YISHAN_STORY_API_KEY` / `YISHAN_STORY_MODEL` | glm 时 | 智谱 GLM-4 密钥与模型 |
| `YISHAN_OSS_ENDPOINT` / `YISHAN_OSS_BUCKET` | aidge 时 | 阿里云 OSS 地址与桶名 |
| `YISHAN_ALI_AK_ID` / `YISHAN_ALI_AK_SECRET` | aidge 时 | 阿里云 AccessKey（仅存服务器 .env，不进仓库） |
| `YISHAN_CHAT_ROUNDS` / `YISHAN_MAX_UPLOAD_MB` | 否 | 对话轮数 / 上传上限，默认 5 / 8 |

## 服务器选型与网络

- 腾讯云轻量应用服务器：个人认证有 1 个月试用（2核2G3M/40GB），试用期续费 3.5 折；**国内地域 IP 直连演示可用，域名备案来不及就跳过**
- 阿里云轻量/学生机亦可；**香港/海外地域免 ICP 备案**
- 服务器需能出网访问：智谱 open.bigmodel.cn、阿里云 Aidge/OSS、npm/pip 镜像
- 演示访问 `http://IP:8000`；如需 HTTPS 用 nginx 反代 + 证书
- **CloudBase 云托管不适用**：官方不支持有状态服务（数据库类），容器文件系统不持久，SQLite 与上传图片会随实例重建丢失

### 腾讯云轻量部署速查

1. 控制台**防火墙放行 TCP 8000**（默认只开 22/80/443，漏了这一步外部访问不到）
2. 系统选 Docker CE 应用镜像或 Ubuntu 22.04 自装 Docker
3. 代码上传（国内服务器直连 GitHub 可能不稳）：本机 `docker save yishanyouni | gzip > yishan.tar.gz` 后 scp 上传，服务器 `gunzip -c yishan.tar.gz | docker load`；或推腾讯云 TCR 镜像仓库后拉取
4. 服务器上放好 `.env`（密钥不进 git），执行方式同「方式一」的 docker run（`-v $PWD/data:/app/data` 持久化数据）

## 数据备份

全部业务数据 = `data/` 目录（SQLite 一个文件 + media 图片）。备份即拷贝该目录；恢复即放回后重启。

## 注意事项

- 单进程单实例：不要开多个 uvicorn worker，后台任务与重启恢复依赖单进程
- 所有密钥只放服务器 `.env`，不进 git（.gitignore 已排除）
- 服务重启时未完成的试衣/故事任务会自动置为失败，用户可重试
