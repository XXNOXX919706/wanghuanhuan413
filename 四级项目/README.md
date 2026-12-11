# 腾讯动漫 · LLM 应用设计

在原有「腾讯动漫」移动端静态页面的基础上，增加 Node.js + Express 中间层，调用大语言模型 API，实现前后端分离的 AI 应用。

> 课程：高级网页设计 I · LLM 应用设计
> 姓名：王欢欢　学号：24002120413
> 本项目为课程作业演示，非真实商业网站。

## 一、项目架构

```
浏览器（原生 HTML/CSS/JS）
        │  HTTP/JSON  /api/*
        ▼
Node.js + Express 中间层（端口 8413）
  · 保管 API Key、统一响应、跨域、日志
        │  HTTPS
        ▼
大模型 API（硅基流动 SiliconFlow）
  · 对话 / 向量化 / 多模态 / 语音识别
        │
        ▼
MySQL 8.0（comic_ai）
  · 会话、消息、知识库文档与片段、识别记录
```

前端不接触任何密钥；所有模型请求由后端转发。

## 二、功能清单

### 原有漫画页面

- 首页：轮播 Banner、推荐漫画、榜单精选、收藏 / 喜欢、返回顶部
- 分类：题材分类、热门题材、男生爱看 / 女生爱看
- 排行榜：金银铜颁奖台 + 4~10 名榜单
- 我的 / 个人中心：用户资产、福利中心、设置入口
- 阅读：封面、简介、评分、选集、继续阅读
- 搜索：联想提示、历史记录、猜你想搜、双列卡片

### 三级项目：完整网站与后台（2026-12-04 新增）

- 首页、分类、排行、搜索、详情、我的全部改为调用后端接口渲染，主数据来自 MySQL
- 登录页 `login.html`、注册页 `register.html`：正则校验、scrypt 加盐密码存储、token 登录态保持
- 详情页 `4.comic_detail.html`：URL 传参 `?id=`、阅读量 +1、评论列表与发表评论、相关推荐
- 后台管理 `8. admin.html`：仪表盘（本地 ECharts 柱状图 + 折线图，数据来自统计接口）
- 后台三实体管理：漫画 / 用户 / 评论，均支持列表、搜索、分页、新增、编辑、删除；用户可在后台修改头像路径
- 管理接口鉴权：未登录返回 401，非管理员返回 403，前端统一拦截并跳转登录页
- 阅读端与后台分离：管理员登录后只能进入 PC 后台，访问首页等阅读端页面会自动跳回后台；阅读端不再显示任何后台入口；普通用户打开后台地址会自动返回首页
- AI 入口：全站右下角「AI 助手」悬浮球，点击展开 AI 客服 / 智能聊天 / 知识库 / 多模态 / 评论分析
- 首页轮播图下方 6 个圆形入口由 `whh_quick_entry` 表驱动，PC 后台可修改图片、文字、链接并上传新图
- 首页轮播图、我的页头像/会员卡/福利卡券、阅读页大图与章节图由 `whh_site_image` 表驱动，后台「图片管理」可修改路径并上传新图，前台刷新即生效

演示账号：

| 角色 | 用户名 | 密码 |
| --- | --- | --- |
| 管理员 | admin | admin123 |
| 普通用户 | wanghuanhuan | whh123456 |


### 新增 AI 功能

| 方向 | 页面 | 能力 |
| --- | --- | --- |
| ① 基础 AI 聊天 | `chat.html` | 多轮对话、会话列表、重命名 / 删除、历史回放、Token 预算与早期消息摘要压缩、Markdown 与代码块渲染、Enter 发送 / Shift+Enter 换行、中断请求 |
| ② RAG 知识库 | `kb.html` | PDF / TXT / MD 上传、解析、切分、向量化、Top-K 检索、带引用来源问答、文档删除 |
| ③ Harness Engineering | `comment.html` | 漫画评论情感分析、0~100 情感得分、评价维度、实体抽取、关键词、结构化 JSON 校验与低置信度复核 |
| ④ 自选：多模态 | `media.html` | 漫画封面 OCR 文字识别、图像内容识别（结构化 JSON）、语音识别转文字 |

> 已覆盖指导书推荐的第 ②③④ 类方向，并额外完成第 ① 类基础聊天。第 ④ 类属于「基于 LLM API 调用的自选题」，按课程要求需经教师确认；当前实现为 OCR / 图像识别 / 语音识别三个标签页，可按教师意见裁剪。

