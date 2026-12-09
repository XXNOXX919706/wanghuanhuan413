# AGENTS.md · 项目协作与开发规范

本文件用于约束本项目的开发方式，供人和 AI 助手共同遵守。任何改动都必须与本文档、`README.md`、`backend/yuan_interface.md`、`backend/yuan_database.md` 保持一致。

## 1. 项目定位

- 课程：高级网页设计 I · LLM 应用设计
- 项目：在「腾讯动漫」静态页面基础上，增加 Node.js + Express 中间层，调用大语言模型 API，形成前后端分离的 AI 应用。
- 作者：王欢欢　24002120413

## 2. 目录规范

```
四级项目/
├── frontend/                 # 前端：原生 HTML / CSS / JavaScript，禁止框架与 CDN
│   ├── index.html            # 首页
│   ├── 2.category.html       # 分类
│   ├── 3.rank.html           # 排行榜
│   ├── 4.comic_detail.html   # 漫画详情
│   ├── 4.mine.html           # 我的
│   ├── 5. read.html          # 阅读页
│   ├── 6. search.html        # 搜索
│   ├── 8. admin.html         # PC 后台管理
│   ├── login.html            # 登录
│   ├── register.html         # 注册
│   ├── chat.html             # ① 基础 AI 聊天
│   ├── kb.html               # ② RAG 知识库
│   ├── comment.html          # ③ 评论情感分析
│   ├── media.html            # ④ OCR / 图像识别 / 语音识别
│   ├── service.html          # AI 客服
│   ├── ai-service.html       # AI 服务入口
│   ├── css/                  # style / iconfont / ai / whh_*
│   ├── js/                   # script / whh_* / chat / kb / comment / media
│   ├── images/               # 漫画封面 + whh_comic / whh_quick / whh_site 上传图
│   ├── data/                 # 页面静态 JSON 数据
│   └── font/                 # 阿里 iconfont 字体
├── backend/                  # 后端：Node.js + Express（端口 8413）
│   ├── server.js             # 入口，端口与静态托管
│   ├── db.js                 # MySQL 连接池与建表
│   ├── routes/               # ai / auth / content / admin / sessions / kb
│   ├── services/             # llm / rag / upload / whh_auth
│   ├── scripts/              # init-db / seed-db / whh-seed
│   ├── utils/                # 统一响应、文本工具
│   ├── sql/                  # init.sql / seed.sql / whh_init.sql
│   ├── uploads/              # 上传文件（不提交）
│   ├── yuan_interface.md     # 接口清单
│   └── yuan_database.md      # 数据库说明
├── .gitignore
├── AGENTS.md                 # 开发规范
├── README.md                 # 运行说明
├── whh_prompt.md             # 提示词总记录（969 行）
└── 24002120413-王欢欢.sql     # 数据库导出
```

## 3. 编码约定

1. **前端不引入第三方框架、构建工具与 CDN 链接**，只使用原生 HTML、CSS、JavaScript。
2. 新增模块的 CSS 类名、ID、JavaScript 变量统一以 `whh_` 开头；历史页面已有的 `wang_` 前缀保持不变，不做无关重命名。
3. 后端所有接口以 `/api/` 为前缀。
4. 所有接口统一返回：

   ```json
   { "code": 0, "msg": "提示信息", "data": {} }
   ```

   `code` 为 0 表示成功，非 0 表示失败；业务失败仍返回 HTTP 200，由 `code` 区分。
5. 新增页面必须在 `frontend/index.html` 增加入口链接，任意页面之间的跳转不超过两次点击。
6. 前端所有请求与响应都要输出到浏览器控制台，后端要把提示词与模型返回打印到终端，便于实验取证。
7. 文件命名保留课程要求的序号与空格（如 `5. read.html`、`8. admin.html`），前端引用时使用 URL 编码。

## 4. 安全约定

- `backend/.env` 保存 `LLM_API_KEY` 与数据库密码，**禁止提交到 Git**，禁止写入前端代码、HTML、截图或本文档。
- 前端只能请求本项目后端接口，不得直接访问大模型服务。
- `node_modules/`、`backend/uploads/`、日志文件不提交。
- 提交前自查：`git status` 不包含 `.env`，源码中搜索不到 `sk-` 开头的密钥。

## 5. 运行与初始化

```bash
# 1. 配置环境变量
#    复制 backend/.env.example 为 backend/.env，填写 LLM_API_KEY 与 DB_PASSWORD

# 2. 安装依赖
cd backend
npm install

# 3. 初始化数据库与测试数据
npm run db:init
npm run db:seed

# 4. 启动
npm start
# 浏览器访问 http://localhost:8413
```

端口固定为 `8413`（按学号 24002120413 后三位推导，若教师另有要求再调整）。

## 6. 变更同步要求

- 新增或修改接口后，必须更新 `backend/yuan_interface.md`。
- 修改表结构或测试数据后，必须同步 `backend/yuan_database.md` 与 `backend/sql/*.sql`。
- 每次向 AI 发出开发指令后，向 `whh_prompt.md` 追加：时间 | 提示词全文 | 大模型名称。
- 功能、启动方式、配置项发生变化时，更新 `README.md`。
