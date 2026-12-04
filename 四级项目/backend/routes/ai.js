const express = require('express');
const fs = require('fs');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');
const { estimateTokens, estimateMessages, parseJsonLoose } = require('../utils/text');
const { chat, embed, vision, transcribe, summarizeMessages } = require('../services/llm');
const { cosineSimilarity, keywordScore } = require('../services/rag');
const { imageUpload, audioUpload, decodeFilename } = require('../services/upload');

const router = express.Router();

// 系统提示词：角色、任务、约束、输出格式
const CHAT_SYSTEM_PROMPT = `你是「腾讯动漫」App 的智能助手，负责回答漫画相关问题和推荐作品。

要求：
1. 使用简体中文，语气友好、简洁，单次回答尽量控制在 300 字以内。
2. 推荐漫画时给出「名称 + 题材 + 一句话推荐理由」，可以按列表输出。
3. 不编造不存在的漫画、作者或数据；不确定时明确说明。
4. 回答可以使用 Markdown（列表、加粗、代码块），便于前端渲染。
5. 用户询问与漫画无关的问题时，可以简短回答，但要提示你主要擅长动漫领域。`;

// ===== 基础聊天：多轮上下文 + 历史压缩 + 落库 =====
router.post('/chat', wrap(async (req, res) => {
  const message = String(req.body?.message || '').trim();
  let sessionId = Number(req.body?.sessionId) || 0;

  if (!message) return fail(res, 4001, '消息不能为空');
  if (message.length > 8000) return fail(res, 4002, '消息过长，请控制在 8000 字以内');

  if (!sessionId) {
    const created = await query('INSERT INTO session (title) VALUES (?)', [message.slice(0, 20)]);
    sessionId = created.insertId;
  } else {
    const exists = await query('SELECT id FROM session WHERE id = ?', [sessionId]);
    if (!exists.length) return fail(res, 4003, '会话不存在');
  }

  await query(
    'INSERT INTO message (session_id, role, content, token_est) VALUES (?, ?, ?, ?)',
    [sessionId, 'user', message, estimateTokens(message)]
  );

  const rows = await query(
    'SELECT id, role, content FROM message WHERE session_id = ? ORDER BY id ASC',
    [sessionId]
  );
  const sessionRow = await query('SELECT summary FROM session WHERE id = ?', [sessionId]);
  let summary = sessionRow[0]?.summary || '';

  const budget = Number(process.env.CHAT_TOKEN_BUDGET || 4000);
  const keep = Math.max(2, Number(process.env.CHAT_KEEP_ROUNDS || 6) * 2);
  let history = rows.map(item => ({ role: item.role, content: item.content }));
  let summaryUpdated = false;

  if (estimateMessages(history) > budget && history.length > keep) {
    const older = history.slice(0, history.length - keep);
    history = history.slice(-keep);
    try {
      summary = await summarizeMessages(older, summary);
      await query('UPDATE session SET summary = ? WHERE id = ?', [summary, sessionId]);
      summaryUpdated = true;
      console.log('[上下文压缩] 已将早期对话压缩为摘要，剩余消息数：', history.length);
    } catch (err) {
      console.error('[上下文压缩] 摘要失败，改为直接截断：', err.message);
    }
  }

  const messages = [{ role: 'system', content: CHAT_SYSTEM_PROMPT }];
  if (summary) {
    messages.push({ role: 'system', content: `以下是本次会话早期内容的摘要，请作为背景参考：\n${summary}` });
  }
  history.forEach(item => messages.push({ role: item.role, content: item.content }));

  let reply = '';
  try {
    reply = await chat(messages);
  } catch (err) {
    console.error('调用大模型失败：', err.message);
    return fail(res, 5001, `大模型调用失败：${err.message}`);
  }

  await query(
    'INSERT INTO message (session_id, role, content, token_est) VALUES (?, ?, ?, ?)',
    [sessionId, 'assistant', reply, estimateTokens(reply)]
  );
  await query('UPDATE session SET updated_at = NOW() WHERE id = ?', [sessionId]);

  const userCount = await query(
    "SELECT COUNT(*) AS total FROM message WHERE session_id = ? AND role = 'user'",
    [sessionId]
  );
  if (Number(userCount[0]?.total) === 1) {
    await query("UPDATE session SET title = ? WHERE id = ? AND (title = '新会话' OR title = '')", [
      message.slice(0, 20),
      sessionId
    ]);
  }

  ok(res, {
    sessionId,
    reply,
    summaryUpdated,
    usedMessages: messages.length
  });
}));