## 三、目录结构

```
四级项目/
├── frontend/                 # 前端（原生，无框架、无 CDN）
│   ├── index.html            # 首页 + AI 入口
│   ├── chat.html             # ① AI 聊天
│   ├── kb.html               # ② 知识库
│   ├── comment.html          # ③ 评论情感分析
│   ├── media.html            # ④ 多模态
│   ├── 2.category.html
│   ├── 3.rank.html
│   ├── 4.comic_detail.html
│   ├── 4.mine.html
│   ├── 5. read.html
│   ├── 6. search.html
│   ├── 8. admin.html
│   ├── css/                  # style.css / iconfont.css / ai.css
│   ├── js/                   # script.js / ai-common.js / chat.js / kb.js / media.js
│   ├── data/                 # 页面静态 JSON
│   └── images/               # 漫画封面、我的页/阅读页图片与后台上传图
├── backend/
│   ├── server.js             # Express 入口
│   ├── db.js                 # MySQL 连接池与建表
│   ├── routes/               # ai.js / sessions.js / kb.js
│   ├── services/             # llm.js / rag.js / upload.js
│   ├── utils/                # http.js / text.js / system.js
│   ├── sql/                  # init.sql / seed.sql
│   ├── uploads/              # 上传文件（不提交）
│   ├── .env                  # 本地配置（不提交）
│   ├── .env.example
│   ├── yuan_interface.md     # 接口清单
│   └── yuan_database.md      # 数据库说明
├── .gitignore
├── AGENTS.md                 # 开发规范
├── README.md
└── whh_prompt.md             # 提示词总记录（含全部对话）
```

## 四、在线演示

GitHub Pages 静态演示版（内置数据库导出的漫画数据，不含后端与登录）：

<https://xxnoxx919706.github.io/wanghuanhuan413/>

- 首页、分类、排行、搜索、详情、阅读页可正常浏览漫画数据
- 登录、注册、发表评论、后台管理需要本地启动后端（见下方快速开始）
- 演示版源码位于仓库 `main` 分支，开发代码位于 `master` 分支

## 五、快速开始

### 1. 配置环境变量

复制 `backend/.env.example` 为 `backend/.env`，至少填写两项：

```ini
LLM_API_KEY=你的硅基流动 API Key
DB_PASSWORD=你的 MySQL 密码
```

其余默认值：

```ini
PORT=8413
LLM_BASE_URL=https://api.siliconflow.cn/v1
LLM_MODEL=deepseek-ai/DeepSeek-V4-Flash
LLM_EMBED_MODEL=BAAI/bge-m3
LLM_VISION_MODEL=Qwen/Qwen3-VL-8B-Instruct
LLM_ASR_MODEL=FunAudioLLM/SenseVoiceSmall
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_NAME=comic_ai
CHAT_TOKEN_BUDGET=4000
CHAT_KEEP_ROUNDS=6
```

> 模型名称以你所开通的平台为准；若平台不支持某个模型，修改对应变量即可。

### 2. 安装依赖

```bash
cd backend
npm install
```

### 3. 初始化数据库

```bash
npm run db:init            # 建库建表（含 whh_ 业务表）
npm run db:seed            # 写入原有 15 条测试数据
node scripts/whh-seed.js   # 写入登录/分类/漫画/评论测试数据（8/8/12/12 条）
```

### 4. 启动

```bash
npm start
```

浏览器访问 <http://localhost:8413>。

开发时可使用 `npm run dev`（Node 原生 watch 模式）。

### 5. 停止服务

在启动终端按 `Ctrl + C`。

