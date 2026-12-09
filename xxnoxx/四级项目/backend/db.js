const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'comic_ai';

// 不指定 database 的基础连接配置，用于首次建库
const baseConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4'
};

// 连接池：业务查询统一走这里
const pool = mysql.createPool({
  ...baseConfig,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// 建库 + 建表（幂等，可重复执行）
async function initDb() {
  const conn = await mysql.createConnection(baseConfig);
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS session (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(120) NOT NULL DEFAULT '新会话',
      summary MEDIUMTEXT NULL COMMENT '早期对话压缩摘要',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS message (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      session_id INT UNSIGNED NOT NULL,
      role ENUM('system','user','assistant') NOT NULL,
      content MEDIUMTEXT NOT NULL,
      token_est INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_message_session (session_id, id),
      CONSTRAINT fk_message_session FOREIGN KEY (session_id) REFERENCES session(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS kb_chunk (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      doc_id INT UNSIGNED NOT NULL,
      chunk_index INT NOT NULL,
      content MEDIUMTEXT NOT NULL,
      embedding LONGTEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_chunk_doc (doc_id),
      CONSTRAINT fk_chunk_doc FOREIGN KEY (doc_id) REFERENCES kb_document(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS media_record (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      kind ENUM('ocr','vision','asr') NOT NULL,
      filename VARCHAR(255) NOT NULL,
      result MEDIUMTEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS comment_analysis (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      comic_title VARCHAR(120) NULL,
      comment_text TEXT NOT NULL,
      sentiment VARCHAR(20) NOT NULL DEFAULT 'neutral',
      score TINYINT UNSIGNED NOT NULL DEFAULT 50,
      confidence DECIMAL(4,3) NOT NULL DEFAULT 0,
      aspects LONGTEXT NULL COMMENT 'JSON 数组：评价维度',
      entities LONGTEXT NULL COMMENT 'JSON 对象：漫画/角色/标签',
      keywords LONGTEXT NULL COMMENT 'JSON 数组：关键词',
      summary VARCHAR(500) NULL,
      need_review TINYINT(1) NOT NULL DEFAULT 0,
      raw_result LONGTEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // ===== 三级项目新增：用户 / 分类 / 漫画 / 评论 =====
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS whh_category (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(30) NOT NULL,
      icon VARCHAR(10) NOT NULL DEFAULT '',
      sort INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_whh_category_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS whh_quick_entry (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      label VARCHAR(20) NOT NULL,
      image VARCHAR(255) NOT NULL,
      link VARCHAR(255) NOT NULL,
      sort INT NOT NULL DEFAULT 0,
      status TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 启用 0 停用',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS whh_site_image (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      img_key VARCHAR(50) NOT NULL COMMENT '页面图片位置标识',
      label VARCHAR(50) NOT NULL COMMENT '后台显示名称',
      image VARCHAR(255) NOT NULL COMMENT '图片路径',
      sort INT NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_whh_site_image_key (img_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS whh_chapter (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      comic_id INT UNSIGNED NOT NULL,
      chapter_no INT NOT NULL,
      title VARCHAR(80) NOT NULL,
      cover VARCHAR(255) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_whh_chapter (comic_id, chapter_no)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

module.exports = { pool, query, initDb, DB_NAME };
