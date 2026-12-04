-- ============================================================
-- LLM 应用设计 · 腾讯动漫 AI 项目 · 建库建表脚本
-- 数据库：comic_ai   字符集：utf8mb4
-- ============================================================

CREATE DATABASE IF NOT EXISTS comic_ai
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE comic_ai;

-- 会话表：一次连续对话
CREATE TABLE IF NOT EXISTS session (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL DEFAULT '新会话',
  summary MEDIUMTEXT NULL COMMENT '早期对话压缩摘要',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 消息表：会话中的每条消息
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

-- 知识库文档表：上传的 PDF/TXT/MD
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

-- 知识库片段表：切分后的文本与向量
CREATE TABLE IF NOT EXISTS kb_chunk (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doc_id INT UNSIGNED NOT NULL,
  chunk_index INT NOT NULL,
  content MEDIUMTEXT NOT NULL,
  embedding LONGTEXT NULL COMMENT 'JSON 数组形式的向量',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chunk_doc (doc_id),
  CONSTRAINT fk_chunk_doc FOREIGN KEY (doc_id) REFERENCES kb_document(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 多模态识别记录表：OCR / 图像识别 / 语音识别
CREATE TABLE IF NOT EXISTS media_record (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind ENUM('ocr','vision','asr') NOT NULL,
  filename VARCHAR(255) NOT NULL,
  result MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 评论情感分析表：Harness Engineering 结构化输出记录
CREATE TABLE IF NOT EXISTS comment_analysis (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  comic_title VARCHAR(120) NULL COMMENT '漫画名称，可为空',
  comment_text TEXT NOT NULL COMMENT '原始评论',
  sentiment VARCHAR(20) NOT NULL DEFAULT 'neutral' COMMENT 'positive / neutral / negative',
  score TINYINT UNSIGNED NOT NULL DEFAULT 50 COMMENT '情感得分 0-100',
  confidence DECIMAL(4,3) NOT NULL DEFAULT 0 COMMENT '置信度 0-1',
  aspects LONGTEXT NULL COMMENT 'JSON 数组：评价维度',
  entities LONGTEXT NULL COMMENT 'JSON 对象：漫画/角色/标签',
  keywords LONGTEXT NULL COMMENT 'JSON 数组：关键词',
  summary VARCHAR(500) NULL COMMENT '一句话总结',
  need_review TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否需要人工复核',
  raw_result LONGTEXT NULL COMMENT '模型原始返回',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
