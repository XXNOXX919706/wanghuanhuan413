-- ============================================================
-- 姓名：王欢欢 | 学号：24002120413 |
-- 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
--
-- 三级项目业务表：用户 / 分类 / 漫画 / 评论
-- 仅凭本文件即可在空库中重建业务表并写入测试数据
-- 执行：mysql -u root -p comic_ai < sql/whh_init.sql
-- ============================================================

USE comic_ai;

-- 用户表：密码使用 scrypt 加盐哈希（格式 scrypt$盐$哈希）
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

-- 分类表
CREATE TABLE IF NOT EXISTS whh_category (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(30) NOT NULL,
  icon VARCHAR(10) NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_whh_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 漫画表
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

-- 评论表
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

-- ============================================================
-- 测试数据（固定 ID，便于重建）
-- ============================================================

INSERT INTO whh_category (id, name, icon, sort) VALUES
  (1, '恋爱', '💖', 1),
  (2, '热血', '🔥', 2),
  (3, '玄幻', '⚔️', 3),
  (4, '都市', '🏙️', 4),
  (5, '校园', '🎒', 5),
  (6, '悬疑', '🔮', 6),
  (7, '古风', '🎋', 7),
  (8, '耽美', '🌈', 8)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 密码明文：admin=admin123，wanghuanhuan=whh123456，其余=123456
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
  (1, '没有你是漫长雨季', '田雷', './9.lp红床双人.jpg', 1, 'KK独家 / 恋爱 / 职场', '关于我在无锡遇到了我的爱人，一场跨越四季的漫长雨季，从相遇到相守，记录两个人最真实的日常。', 'completed', 52000000, 9190000, 1),
  (2, '溺爱', '郑朋', './12.lp雪地.jpg', 3, '玄幻 / 异人 / 治愈', '雪地尽头的那盏灯，照亮的不是归途，而是被溺爱包裹的异人世界。', 'ongoing', 48000000, 8600000, 1),
  (3, '囚于永夜', '甜玉米', './11.囚于永夜.jpg', 1, '恋爱 / 日常 / 救赎', '永远太飘渺了，在一起一辈子吧。被困在永夜里的两个人，互相成为彼此的光。', 'ongoing', 42000000, 7800000, 1),
  (4, '一屋暗灯', '米总', './10.一屋暗灯.jpg', 4, '科幻 / 末日 / 群像', '他承诺给你的，我来做。一屋暗灯之下，是末日里最后的人间烟火。', 'completed', 39000000, 6900000, 1),
  (5, '欲言难止', '林一', './2.欲言难止.jpg', 2, '热血 / 神话 / 成长', '17 朵洋桔梗，送给最爱的 17 号。那些没能说出口的话，都藏在每一次并肩作战里。', 'ongoing', 36000000, 6400000, 1),
  (6, '放学等我', '陈景深', './3.放学等我.jpg', 5, '校园 / 青春 / 暗恋', '陈景深，喜欢山还是喜欢海？放学后的校门口，总有人愿意多等五分钟。', 'ongoing', 33000000, 6100000, 1),
  (7, '暗河长明', '阿川', './5.暗河长明.jpg', 4, '都市 / 悬疑 / 群像', '“以后可以一起去吃牛肉拉面吗？”暗河之下，长明不熄。', 'completed', 30000000, 5600000, 0),
  (8, '恶霸罩着你', '小北', './7.lp拦腰抱.jpg', 2, '热血 / 战斗 / 校园', '被恶霸罩着是一种什么体验？从被保护到并肩作战，热血青春不退场。', 'ongoing', 27000000, 5100000, 0),
  (9, '糖郎别跑', '糖糖', './8.lp扛肩抱.jpg', 4, '都市 / 妖怪 / 轻喜剧', '妖怪也会心动，糖郎别跑，这次换我追你。', 'ongoing', 24000000, 4700000, 0),
  (10, '蛇佬', '蓝单', './6.雷子蓝单.jpg', 6, '灵幻 / 少年 / 悬疑', '蛇佬出没的夜晚，城市的另一面正在苏醒。', 'ongoing', 21000000, 4200000, 0),
  (11, '逆爱', '翅膀', './1.lp翅膀.jpg', 8, '耽美 / 救赎 / 都市', '谁都可以生我的气，就你不行。逆着人潮去爱一个人，需要多大勇气。', 'completed', 18000000, 3800000, 0),
  (12, '栩愿一只渝', '徐徐', './4.lp生日.jpg', 7, '古风 / 奇幻 / 冒险', '栩愿一只渝，山海皆可平。古风奇幻冒险，从一枚旧玉佩开始。', 'ongoing', 15000000, 3300000, 0)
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

-- ============================================================
-- 首页轮播图下方 5 个快捷入口（图片与文字均由后台维护）
-- ============================================================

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

-- ============================================================
-- 站点固定图片位置（首页轮播、榜单精选、我的页、阅读页）
-- 后台「图片管理」可修改图片路径并上传新图
-- ============================================================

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

-- ============================================================
-- 章节表：每部漫画 2 章，封面沿用漫画封面
-- ============================================================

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