// ===== RAG 知识库问答 =====
router.post('/rag-chat', wrap(async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question) return fail(res, 4001, '问题不能为空');

  const rows = await query(
    `SELECT c.id, c.doc_id, c.chunk_index, c.content, c.embedding, d.filename
     FROM kb_chunk c
     JOIN kb_document d ON d.id = c.doc_id
     WHERE d.status = 'ready'
     ORDER BY c.id ASC
     LIMIT 1000`
  );
  if (!rows.length) return fail(res, 4004, '知识库暂无可用文档，请先上传并等待解析完成');

  let ranked;
  try {
    const [questionVector] = await embed([question]);
    ranked = rows
      .map(item => ({
        ...item,
        score: cosineSimilarity(questionVector, JSON.parse(item.embedding || '[]'))
      }))
      .sort((a, b) => b.score - a.score);
  } catch (err) {
    console.log('[RAG] 向量检索失败，降级为关键词匹配：', err.message);
    ranked = rows
      .map(item => ({ ...item, score: keywordScore(question, item.content) }))
      .sort((a, b) => b.score - a.score);
  }

  const top = ranked.slice(0, 4);
  const context = top
    .map((item, i) => `【资料${i + 1}】来源：${item.filename}（第${item.chunk_index + 1}段）\n${item.content}`)
    .join('\n\n');

  const messages = [
    {
      role: 'system',
      content: '你是腾讯动漫知识库客服。只能依据提供的资料回答；资料不足时明确告知无法回答，禁止编造。回答末尾用 [1][2] 标注引用来源。'
    },
    {
      role: 'user',
      content: `以下是从知识库检索到的资料：\n\n${context}\n\n用户问题：${question}`
    }
  ];

  let answer = '';
  try {
    answer = await chat(messages, { temperature: 0.3 });
  } catch (err) {
    return fail(res, 5001, `大模型调用失败：${err.message}`);
  }

  ok(res, {
    answer,
    sources: top.map((item, i) => ({
      index: i + 1,
      docId: item.doc_id,
      filename: item.filename,
      chunkIndex: item.chunk_index,
      score: Number(Number(item.score).toFixed(4)),
      snippet: item.content.slice(0, 160)
    }))
  });
}));

// ===== Harness Engineering：评论情感分析与实体抽取 =====
// 先定 JSON 结构，再要求模型严格按结构输出，后端做字段校验与兜底
const COMMENT_SYSTEM_PROMPT = `你是「腾讯动漫」的漫画评论分析引擎。请分析用户给出的评论，并只返回一个 JSON 对象，不要使用 Markdown 代码块，不要添加任何解释。

JSON 结构：
{
  "sentiment": "positive | neutral | negative",
  "score": 0,
  "confidence": 0,
  "aspects": [
    { "name": "画风", "polarity": "positive | neutral | negative", "reason": "评论中的依据" }
  ],
  "entities": {
    "comics": ["提到的漫画名"],
    "characters": ["提到的角色名"],
    "tags": ["提到的题材或标签"]
  },
  "keywords": ["关键词"],
  "summary": "一句话概括评论态度",
  "need_review": false
}

字段要求：
1. sentiment 只能是 positive、neutral、negative 三者之一。
2. score 为 0~100 的整数，越高表示越正面。
3. confidence 为 0~1 的小数，表示判断置信度。
4. aspects 最多 5 条，只提取评论中明确评价的维度（如剧情、画风、角色、节奏、结局）。
5. entities 中每一项最多 8 个，没有则返回空数组。
6. keywords 最多 8 个。
7. summary 不超过 60 字。
8. 当评论过短、语义不清或置信度低于 0.6 时，need_review 设为 true。
9. 禁止编造评论中没有出现的漫画名、角色名。

示例：
评论：画风很精致，但剧情太拖了，看到一半就想弃。
输出：{"sentiment":"negative","score":35,"confidence":0.86,"aspects":[{"name":"画风","polarity":"positive","reason":"画风很精致"},{"name":"剧情","polarity":"negative","reason":"剧情太拖"}],"entities":{"comics":[],"characters":[],"tags":[]},"keywords":["画风精致","剧情拖沓","弃番"],"summary":"认可画风，但认为剧情拖沓，整体偏负面。","need_review":false}`;