## 六、接口概览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查（含数据库状态） |
| GET | `/api/sessions` | 会话列表 |
| POST | `/api/sessions` | 新建会话 |
| PATCH | `/api/sessions/:id` | 重命名会话 |
| DELETE | `/api/sessions/:id` | 删除会话 |
| GET | `/api/sessions/:id/messages` | 历史消息 |
| POST | `/api/ai/chat` | 多轮聊天 |
| POST | `/api/ai/rag-chat` | 知识库问答 |
| POST | `/api/ai/comment-analysis` | 评论情感分析与实体抽取 |
| POST | `/api/kb/upload` | 上传知识库文件 |
| GET | `/api/kb/list` | 文档列表 |
| DELETE | `/api/kb/:id` | 删除文档 |
| POST | `/api/ai/ocr` | OCR 文字识别 |
| POST | `/api/ai/vision` | 图像内容识别 |
| POST | `/api/ai/asr` | 语音识别 |
| POST | `/api/auth/register` | 注册（scrypt 密码哈希） |
| POST | `/api/auth/login` | 登录，返回 token |
| GET | `/api/auth/me` | 当前登录用户 |
| GET | `/api/categories` | 分类列表（含漫画数量） |
| GET | `/api/comics` | 漫画列表（分页/关键词/分类/排序/推荐） |
| GET | `/api/comics/:id` | 漫画详情 + 评论 + 相关推荐 |
| GET | `/api/search` | 关键词搜索（分页） |
| POST | `/api/comics/:id/comments` | 发表评论（需登录） |
| GET | `/api/admin/stats` | 仪表盘统计（需管理员） |
| GET/POST/PUT/DELETE | `/api/admin/comics` | 漫画 CRUD（需管理员） |
| GET/PUT/DELETE | `/api/admin/users` | 用户管理（需管理员） |
| GET/DELETE | `/api/admin/comments` | 评论管理（需管理员） |
| GET | `/api/site-images` | 站点固定图片映射（轮播/我的/阅读页） |
| GET/PUT | `/api/admin/site-images` | 图片位置列表与修改（需管理员） |
| POST | `/api/admin/site-images/upload` | 上传站点图片（需管理员） |

完整参数、响应示例与错误码见 [backend/yuan_interface.md](backend/yuan_interface.md)。

统一响应格式：

```json
{ "code": 0, "msg": "ok", "data": {} }
```

## 七、数据库

- 库名：`comic_ai`
- 表：`session`、`message`、`kb_document`、`kb_chunk`、`media_record`
- 三级项目新增：`whh_user`、`whh_category`、`whh_comic`、`whh_comment`
- 建表脚本：[backend/sql/init.sql](backend/sql/init.sql)、[backend/sql/whh_init.sql](backend/sql/whh_init.sql)
- 测试数据：[backend/sql/seed.sql](backend/sql/seed.sql)（15 条）、`whh_init.sql`（40 条）
- 详细说明：[backend/yuan_database.md](backend/yuan_database.md)

## 八、上下文管理与提示词

- 系统提示词位于 `backend/routes/ai.js` 的 `CHAT_SYSTEM_PROMPT`，明确角色、任务、约束与输出格式。
- 每次聊天先落库用户消息，再读取历史；当估算 Token 超过 `CHAT_TOKEN_BUDGET` 时，把较早消息压缩为摘要写入 `session.summary`，只保留最近 `CHAT_KEEP_ROUNDS` 轮。
- RAG 问答把检索到的 Top-4 片段拼入提示词，要求模型只依据资料回答并标注引用。
- 评论分析先定义 JSON 结构并附 few-shot 示例；解析失败自动重试一次，后端对枚举、数值范围、数组长度做校验，置信度低于 0.6 时标记人工复核。
- 图像识别要求模型只返回 JSON，后端执行解析、字段与类型校验，低置信度标记人工复核。
- 终端会打印「发送给 LLM 的提示词」与「LLM 返回内容」，便于实验取证。

## 九、安全与提交要求

- API Key 与数据库密码只保存在 `backend/.env`，该文件已被 `.gitignore` 排除。
- 前端与静态资源中不包含任何密钥。
- 提交前删除 `node_modules` 与 `backend/uploads` 中的临时文件。
- 源码压缩包与实验报告按「学号-姓名」命名。

## 十、注意事项

1. **端口**：指导书示例为 8325（学号后三位），按你的学号 24002120413 推导为 **8413**；若教师另有规定，请修改 `.env` 中的 `PORT`。
2. **模型可用性**：视觉与语音模型需要在硅基流动控制台确认已开通；如名称变化，仅需修改 `.env`，无需改代码。
3. **PDF 解析**：依赖 `pdf-parse`，扫描版 PDF（纯图片）无法直接提取文字，需先 OCR。
4. **自选题确认**：④ 多模态属于自选题目，提交前请与教师确认业务场景与功能边界。
5. **首次运行**：若 `/api/health` 的 `data.db` 显示 `Access denied`，说明 `.env` 中的数据库密码未填写或错误；若聊天提示未配置 API Key，请检查 `LLM_API_KEY`。
