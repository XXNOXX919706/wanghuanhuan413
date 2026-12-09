# 接口清单（yuan_interface.md）

服务地址：`http://localhost:8413`
统一前缀：`/api`
统一响应：

```json
{ "code": 0, "msg": "ok", "data": {} }
```

- `code = 0`：成功
- `code != 0`：失败，`msg` 为可读错误信息
- 业务失败仍返回 HTTP 200；路由不存在返回 404；服务端未捕获异常返回 500

## 错误码

| code | 含义 |
| --- | --- |
| 0 | 成功 |
| 4001 | 参数或文件类型不合法 |
| 4002 | 输入内容过长 |
| 4003 | 资源不存在 |
| 4004 | 知识库暂无可用文档 |
| 5000 | 服务器内部错误 |
| 5001 | 大模型调用失败 |
| 5003 | 文档解析或向量化失败 |
| 5004 | 结构化 JSON 解析失败 |
| 404 | 接口不存在 |

## 1. 健康检查

`GET /api/health`

响应示例：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "service": "ok",
    "db": "ok",
    "dbName": "comic_ai",
    "model": "deepseek-ai/DeepSeek-V4-Flash",
    "port": 8413
  }
}
```

说明：数据库连接失败时 `data.db` 返回错误信息，便于排查。

## 2. 会话管理

### 2.1 会话列表

`GET /api/sessions`

响应 `data` 示例：

```json
[
  {
    "id": 1,
    "title": "最近有什么好看的玄幻漫画？",
    "summary": null,
    "created_at": "2026-11-27T10:00:00.000Z",
    "updated_at": "2026-11-27T10:00:05.000Z"
  }
]
```

### 2.2 新建会话

`POST /api/sessions`

请求体：

```json
{ "title": "新会话" }
```

响应 `data`：

```json
{ "id": 2, "title": "新会话" }
```

### 2.3 重命名会话

`PATCH /api/sessions/:id`

请求体：

```json
{ "title": "开学季漫画推荐" }
```

响应 `data`：

```json
{ "id": 2, "title": "开学季漫画推荐" }
```

### 2.4 删除会话

`DELETE /api/sessions/:id`

级联删除该会话下的全部消息。响应 `data`：

```json
{ "id": 2 }
```

### 2.5 会话历史消息

`GET /api/sessions/:id/messages`

响应 `data` 示例：

```json
{
  "session": { "id": 1, "title": "开学季漫画推荐", "summary": null },
  "messages": [
    { "id": 1, "role": "user", "content": "推荐一部玄幻漫画", "token_est": 10 },
    { "id": 2, "role": "assistant", "content": "推荐《放学等我》……", "token_est": 25 }
  ]
}
```

## 3. 基础 AI 聊天

`POST /api/ai/chat`

请求体：

```json
{
  "sessionId": 1,
  "message": "推荐一部恋爱漫画"
}
```

- `sessionId` 可为空；为空时后端自动创建会话
- `message` 不能为空，长度不超过 8000 字

响应 `data`：

```json
{
  "sessionId": 1,
  "reply": "推荐《暗河长明》……",
  "summaryUpdated": false,
  "usedMessages": 4
}
```

处理流程：

1. 用户消息落库
2. 读取该会话全部消息，估算 Token
3. 超出 `CHAT_TOKEN_BUDGET` 时，把较早消息压缩为摘要写入 `session.summary`，只保留最近 `CHAT_KEEP_ROUNDS` 轮
4. 组装 `system` 提示词 + 摘要 + 最近消息，转发大模型
5. 模型回复落库，返回前端

## 4. RAG 知识库

### 4.1 上传文档

`POST /api/kb/upload`

`multipart/form-data`，字段名 `file`，支持 `.pdf`、`.txt`、`.md`，单文件不超过 10MB。

响应 `data`：

```json
{
  "docId": 1,
  "filename": "漫画设定集.txt",
  "chunkCount": 12,
  "status": "ready"
}
```

处理流程：保存文件 → 解析文本 → 按约 500 字切分 → 调用向量模型 → 写入 `kb_chunk`。

### 4.2 文档列表

`GET /api/kb/list`

响应 `data`：

```json
[
  {
    "id": 1,
    "filename": "漫画设定集.txt",
    "file_type": "txt",
    "file_size": 2048,
    "status": "ready",
    "chunk_count": 12,
    "error_msg": null,
    "created_at": "2026-11-27T10:00:00.000Z"
  }
]
```

`status`：`parsing` / `ready` / `failed`。

### 4.3 删除文档

`DELETE /api/kb/:id`

级联删除片段，同时删除本地文件。响应 `data`：

```json
{ "id": 1 }
```

### 4.4 知识库问答

`POST /api/ai/rag-chat`

请求体：

```json
{ "question": "《放学等我》的主要角色是谁？" }
```

响应 `data`：

```json
{
  "answer": "根据知识库资料，主要角色是…… [1]",
  "sources": [
    {
      "index": 1,
      "docId": 1,
      "filename": "漫画设定集.txt",
      "chunkIndex": 3,
      "score": 0.8231,
      "snippet": "陈景深是……"
    }
  ]
}
```

实现说明：优先向量检索（余弦相似度 Top-4）；向量化失败时自动降级为关键词匹配。

## 5. 多模态能力

### 5.1 OCR 文字识别

`POST /api/ai/ocr`

`multipart/form-data`，字段名 `file`，图片格式，不超过 10MB。

响应 `data`：

```json
{ "filename": "cover.jpg", "text": "没有你是漫长雨季\n作者：田雷" }
```

### 5.2 图像内容识别

`POST /api/ai/vision`

`multipart/form-data`，字段名 `file`，图片格式，不超过 10MB。

响应 `data`：

```json
{
  "filename": "cover.jpg",
  "result": {
    "title": "没有你是漫长雨季",
    "genre": "恋爱",
    "style": "清新水彩",
    "characters": ["长发少女"],
    "summary": "雨中的两人对视",
    "confidence": 0.86,
    "need_review": false
  }
}
```

后端对模型返回做 JSON 解析与字段校验，解析失败或置信度低于 0.5 时 `need_review = true`。

### 5.3 语音识别

`POST /api/ai/asr`

`multipart/form-data`，字段名 `file`，音频格式，不超过 20MB。

响应 `data`：

```json
{ "filename": "voice.mp3", "text": "帮我推荐一部恋爱漫画" }
```

## 6. 评论情感分析（Harness Engineering）

`POST /api/ai/comment-analysis`

请求体：

```json
{
  "comicTitle": "暗河长明",
  "comment": "画风很精致，但剧情太拖了，看到一半就想弃。"
}
```

- `comment` 必填，长度不超过 2000 字
- `comicTitle` 可选，用于补充上下文

响应 `data`：

```json
{
  "id": 1,
  "comicTitle": "暗河长明",
  "comment": "画风很精致，但剧情太拖了，看到一半就想弃。",
  "sentiment": "negative",
  "score": 35,
  "confidence": 0.86,
  "aspects": [
    { "name": "画风", "polarity": "positive", "reason": "画风很精致" },
    { "name": "剧情", "polarity": "negative", "reason": "剧情太拖" }
  ],
  "entities": {
    "comics": [],
    "characters": [],
    "tags": []
  },
  "keywords": ["画风精致", "剧情拖沓", "弃番"],
  "summary": "认可画风，但认为剧情拖沓，整体偏负面。",
  "need_review": false,
  "raw": "{...模型原始返回...}"
}
```

处理流程：

1. 先定义返回 JSON 结构（情感、得分、置信度、评价维度、实体、关键词、总结、复核标记）
2. 要求模型只返回 JSON，并附一条 few-shot 示例
3. 后端用 `parseJsonLoose` 解析，兼容代码块与前后说明文字
4. 解析失败时追加一轮「只返回合法 JSON」重试
5. 对枚举、数值范围、数组长度做校验与兜底，置信度低于 0.6 时 `need_review = true`
6. 结果写入 `comment_analysis` 表并返回前端

## 7. 调用示例

```bash
# 健康检查
curl http://localhost:8413/api/health