const COMMENT_SENTIMENT_MAP = {
  positive: 'positive',
  neutral: 'neutral',
  negative: 'negative',
  正面: 'positive',
  中性: 'neutral',
  负面: 'negative'
};

function limitStrings(value, limit = 8, maxLength = 30) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => String(item == null ? '' : item).trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, limit);
}

// 字段校验与兜底：模型返回越界、缺字段时仍保证前端拿到稳定结构
function normalizeCommentResult(parsed = {}) {
  const sentiment = COMMENT_SENTIMENT_MAP[String(parsed.sentiment || '').toLowerCase()] || 'neutral';

  const scoreNumber = Number(parsed.score);
  const score = Number.isFinite(scoreNumber) ? Math.max(0, Math.min(100, Math.round(scoreNumber))) : 50;

  let confidenceNumber = Number(parsed.confidence);
  if (!Number.isFinite(confidenceNumber)) confidenceNumber = 0;
  if (confidenceNumber > 1 && confidenceNumber <= 100) confidenceNumber /= 100;
  const confidence = Math.max(0, Math.min(1, confidenceNumber));

  const aspects = Array.isArray(parsed.aspects)
    ? parsed.aspects
        .slice(0, 5)
        .map(item => ({
          name: String(item?.name || '').trim().slice(0, 30),
          polarity: COMMENT_SENTIMENT_MAP[String(item?.polarity || '').toLowerCase()] || 'neutral',
          reason: String(item?.reason || '').trim().slice(0, 120)
        }))
        .filter(item => item.name)
    : [];

  const entitySource = parsed.entities && typeof parsed.entities === 'object' ? parsed.entities : {};
  const entities = {
    comics: limitStrings(entitySource.comics),
    characters: limitStrings(entitySource.characters),
    tags: limitStrings(entitySource.tags)
  };

  return {
    sentiment,
    score,
    confidence: Number(confidence.toFixed(3)),
    aspects,
    entities,
    keywords: limitStrings(parsed.keywords, 8, 20),
    summary: String(parsed.summary || '').trim().slice(0, 200),
    need_review: parsed.need_review === true || confidence < 0.6
  };
}

