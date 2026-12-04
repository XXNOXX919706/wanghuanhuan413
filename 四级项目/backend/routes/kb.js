const express = require('express');
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');
const { embed } = require('../services/llm');
const { chunkText } = require('../services/rag');
const { kbUpload, uploadDir, decodeFilename } = require('../services/upload');

const router = express.Router();

// 文档列表
router.get('/list', wrap(async (req, res) => {
  const rows = await query(
    `SELECT id, filename, file_type, file_size, status, chunk_count, error_msg, created_at
     FROM kb_document ORDER BY id DESC`
  );
  ok(res, rows);
}));

// 上传并解析文档：解析 → 切分 → 向量化 → 入库
router.post('/upload', kbUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) return fail(res, 4001, '请选择要上传的文件');

  const filename = decodeFilename(req.file.originalname);
  const ext = path.extname(filename).toLowerCase();
  const fileType = ext.replace('.', '') || 'unknown';
  const storedPath = req.file.path;

  let docId = 0;
  try {
    const inserted = await query(
      `INSERT INTO kb_document (filename, stored_name, file_type, file_size, status)
       VALUES (?, ?, ?, ?, 'parsing')`,
      [filename, req.file.filename, fileType, req.file.size]
    );
    docId = inserted.insertId;

    const buffer = fs.readFileSync(storedPath);
    let text = '';
    if (ext === '.pdf') {
      const parsed = await pdfParse(buffer);
      text = parsed.text || '';
    } else {
      text = buffer.toString('utf8');
    }

    const chunks = chunkText(text);
    if (!chunks.length) throw new Error('未解析到有效文本内容');

    const vectors = [];
    for (let i = 0; i < chunks.length; i += 16) {
      const batch = chunks.slice(i, i + 16);
      const batchVectors = await embed(batch);
      vectors.push(...batchVectors);
    }

    for (let i = 0; i < chunks.length; i += 1) {
      await query(
        'INSERT INTO kb_chunk (doc_id, chunk_index, content, embedding) VALUES (?, ?, ?, ?)',
        [docId, i, chunks[i], JSON.stringify(vectors[i])]
      );
    }

    await query("UPDATE kb_document SET status = 'ready', chunk_count = ? WHERE id = ?", [
      chunks.length,
      docId
    ]);

    console.log(`[知识库] 文档「${filename}」解析完成，共 ${chunks.length} 个片段`);
    ok(res, { docId, filename, chunkCount: chunks.length, status: 'ready' });
  } catch (err) {
    console.error('知识库处理失败：', err.message);
    if (docId) {
      await query("UPDATE kb_document SET status = 'failed', error_msg = ? WHERE id = ?", [
        String(err.message).slice(0, 500),
        docId
      ]);
    } else {
      fs.unlink(storedPath, () => {});
    }
    return fail(res, 5003, `文件解析或向量化失败：${err.message}`);
  }
}));

// 删除文档（片段级联删除，同时删除本地文件）
router.delete('/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return fail(res, 4001, '文档 ID 不合法');

  const rows = await query('SELECT id, stored_name FROM kb_document WHERE id = ?', [id]);
  if (!rows.length) return fail(res, 4003, '文档不存在');

  await query('DELETE FROM kb_document WHERE id = ?', [id]);
  const filePath = path.join(uploadDir, rows[0].stored_name);
  fs.unlink(filePath, () => {});
  ok(res, { id });
}));

module.exports = router;
