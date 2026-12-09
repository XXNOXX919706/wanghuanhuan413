# 数据库说明（yuan_database.md）

- 数据库：MySQL 8.0
- 库名：`comic_ai`
- 字符集：`utf8mb4` / `utf8mb4_unicode_ci`
- 建表脚本：[sql/init.sql](./sql/init.sql)
- 测试数据：[sql/seed.sql](./sql/seed.sql)

## 1. 表关系

```
session 1 ── n message
kb_document 1 ── n kb_chunk
media_record 独立表（OCR / 图像识别 / 语音识别结果）
comment_analysis 独立表（评论情感分析结果）
```

## 2. 表结构

### 2.1 session（会话表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT UNSIGNED PK AI | 会话 ID |
| title | VARCHAR(120) | 会话标题 |
| summary | MEDIUMTEXT | 早期对话压缩摘要 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 2.2 message（消息表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK AI | 消息 ID |
| session_id | INT UNSIGNED | 所属会话，级联删除 |
| role | ENUM('system','user','assistant') | 消息角色 |
| content | MEDIUMTEXT | 消息内容 |
| token_est | INT | 估算 Token |
| created_at | DATETIME | 创建时间 |

索引：`idx_message_session (session_id, id)`。

### 2.3 kb_document（知识库文档表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT UNSIGNED PK AI | 文档 ID |
| filename | VARCHAR(255) | 原始文件名 |
| stored_name | VARCHAR(255) | 服务器存储文件名 |
| file_type | VARCHAR(20) | pdf / txt / md |
| file_size | INT UNSIGNED | 文件大小（字节） |
| status | ENUM('parsing','ready','failed') | 解析状态 |
| chunk_count | INT UNSIGNED | 片段数量 |
| error_msg | VARCHAR(500) | 失败原因 |
| created_at | DATETIME | 上传时间 |

### 2.4 kb_chunk（知识库片段表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK AI | 片段 ID |
| doc_id | INT UNSIGNED | 所属文档，级联删除 |
| chunk_index | INT | 片段序号（从 0 开始） |
| content | MEDIUMTEXT | 片段文本 |
| embedding | LONGTEXT | JSON 数组形式的向量 |
| created_at | DATETIME | 创建时间 |

索引：`idx_chunk_doc (doc_id)`。

### 2.5 media_record（多模态识别记录表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK AI | 记录 ID |
| kind | ENUM('ocr','vision','asr') | 识别类型 |
| filename | VARCHAR(255) | 文件名 |
| result | MEDIUMTEXT | 识别结果 |
| created_at | DATETIME | 创建时间 |

### 2.6 comment_analysis（评论情感分析表）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK AI | 记录 ID |
| comic_title | VARCHAR(120) | 漫画名称，可为空 |
| comment_text | TEXT | 原始评论 |
| sentiment | VARCHAR(20) | positive / neutral / negative |
| score | TINYINT UNSIGNED | 情感得分 0~100 |
| confidence | DECIMAL(4,3) | 置信度 0~1 |
| aspects | LONGTEXT | JSON 数组：评价维度 |
| entities | LONGTEXT | JSON 对象：漫画 / 角色 / 标签 |
| keywords | LONGTEXT | JSON 数组：关键词 |
| summary | VARCHAR(500) | 一句话总结 |
| need_review | TINYINT(1) | 是否需要人工复核 |
| raw_result | LONGTEXT | 模型原始返回 |
| created_at | DATETIME | 创建时间 |

## 3. 建表 SQL

完整 SQL 见 [sql/init.sql](./sql/init.sql)，核心语句：