router.post('/comment-analysis', wrap(async (req, res) => {
  const comment = String(req.body?.comment || '').trim();
  const comicTitle = String(req.body?.comicTitle || '').trim().slice(0, 120);

  if (!comment) return fail(res, 4001, '评论内容不能为空');
  if (comment.length > 2000) return fail(res, 4002, '评论过长，请控制在 2000 字以内');

  const messages = [
    { role: 'system', content: COMMENT_SYSTEM_PROMPT },
    { role: 'user', content: `漫画名称：${comicTitle || '未提供'}\n评论内容：${comment}` }
  ];

  let raw = '';
  let parsed = null;
  let parseError = '';

  try {
    raw = await chat(messages, { temperature: 0.1, maxTokens: 800 });
    parsed = parseJsonLoose(raw);
  } catch (err) {
    parseError = err.message;
  }

  // JSON 解析失败时重试一次，明确要求只返回合法 JSON
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    try {
      raw = await chat(
        [
          ...messages,
          { role: 'assistant', content: String(raw).slice(0, 2000) },
          { role: 'user', content: '上面的输出无法被解析为 JSON。请严格只返回一个合法 JSON 对象，不要代码块，不要解释。' }
        ],
        { temperature: 0, maxTokens: 800 }
      );
      parsed = parseJsonLoose(raw);
    } catch (err) {
      parseError = err.message;
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail(res, 5004, `评论分析结果解析失败：${parseError || '模型未返回合法 JSON'}`);
  }

  const result = normalizeCommentResult(parsed);
  const inserted = await query(
    `INSERT INTO comment_analysis
     (comic_title, comment_text, sentiment, score, confidence, aspects, entities, keywords, summary, need_review, raw_result)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      comicTitle,
      comment,
      result.sentiment,
      result.score,
      result.confidence,
      JSON.stringify(result.aspects),
      JSON.stringify(result.entities),
      JSON.stringify(result.keywords),
      result.summary,
      result.need_review ? 1 : 0,
      String(raw).slice(0, 8000)
    ]
  );

  ok(res, {
    id: inserted.insertId,
    comicTitle,
    comment,
    ...result,
    raw: String(raw).slice(0, 4000)
  });
}));

// ===== OCR：图片文字提取 =====
router.post('/ocr', imageUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) return fail(res, 4001, '请选择图片文件');
  const filename = decodeFilename(req.file.originalname);
  const buffer = fs.readFileSync(req.file.path);

  let text = '';
  try {
    text = await vision(
      '请提取这张图片中的全部文字，按阅读顺序输出，保留原有换行，不要添加解释。如果图片中没有文字，只返回：未识别到文字。',
      buffer,
      req.file.mimetype
    );
  } catch (err) {
    return fail(res, 5001, `OCR 调用失败：${err.message}`);
  }

  await query('INSERT INTO media_record (kind, filename, result) VALUES (?, ?, ?)', ['ocr', filename, text]);
  ok(res, { filename, text });
}));

// ===== 图像识别：结构化输出 =====
router.post('/vision', imageUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) return fail(res, 4001, '请选择图片文件');
  const filename = decodeFilename(req.file.originalname);
  const buffer = fs.readFileSync(req.file.path);

  const prompt = `请分析这张漫画封面或插图，并只返回一个 JSON 对象，不要使用 Markdown 代码块，不要添加解释。
JSON 结构：
{
  "title": "作品标题，无法判断则为空字符串",
  "genre": "题材，如恋爱/玄幻/热血/悬疑",
  "style": "画风描述",
  "characters": ["主要角色或人物特征"],
  "summary": "一句话画面概述",
  "confidence": 0.0,
  "need_review": false
}
confidence 为 0~1 的数字；当置信度低于 0.5 或信息不足时 need_review 设为 true。`;

  let raw = '';
  try {
    raw = await vision(prompt, buffer, req.file.mimetype);
  } catch (err) {
    return fail(res, 5001, `图像识别调用失败：${err.message}`);
  }

  let parsed = {};
  try {
    parsed = parseJsonLoose(raw);
  } catch (err) {
    parsed = {};
  }

  const confidence = Number(parsed.confidence);
  const result = {
    title: typeof parsed.title === 'string' ? parsed.title : '',
    genre: typeof parsed.genre === 'string' ? parsed.genre : '',
    style: typeof parsed.style === 'string' ? parsed.style : '',
    characters: Array.isArray(parsed.characters) ? parsed.characters.slice(0, 10) : [],
    summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
    need_review: parsed.need_review === true || !(confidence >= 0.5),
    raw: Object.keys(parsed).length ? undefined : raw.slice(0, 1000)
  };

  await query('INSERT INTO media_record (kind, filename, result) VALUES (?, ?, ?)', [
    'vision',
    filename,
    JSON.stringify(result)
  ]);
  ok(res, { filename, result });
}));

// ===== 语音识别 =====
router.post('/asr', audioUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) return fail(res, 4001, '请选择音频文件');
  const filename = decodeFilename(req.file.originalname);
  const buffer = fs.readFileSync(req.file.path);

  let text = '';
  try {
    text = await transcribe(buffer, filename, req.file.mimetype);
  } catch (err) {
    return fail(res, 5001, `语音识别调用失败：${err.message}`);
  }

  await query('INSERT INTO media_record (kind, filename, result) VALUES (?, ?, ?)', ['asr', filename, text]);
  ok(res, { filename, text });
}));

module.exports = router;
