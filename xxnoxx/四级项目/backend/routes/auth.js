/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 用户接口：注册 / 登录 / 当前登录用户
 */
const express = require('express');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');
const {
  whhHashPassword,
  whhVerifyPassword,
  whhSignToken,
  whhAuth
} = require('../services/whh_auth');

const whhRouter = express.Router();

// 用户名 4-20 位字母、数字、下划线；密码 6-20 位
const whhUserPattern = /^[A-Za-z0-9_]{4,20}$/;
const whhPwdPattern = /^.{6,20}$/;
const whhEmailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function whhPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    email: row.email || '',
    avatar: row.avatar,
    role: row.role,
    createdAt: row.created_at
  };
}

// 注册
whhRouter.post('/register', wrap(async (req, res) => {
  const whhUsername = String(req.body?.username || '').trim();
  const whhPassword = String(req.body?.password || '');
  const whhNickname = String(req.body?.nickname || '').trim() || whhUsername;
  const whhEmail = String(req.body?.email || '').trim();

  if (!whhUserPattern.test(whhUsername)) {
    return fail(res, 4001, '用户名需为 4-20 位字母、数字或下划线');
  }
  if (!whhPwdPattern.test(whhPassword)) {
    return fail(res, 4002, '密码长度需为 6-20 位');
  }
  if (whhEmail && !whhEmailPattern.test(whhEmail)) {
    return fail(res, 4001, '邮箱格式不正确');
  }

  const whhExists = await query('SELECT id FROM whh_user WHERE username = ?', [whhUsername]);
  if (whhExists.length) return fail(res, 4003, '用户名已存在');

  const whhResult = await query(
    'INSERT INTO whh_user (username, password, nickname, email, role) VALUES (?, ?, ?, ?, ?)',
    [whhUsername, whhHashPassword(whhPassword), whhNickname, whhEmail, 'user']
  );
  const whhRows = await query('SELECT * FROM whh_user WHERE id = ?', [whhResult.insertId]);
  const whhUser = whhPublicUser(whhRows[0]);
  console.log('[注册] 新用户：', whhUser.username);

  ok(res, { token: whhSignToken(whhRows[0]), user: whhUser }, '注册成功');
}));

// 登录
whhRouter.post('/login', wrap(async (req, res) => {
  const whhUsername = String(req.body?.username || '').trim();
  const whhPassword = String(req.body?.password || '');
  if (!whhUsername || !whhPassword) return fail(res, 4001, '用户名和密码不能为空');

  const whhRows = await query('SELECT * FROM whh_user WHERE username = ?', [whhUsername]);
  if (!whhRows.length || !whhVerifyPassword(whhPassword, whhRows[0].password)) {
    return fail(res, 4004, '用户名或密码错误');
  }
  if (!whhRows[0].status) return fail(res, 4005, '账号已被禁用');

  console.log('[登录] 用户：', whhUsername, '角色：', whhRows[0].role);
  ok(res, {
    token: whhSignToken(whhRows[0]),
    user: whhPublicUser(whhRows[0])
  }, '登录成功');
}));

// 当前登录用户
whhRouter.get('/me', whhAuth(true), wrap(async (req, res) => {
  const whhRows = await query('SELECT * FROM whh_user WHERE id = ?', [req.whhUser.uid]);
  if (!whhRows.length) return fail(res, 4003, '用户不存在');
  ok(res, whhPublicUser(whhRows[0]));
}));

module.exports = whhRouter;
