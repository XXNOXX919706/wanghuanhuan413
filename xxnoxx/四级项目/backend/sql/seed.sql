-- ============================================================
-- 测试数据：不少于 8 条
-- 使用 9000+ 固定 ID，避免与运行时自增数据冲突，可重复执行
-- ============================================================
USE comic_ai;

INSERT IGNORE INTO session (id, title, summary) VALUES
(9001, '开学季漫画推荐', NULL),
(9002, '恋爱漫画求推荐', '用户偏好都市恋爱题材，排斥悲剧结局。');

INSERT IGNORE INTO message (id, session_id, role, content, token_est) VALUES
(9101, 9001, 'user', '最近有什么好看的玄幻漫画？', 12),
(9102, 9001, 'assistant', '推荐《放学等我》：校园玄幻题材，节奏轻快，适合入门。', 28),
(9103, 9001, 'user', '有没有偏热血一点的？', 8),
(9104, 9001, 'assistant', '可以看看《恶霸罩着你》，热血战斗线清晰，主角成长感强。', 26),
(9105, 9002, 'user', '我想看都市恋爱，但不要悲剧结局。', 16),
(9106, 9002, 'assistant', '推荐《暗河长明》：都市恋爱，整体基调温暖，结局是圆满向。', 29),
(9107, 9002, 'user', '主角人设怎么样？', 7),
(9108, 9002, 'assistant', '主角性格直率，互动自然，感情推进偏慢热，适合喜欢细腻日常的读者。', 30);

INSERT IGNORE INTO kb_document
  (id, filename, stored_name, file_type, file_size, status, chunk_count, error_msg)
VALUES
(9201, '漫画平台使用说明.txt', 'seed-readme.txt', 'txt', 512, 'failed', 0, '示例数据：请通过知识库页面上传真实文档'),
(9202, '漫画分类与题材介绍.txt', 'seed-category.txt', 'txt', 768, 'failed', 0, '示例数据：请通过知识库页面上传真实文档');

INSERT IGNORE INTO media_record (id, kind, filename, result) VALUES
(9301, 'ocr', 'demo-cover.jpg', '示例 OCR 结果：没有你是漫长雨季'),
(9302, 'vision', 'demo-cover.jpg', '{"title":"没有你是漫长雨季","genre":"恋爱","style":"清新水彩","characters":["长发少女"],"summary":"雨中的两人对视","confidence":0.86,"need_review":false}'),
(9303, 'asr', 'demo-voice.mp3', '示例语音识别结果：帮我推荐一部恋爱漫画');