```sql
CREATE DATABASE IF NOT EXISTS comic_ai
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE comic_ai;

CREATE TABLE IF NOT EXISTS session (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL DEFAULT '新会话',
  summary MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS message (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  role ENUM('system','user','assistant') NOT NULL,
  content MEDIUMTEXT NOT NULL,
  token_est INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_message_session (session_id, id),
  CONSTRAINT fk_message_session FOREIGN KEY (session_id) REFERENCES session(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS kb_document (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(20) NOT NULL,
  file_size INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('parsing','ready','failed') NOT NULL DEFAULT 'parsing',
  chunk_count INT UNSIGNED NOT NULL DEFAULT 0,
  error_msg VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS kb_chunk (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doc_id INT UNSIGNED NOT NULL,
  chunk_index INT NOT NULL,
  content MEDIUMTEXT NOT NULL,
  embedding LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chunk_doc (doc_id),
  CONSTRAINT fk_chunk_doc FOREIGN KEY (doc_id) REFERENCES kb_document(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS media_record (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind ENUM('ocr','vision','asr') NOT NULL,
  filename VARCHAR(255) NOT NULL,
  result MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS comment_analysis (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  comic_title VARCHAR(120) NULL,
  comment_text TEXT NOT NULL,
  sentiment VARCHAR(20) NOT NULL DEFAULT 'neutral',
  score TINYINT UNSIGNED NOT NULL DEFAULT 50,
  confidence DECIMAL(4,3) NOT NULL DEFAULT 0,
  aspects LONGTEXT NULL,
  entities LONGTEXT NULL,
  keywords LONGTEXT NULL,
  summary VARCHAR(500) NULL,
  need_review TINYINT(1) NOT NULL DEFAULT 0,
  raw_result LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 4. 测试数据（不少于 8 条）

`sql/seed.sql` 使用 9000+ 固定 ID，可重复执行。包含：

- 2 条会话（`session` 9001、9002）
- 8 条消息（`message` 9101~9108）
- 2 条知识库示例文档（`kb_document` 9201、9202，状态 failed，仅作占位）
- 3 条多模态识别记录（`media_record` 9301~9303）

合计 15 条测试数据。

## 5. 初始化与复原步骤

```bash
cd backend
# 1. 在 .env 中配置 DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME
# 2. 建库建表
npm run db:init
# 3. 写入测试数据
npm run db:seed
# 4. 启动服务
npm start
```

仅凭本文件与 `sql/init.sql`、`sql/seed.sql` 即可完整重建数据库并复现接口所需的数据结构。

---

# 三级项目新增业务表（2026-12-04）

新增 4 张业务表，均以 `whh_` 开头；完整可执行脚本见 `backend/sql/whh_init.sql`。
初始化命令：`node scripts/whh-seed.js`（幂等，已有数据时跳过）。

## 6. 建表 SQL（按执行顺序）

```sql
USE comic_ai;