# 新建会话
curl -X POST http://localhost:8413/api/sessions \
  -H "Content-Type: application/json" \
  -d '{"title":"测试会话"}'

# 聊天
curl -X POST http://localhost:8413/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"sessionId":1,"message":"推荐一部玄幻漫画"}'

# 上传知识库文件
curl -X POST http://localhost:8413/api/kb/upload \
  -F "file=@./漫画设定集.txt"
```

## AI 客服页面（frontend/service.html）调用说明

修改时间：2026-12-04

页面复用以下既有接口，未新增后端路由：

| 接口 | 方法 | 请求参数 | 响应 data 示例 |
| --- | --- | --- | --- |
| /api/sessions | GET | 无 | [{"id":9003,"title":"推荐三部热血漫画","summary":"","updated_at":"2026-12-04 13:40:00"}] |
| /api/sessions/:id/messages | GET | 路径参数 id | {"session":{"id":9003,"summary":""},"messages":[{"role":"user","content":"推荐三部热血漫画"}]} |
| /api/ai/chat | POST | {"sessionId":9003,"message":"会员有什么权益"} | {"sessionId":9003,"reply":"腾讯动漫 VIP 的核心权益…","summaryUpdated":false,"usedMessages":4} |
| /api/ai/vision | POST | multipart ile（图片，≤10MB） | {"filename":"1.lp翅膀.jpg","result":{"title":"","genre":"恋爱","style":"日系动漫风格","characters":["两位天使角色"],"summary":"蓝天背景下相拥","confidence":0.85,"need_review":false}} |
| /api/ai/asr | POST | multipart ile（音频，≤20MB） | {"filename":"voice.webm","text":"hello,你好。"} |

统一响应格式：{"code":0,"msg":"ok","data":{...}}；业务失败 HTTP 仍为 200，code 非 0。

---

# 三级项目新增接口（2026-12-04）

以下接口用于支撑前台页面数据驱动、登录注册、后台管理与仪表盘。
鉴权方式：登录成功后返回 `token`，前端保存在 `localStorage`，请求头携带 `Authorization: Bearer <token>`。
未登录访问管理接口返回 HTTP 401；非管理员返回 HTTP 403。

## 8. 登录与注册

### 8.1 注册

`POST /api/auth/register`

请求体示例：

```json
{ "username": "whh_demo", "password": "123456", "nickname": "演示用户", "email": "demo@example.com" }
```

- `username`：4-20 位字母、数字或下划线，唯一
- `password`：6-20 位，后端使用 scrypt 加盐哈希存储
- `email`：可选，需符合邮箱格式

响应 `data` 示例：

```json
{
  "token": "eyJ1aWQiOjksInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzk2OTY5OTk4NTE2fQ.xxxx",
  "user": { "id": 9, "username": "whh_demo", "nickname": "演示用户", "email": "demo@example.com", "avatar": "./1.lp翅膀.jpg", "role": "user", "createdAt": "2026-12-04T06:30:00.000Z" }
}
```

### 8.2 登录

`POST /api/auth/login`

请求体：

```json
{ "username": "admin", "password": "admin123" }
```

响应 `data`：与注册一致（token + user）。用户名或密码错误时 `code = 4004`。

### 8.3 当前登录用户

`GET /api/auth/me`

请求头：`Authorization: Bearer <token>`

响应 `data`：

```json
{ "id": 1, "username": "admin", "nickname": "管理员", "email": "", "avatar": "./1.lp翅膀.jpg", "role": "admin", "createdAt": "2026-12-04T06:19:36.000Z" }
```

## 9. 前台内容接口

### 9.1 分类列表

`GET /api/categories`

响应 `data` 示例：

```json
[
  { "id": 1, "name": "恋爱", "icon": "💖", "sort": 1, "total": 2 },
  { "id": 2, "name": "热血", "icon": "🔥", "sort": 2, "total": 2 }
]
```

### 9.2 漫画列表（分页 / 筛选 / 排序）

`GET /api/comics?page=1&size=6&categoryId=2&sort=hot&recommend=1`

| 参数 | 说明 |
| --- | --- |
| page | 页码，默认 1 |
| size | 每页数量，默认 8，最大 50 |
| kw | 关键词（标题 / 作者 / 标签模糊匹配） |
| categoryId | 分类 id，可选 |
| sort | hot（阅读量）/ new（最新）/ like（点赞） |
| recommend | 传 1 只返回首页推荐 |

响应 `data` 示例：

```json
{
  "total": 12,
  "page": 1,
  "size": 6,
  "list": [
    {
      "id": 1,
      "title": "没有你是漫长雨季",
      "author": "田雷",
      "cover": "./9.lp红床双人.jpg",
      "categoryId": 1,
      "categoryName": "恋爱",
      "tags": "KK独家 / 恋爱 / 职场",
      "description": "关于我在无锡遇到了我的爱人……",
      "status": "completed",
      "views": 52000000,
      "likes": 9190000,
      "isRecommend": 1,
      "createdAt": "2026-12-04T06:19:36.000Z"
    }
  ]
}
```

### 9.3 漫画详情

`GET /api/comics/:id`

详情页通过 `location.search` 取 id 后调用，接口会顺带把阅读量 +1。`chapters` 从 `whh_chapter` 按 `chapter_no` 升序读取。

响应 `data` 示例：

```json
{
  "comic": { "id": 1, "title": "没有你是漫长雨季", "views": 52000001, "likes": 9190000, "categoryName": "恋爱" },
  "chapters": [
    { "chapterNo": 1, "title": "第1话 开端", "cover": "./images/9.lp红床双人.jpg" },
    { "chapterNo": 2, "title": "第2话 相遇", "cover": "./images/9.lp红床双人.jpg" }
  ],
  "comments": [
    { "id": 1, "comicId": 1, "username": "王欢欢", "avatar": "./4.lp生日.jpg", "content": "雨季那段分镜太美了。", "rating": 10, "createdAt": "2026-12-04T06:19:36.000Z" }
  ],
  "related": [ { "id": 3, "title": "囚于永夜", "cover": "./11.囚于永夜.jpg" } ]
}
```

### 9.4 搜索

`GET /api/search?kw=恋爱&page=1&size=8`

`kw` 必填。响应 `data`：`{ "keyword": "恋爱", "total": 2, "page": 1, "size": 8, "list": [...] }`。

### 9.5 发表评论（需登录）

`POST /api/comics/:id/comments`

请求头：`Authorization: Bearer <token>`

```json
{ "content": "画风很棒，期待更新。", "rating": 9 }
```

响应 `data`：

```json
{ "id": 13, "comicId": 1, "username": "王欢欢", "content": "画风很棒，期待更新。", "rating": 9 }
```

## 10. 后台管理接口（需管理员 token）

### 10.1 仪表盘统计

`GET /api/admin/stats`

响应 `data` 示例：

```json
{
  "totalComics": 12,
  "totalViews": 385000001,
  "totalUsers": 8,
  "totalComments": 12,
  "categoryStats": [ { "name": "恋爱", "value": 2 }, { "name": "热血", "value": 2 } ],
  "weekComments": [ { "day": "2026-11-28", "value": 0 }, { "day": "2026-12-04", "value": 4 } ],
  "topComics": [ { "id": 1, "title": "没有你是漫长雨季", "views": 52000001, "likes": 9190000 } ]
}
```

### 10.2 漫画管理

| 接口 | 方法 | 请求参数 | 说明 |
| --- | --- | --- | --- |
| /api/admin/comics | GET | page、size、kw、categoryId | 分页 + 搜索列表，返回 total / page / size / list |
| /api/admin/comics | POST | JSON：title、author、cover、categoryId、tags、description、status、views、likes、isRecommend | 新增，返回 `{ "id": 13 }` |
| /api/admin/comics/:id | PUT | 同上（字段可选） | 修改，返回 `{ "id": 1 }` |
| /api/admin/comics/:id | DELETE | 路径参数 id | 删除，评论级联删除 |

新增请求示例：

```json
{
  "title": "测试漫画",
  "author": "王欢欢",
  "cover": "./1.lp翅膀.jpg",
  "categoryId": 1,
  "tags": "测试 / 校园",
  "description": "接口测试数据",
  "status": "ongoing",
  "views": 100,
  "likes": 10,
  "isRecommend": false
}
```

### 10.3 用户管理

| 接口 | 方法 | 请求参数 | 说明 |
| --- | --- | --- | --- |
| /api/admin/users | GET | page、size、kw | 分页 + 用户名/昵称搜索 |
| /api/admin/users/:id | PUT | JSON：nickname、avatar、role、status | 修改昵称、头像、角色、启用状态 |
| /api/admin/users/:id | DELETE | 路径参数 id | 删除用户（不能删除当前登录账号） |

### 10.4 评论管理

| 接口 | 方法 | 请求参数 | 说明 |
| --- | --- | --- | --- |
| /api/admin/comments | GET | page、size、kw | 分页 + 评论内容/用户/漫画搜索 |
| /api/admin/comments/:id | DELETE | 路径参数 id | 删除评论 |

### 10.5 鉴权失败示例

未携带 token 或 token 过期：

```json
{ "code": 401, "msg": "未登录或登录已过期", "data": null }
```

普通用户访问管理接口：

```json
{ "code": 403, "msg": "需要管理员权限", "data": null }
```

## 11. 首页圆形入口接口（2026-12-04）

首页轮播图下方 6 个圆形入口的图片、名称、跳转链接全部来自 `whh_quick_entry` 表。

### 11.1 前台获取入口

`GET /api/quick-entries`

仅返回 `status = 1` 的记录，按 `sort` 升序。

响应 `data`：

```json
[
  { "id": 1, "label": "分类", "image": "./1.lp翅膀.jpg", "link": "./2.category.html", "sort": 1 },
  { "id": 2, "label": "排行", "image": "./3.放学等我.jpg", "link": "./3.rank.html", "sort": 2 }
]
```

### 11.2 后台获取全部入口

`GET /api/admin/quick-entries`

请求头：`Authorization: Bearer <token>`（管理员）

响应 `data` 在上述字段基础上增加 `status`（1 启用 / 0 停用）。

### 11.3 修改入口

`PUT /api/admin/quick-entries/:id`

请求体：

```json
{ "label": "分类", "image": "./images/whh_quick/quick_xxx.jpg", "link": "./2.category.html", "status": 1 }
```

响应 `data`：

```json
{ "id": 1 }
```

修改后前台刷新首页即可看到新图片和文字。

### 11.4 上传入口图片

`POST /api/admin/quick-entries/upload`

`multipart/form-data`，字段名 `file`，仅图片格式，单文件不超过 5MB，保存到 `frontend/images/whh_quick/`。

响应 `data`：

```json
{ "url": "./images/whh_quick/quick_1796369441389_5c2569.jpg" }
```

修改时间：2026-12-04

## 12. 站点固定图片接口（2026-12-09）

首页轮播图、我的页头像/会员卡/福利卡券、阅读页大图与章节图统一存入 `whh_site_image`，前台按 `data-whh-img` / `data-whh-bg` 标记替换，后台可修改路径或上传新图。漫画封面与首页榜单精选仍由「漫画管理」维护。

### 12.1 前台获取图片映射

`GET /api/site-images`

响应 `data`：

```json
{
  "list": [
    { "img_key": "banner_1", "label": "首页轮播图 1", "image": "./1.lp翅膀.jpg" }
  ],
  "map": {
    "banner_1": "./1.lp翅膀.jpg",
    "mine_avatar": "./1.lp翅膀.jpg",
    "read_banner": "./9.lp红床双人.jpg"
  }
}
```

### 12.2 后台获取全部图片位置

`GET /api/admin/site-images`

请求头：`Authorization: Bearer <token>`（管理员）

响应 `data`：

```json
[
  { "imgKey": "banner_1", "label": "首页轮播图 1", "image": "./1.lp翅膀.jpg", "sort": 1, "updatedAt": "2026-12-09T05:00:00.000Z" }
]
```

### 12.3 修改图片

`PUT /api/admin/site-images/:key`

请求体：

```json
{ "label": "首页轮播图 1", "image": "./images/whh_site/site_xxx.jpg" }
```

响应 `data`：

```json
{ "imgKey": "banner_1" }
```

### 12.4 上传图片

`POST /api/admin/site-images/upload`

`multipart/form-data`，字段名 `file`，仅图片格式，单文件不超过 5MB，保存到 `frontend/images/whh_site/`。

响应 `data`：

```json
{ "url": "./images/whh_site/site_1796369441389_5c2569.jpg" }
```

修改时间：2026-12-09

