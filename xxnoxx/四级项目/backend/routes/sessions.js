const express = require('express');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');

const router = express.Router();

// 会话列表
router.get('/', wrap(async (req, res) => {
  const rows = await query(
    `SELECT id, title, summary, created_at, updated_at
     FROM session ORDER BY updated_at DESC`
  );
  ok(res, rows);
}));

// 新建会话
router.post('/', wrap(async (req, res) => {
  const title = String(req.body?.title || '新会话').slice(0, 60);
  const result = await query('INSERT INTO session (title) VALUES (?)', [title]);
  ok(res, { id: result.insertId, title });
}));

// 重命名会话
router.patch('/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const title = String(req.body?.title || '').trim();
  if (!id) return fail(res, 4001, '会话 ID 不合法');
  if (!title) return fail(res, 4002, '会话标题不能为空');
  const result = await query('UPDATE session SET title = ? WHERE id = ?', [title.slice(0, 60), id]);
  if (!result.affectedRows) return fail(res, 4003, '会话不存在');
  ok(res, { id, title });
}));

// 删除会话（消息级联删除）
router.delete('/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return fail(res, 4001, '会话 ID 不合法');
  const result = await query('DELETE FROM session WHERE id = ?', [id]);
  if (!result.affectedRows) return fail(res, 4003, '会话不存在');
  ok(res, { id });
}));

// 历史消息
router.get('/:id/messages', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return fail(res, 4001, '会话 ID 不合法');
  const session = await query('SELECT id, title, summary, created_at, updated_at FROM session WHERE id = ?', [id]);
  if (!session.length) return fail(res, 4003, '会话不存在');
  const messages = await query(
    `SELECT id, role, content, token_est, created_at
     FROM message WHERE session_id = ? ORDER BY id ASC`,
    [id]
  );
  ok(res, { session: session[0], messages });
}));

module.exports = router;