CREATE TABLE IF NOT EXISTS whh_user (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  password VARCHAR(255) NOT NULL COMMENT 'scrypt$盐$哈希',
  nickname VARCHAR(50) NOT NULL,
  email VARCHAR(100) NULL,
  avatar VARCHAR(255) NOT NULL DEFAULT './1.lp翅膀.jpg',
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 正常 0 禁用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_whh_user_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS whh_category (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(30) NOT NULL,
  icon VARCHAR(10) NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_whh_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS whh_comic (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  author VARCHAR(50) NOT NULL,
  cover VARCHAR(255) NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  tags VARCHAR(100) NOT NULL DEFAULT '',
  description TEXT NULL,
  status ENUM('ongoing','completed') NOT NULL DEFAULT 'ongoing',
  views INT UNSIGNED NOT NULL DEFAULT 0,
  likes INT UNSIGNED NOT NULL DEFAULT 0,
  is_recommend TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_whh_comic_category (category_id),
  CONSTRAINT fk_whh_comic_category FOREIGN KEY (category_id) REFERENCES whh_category(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS whh_comment (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  comic_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  username VARCHAR(50) NOT NULL,
  content VARCHAR(500) NOT NULL,
  rating TINYINT UNSIGNED NOT NULL DEFAULT 10,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_whh_comment_comic (comic_id),
  CONSTRAINT fk_whh_comment_comic FOREIGN KEY (comic_id) REFERENCES whh_comic(id) ON DELETE CASCADE,
  CONSTRAINT fk_whh_comment_user FOREIGN KEY (user_id) REFERENCES whh_user(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 7. 测试数据

- `whh_category`：8 条（恋爱、热血、玄幻、都市、校园、悬疑、古风、耽美）
- `whh_user`：8 条，密码均使用 scrypt 加盐哈希存储
  - admin / admin123（管理员）
  - wanghuanhuan / whh123456（普通用户）
  - 其余 6 个测试账号密码均为 123456
- `whh_comic`：12 条，覆盖 8 个分类，含连载 / 完结、推荐 / 非推荐
- `whh_comment`：12 条，分布在最近 7 天，用于仪表盘「近 7 天新增评论」图表

完整 INSERT 语句（可与上方建表 SQL 一起执行）：

```sql
INSERT INTO whh_category (id, name, icon, sort) VALUES
  (1, '恋爱', '💖', 1), (2, '热血', '🔥', 2), (3, '玄幻', '⚔️', 3), (4, '都市', '🏙️', 4),
  (5, '校园', '🎒', 5), (6, '悬疑', '🔮', 6), (7, '古风', '🎋', 7), (8, '耽美', '🌈', 8)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO whh_user (id, username, password, nickname, email, avatar, role, status) VALUES
  (1, 'admin', 'scrypt$20496049a82b7843d9852885ca0c1d34$322fe4b2df18904ec10444338ac707c6d0a08cb88c1603d99382eb4037e040f9779b59d1c7f0a3d3345ef448cb5e5db9db60e3326961655a20bdb1a56c407ae7', '管理员', NULL, './1.lp翅膀.jpg', 'admin', 1),
  (2, 'wanghuanhuan', 'scrypt$9750ee5652615daebdccadb3223201c1$d9040e2d14b6ac7f1775f9346562817f5ddbb495df446477c22db2a6bb2e5eddd5fd3e213b71b7e2dc03828cd01be2ccdf7a7bfebe55ef278422d8426d5b3a57', '王欢欢', 'wanghuanhuan@example.com', './4.lp生日.jpg', 'user', 1),
  (3, 'comic_fan', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '追更小能手', 'comic_fan@example.com', './2.欲言难止.jpg', 'user', 1),
  (4, 'rain_day', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '雨天不打伞', 'rain_day@example.com', './5.暗河长明.jpg', 'user', 1),
  (5, 'moon_light', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '月光收藏家', 'moon_light@example.com', './10.一屋暗灯.jpg', 'user', 1),
  (6, 'sugar_lang', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '糖郎别跑', 'sugar_lang@example.com', './8.lp扛肩抱.jpg', 'user', 1),
  (7, 'night_reader', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '熬夜看漫画', 'night_reader@example.com', './11.囚于永夜.jpg', 'user', 1),
  (8, 'wind_bell', 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', '风铃与海', 'wind_bell@example.com', './6.雷子蓝单.jpg', 'user', 1)
ON DUPLICATE KEY UPDATE username = VALUES(username);

INSERT INTO whh_comic (id, title, author, cover, category_id, tags, description, status, views, likes, is_recommend) VALUES
  (1, '没有你是漫长雨季', '田雷', './9.lp红床双人.jpg', 1, 'KK独家 / 恋爱 / 职场', '关于我在无锡遇到了我的爱人，一场跨越四季的漫长雨季。', 'completed', 52000000, 9190000, 1),
  (2, '溺爱', '郑朋', './12.lp雪地.jpg', 3, '玄幻 / 异人 / 治愈', '雪地尽头的那盏灯，照亮的不是归途。', 'ongoing', 48000000, 8600000, 1),
  (3, '囚于永夜', '甜玉米', './11.囚于永夜.jpg', 1, '恋爱 / 日常 / 救赎', '永远太飘渺了，在一起一辈子吧。', 'ongoing', 42000000, 7800000, 1),
  (4, '一屋暗灯', '米总', './10.一屋暗灯.jpg', 4, '科幻 / 末日 / 群像', '他承诺给你的，我来做。', 'completed', 39000000, 6900000, 1),
  (5, '欲言难止', '林一', './2.欲言难止.jpg', 2, '热血 / 神话 / 成长', '17 朵洋桔梗，送给最爱的 17 号。', 'ongoing', 36000000, 6400000, 1),
  (6, '放学等我', '陈景深', './3.放学等我.jpg', 5, '校园 / 青春 / 暗恋', '放学后的校门口，总有人愿意多等五分钟。', 'ongoing', 33000000, 6100000, 1),
  (7, '暗河长明', '阿川', './5.暗河长明.jpg', 4, '都市 / 悬疑 / 群像', '暗河之下，长明不熄。', 'completed', 30000000, 5600000, 0),
  (8, '恶霸罩着你', '小北', './7.lp拦腰抱.jpg', 2, '热血 / 战斗 / 校园', '被恶霸罩着是一种什么体验？', 'ongoing', 27000000, 5100000, 0),
  (9, '糖郎别跑', '糖糖', './8.lp扛肩抱.jpg', 4, '都市 / 妖怪 / 轻喜剧', '妖怪也会心动，这次换我追你。', 'ongoing', 24000000, 4700000, 0),
  (10, '蛇佬', '蓝单', './6.雷子蓝单.jpg', 6, '灵幻 / 少年 / 悬疑', '蛇佬出没的夜晚，城市的另一面正在苏醒。', 'ongoing', 21000000, 4200000, 0),
  (11, '逆爱', '翅膀', './1.lp翅膀.jpg', 8, '耽美 / 救赎 / 都市', '逆着人潮去爱一个人，需要多大勇气。', 'completed', 18000000, 3800000, 0),
  (12, '栩愿一只渝', '徐徐', './4.lp生日.jpg', 7, '古风 / 奇幻 / 冒险', '栩愿一只渝，山海皆可平。', 'ongoing', 15000000, 3300000, 0)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO whh_comment (id, comic_id, user_id, username, content, rating, created_at) VALUES
  (1, 1, 2, '王欢欢', '雨季那段分镜太美了，看完立刻二刷。', 10, DATE_SUB(NOW(), INTERVAL 0 DAY)),
  (2, 1, 4, '雨天不打伞', '职场线写得很真实，感情线也不拖沓。', 9, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (3, 2, 5, '月光收藏家', '雪地场景配色绝了，每一帧都能当壁纸。', 10, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (4, 3, 7, '熬夜看漫画', '永夜的设定很带感，希望更新快一点。', 9, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (5, 4, 3, '追更小能手', '末日群像写得很稳，配角也都有血有肉。', 10, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (6, 5, 6, '糖郎别跑', '打斗分镜流畅，17 号那段看哭了。', 10, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (7, 6, 8, '风铃与海', '校园暗恋的细节太戳我了，青春感拉满。', 9, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (8, 7, 2, '王欢欢', '悬疑线收得很漂亮，结尾有被惊到。', 9, DATE_SUB(NOW(), INTERVAL 4 DAY)),
  (9, 8, 3, '追更小能手', '热血又好笑，下饭漫画首选。', 8, DATE_SUB(NOW(), INTERVAL 4 DAY)),
  (10, 9, 4, '雨天不打伞', '轻喜剧节奏很舒服，妖怪设定可爱。', 8, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (11, 10, 7, '熬夜看漫画', '氛围感很强，晚上看有点上头。', 9, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (12, 11, 5, '月光收藏家', '逆着人潮去爱的勇气，值得满分。', 10, DATE_SUB(NOW(), INTERVAL 6 DAY))
ON DUPLICATE KEY UPDATE content = VALUES(content);
```

## 8. 数据关系

- `whh_comic.category_id` → `whh_category.id`（多对一）
- `whh_comment.comic_id` → `whh_comic.id`（多对一，删除漫画级联删除评论）
- `whh_comment.user_id` → `whh_user.id`（多对一，删除用户时置空，保留评论）

修改时间：2026-12-04

## 9. 首页快捷入口表（2026-12-04）

`whh_quick_entry` 保存首页轮播图下方 6 个圆形入口，图片与文字均可由 PC 后台修改。

```sql
CREATE TABLE IF NOT EXISTS whh_quick_entry (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  label VARCHAR(20) NOT NULL,
  image VARCHAR(255) NOT NULL,
  link VARCHAR(255) NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 启用 0 停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO whh_quick_entry (id, label, image, link, sort, status) VALUES
  (1, '分类', './1.lp翅膀.jpg', './2.category.html', 1, 1),
  (2, '排行', './3.放学等我.jpg', './3.rank.html', 2, 1),
  (3, '完结', './5.暗河长明.jpg', './2.category.html', 3, 1),
  (4, '新番', './2.欲言难止.jpg', './2.category.html', 4, 1),
  (5, '我的', './10.一屋暗灯.jpg', './4.mine.html', 5, 1),
  (6, '福利', './4.lp生日.jpg', './4.mine.html', 6, 1)
ON DUPLICATE KEY UPDATE label = VALUES(label), image = VALUES(image), link = VALUES(link);
```

- 前台只读取 `status = 1` 的记录
- 后台上传的新图片保存到 `frontend/images/whh_quick/`，数据库只存相对路径
- 停用某个入口后，前台首页不再显示该圆图

修改时间：2026-12-04

## 10. 站点固定图片表（2026-12-09）

`whh_site_image` 保存首页轮播图、我的页、阅读页的固定图片位置，后台「图片管理」可修改路径并上传新图。

```sql
CREATE TABLE IF NOT EXISTS whh_site_image (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  img_key VARCHAR(50) NOT NULL COMMENT '页面图片位置标识',
  label VARCHAR(50) NOT NULL COMMENT '后台显示名称',
  image VARCHAR(255) NOT NULL COMMENT '图片路径',
  sort INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_whh_site_image_key (img_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO whh_site_image (img_key, label, image, sort) VALUES
  ('banner_1', '首页轮播图 1', './1.lp翅膀.jpg', 1),
  ('banner_2', '首页轮播图 2', './2.欲言难止.jpg', 2),
  ('banner_3', '首页轮播图 3', './5.暗河长明.jpg', 3),
  ('mine_avatar', '我的页头像', './1.lp翅膀.jpg', 21),
  ('mine_vip', '我的页会员卡图', './3.放学等我.jpg', 22),
  ('mine_gift_1', '福利中心图 1', './5.暗河长明.jpg', 23),
  ('mine_gift_2', '福利中心图 2', './2.欲言难止.jpg', 24),
  ('mine_coupon_1', '我的卡券图 1', './10.一屋暗灯.jpg', 25),
  ('mine_coupon_2', '我的卡券图 2', './11.囚于永夜.jpg', 26),
  ('read_banner', '阅读页顶部大图', './9.lp红床双人.jpg', 31),
  ('read_chapter_1', '阅读页章节图 1', './7.lp拦腰抱.jpg', 32),
  ('read_chapter_2', '阅读页章节图 2', './8.lp扛肩抱.jpg', 33)
ON DUPLICATE KEY UPDATE label = VALUES(label), image = VALUES(image), sort = VALUES(sort);
```

- 前台 `js/whh_api.js` 的 `whhApplySiteImages()` 读取 `GET /api/site-images`，按 `data-whh-img` / `data-whh-bg` 替换页面图片
- 后台上传的新图片保存到 `frontend/images/whh_site/`
- 漫画封面由 `whh_comic.cover` 管理，不在本表重复存储

## 11. 章节表（2026-12-09）

`whh_chapter` 保存每部漫画的章节，`GET /api/comics/:id` 按 `chapter_no` 升序返回 `data.chapters`。

```sql
CREATE TABLE IF NOT EXISTS whh_chapter (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  comic_id INT UNSIGNED NOT NULL,
  chapter_no INT NOT NULL,
  title VARCHAR(80) NOT NULL,
  cover VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_whh_chapter (comic_id, chapter_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO whh_chapter (comic_id, chapter_no, title, cover)
SELECT id, 1, '第1话 开端', cover FROM whh_comic
ON DUPLICATE KEY UPDATE title = VALUES(title), cover = VALUES(cover);

INSERT INTO whh_chapter (comic_id, chapter_no, title, cover)
SELECT id, 2, '第2话 相遇', cover FROM whh_comic
ON DUPLICATE KEY UPDATE title = VALUES(title), cover = VALUES(cover);
```

- 测试数据：12 部漫画 × 2 章 = 24 条，封面沿用 `whh_comic.cover`
- `scripts/whh-seed.js` 检测到表内已有数据时整段跳过，可重复执行

修改时间：2026-12-09

