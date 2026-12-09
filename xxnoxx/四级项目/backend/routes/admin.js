/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台管理接口：漫画 / 用户 / 评论 CRUD + 仪表盘统计（均需管理员登录）
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');
const { whhAuth, whhAdminOnly } = require('../services/whh_auth');

const whhRouter = express.Router();

// 后台接口统一鉴权：未登录 401，非管理员 403
whhRouter.use(whhAuth(true), whhAdminOnly);

// 首页快捷入口图片上传目录：frontend/images/whh_quick
const whhQuickDir = path.join(__dirname, '..', '..', 'frontend', 'images', 'whh_quick');
fs.mkdirSync(whhQuickDir, { recursive: true });

// 站点固定图片上传目录：frontend/images/whh_site
const whhSiteDir = path.join(__dirname, '..', '..', 'frontend', 'images', 'whh_site');
fs.mkdirSync(whhSiteDir, { recursive: true });

// 漫画封面上传目录：frontend/images/whh_comic
const whhComicDir = path.join(__dirname, '..', '..', 'frontend', 'images', 'whh_comic');
fs.mkdirSync(whhComicDir, { recursive: true });

const whhQuickUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, whhQuickDir),
    filename: (req, file, cb) => {
      const whhExt = (path.extname(file.originalname) || '.jpg').toLowerCase();
      cb(null, 'quick_' + Date.now() + '_' + Math.random().toString(16).slice(2, 8) + whhExt);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\//.test(file.mimetype)) return cb(new Error('仅支持图片文件'));
    cb(null, true);
  }
});

const whhSiteUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, whhSiteDir),
    filename: (req, file, cb) => {
      const whhExt = (path.extname(file.originalname) || '.jpg').toLowerCase();
      cb(null, 'site_' + Date.now() + '_' + Math.random().toString(16).slice(2, 8) + whhExt);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\//.test(file.mimetype)) return cb(new Error('仅支持图片文件'));
    cb(null, true);
  }
});

function whhPageParams(req) {
  const whhPage = Math.max(1, Number(req.query.page) || 1);
  const whhSize = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  return { page: whhPage, size: whhSize, offset: (whhPage - 1) * whhSize };
}

function whhComicItem(row) {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    cover: row.cover,
    categoryId: row.category_id,
    categoryName: row.category_name || '',
    tags: row.tags,
    description: row.description,
    status: row.status,
    views: row.views,
    likes: row.likes,
    isRecommend: row.is_recommend,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ============ 仪表盘统计 ============
whhRouter.get('/stats', wrap(async (req, res) => {
  const whhComicCount = await query('SELECT COUNT(*) AS total, COALESCE(SUM(views), 0) AS views FROM whh_comic');
  const whhUserCount = await query('SELECT COUNT(*) AS total FROM whh_user');
  const whhCommentCount = await query('SELECT COUNT(*) AS total FROM whh_comment');

  const whhCategoryRows = await query(
    `SELECT g.name, COUNT(c.id) AS value
     FROM whh_category g LEFT JOIN whh_comic c ON c.category_id = g.id
     GROUP BY g.id, g.name ORDER BY g.sort ASC`
  );

  const whhDayRows = await query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS value
     FROM whh_comment
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY day ORDER BY day ASC`
  );
  const whhDayMap = {};
  whhDayRows.forEach(item => { whhDayMap[item.day] = Number(item.value); });

  // 补齐最近 7 天（数据由数据库真实统计，缺失日期补 0）
  const whhDays = [];
  for (let whhI = 6; whhI >= 0; whhI--) {
    const whhDate = new Date(Date.now() - whhI * 86400000);
    const whhKey = `${whhDate.getFullYear()}-${String(whhDate.getMonth() + 1).padStart(2, '0')}-${String(whhDate.getDate()).padStart(2, '0')}`;
    whhDays.push({ day: whhKey, value: whhDayMap[whhKey] || 0 });
  }

  const whhTopRows = await query(
    'SELECT id, title, views, likes FROM whh_comic ORDER BY views DESC LIMIT 5'
  );

  ok(res, {
    totalComics: Number(whhComicCount[0].total),
    totalViews: Number(whhComicCount[0].views),
    totalUsers: Number(whhUserCount[0].total),
    totalComments: Number(whhCommentCount[0].total),
    categoryStats: whhCategoryRows.map(item => ({ name: item.name, value: Number(item.value) })),
    weekComments: whhDays,
    topComics: whhTopRows.map(item => ({
      id: item.id, title: item.title, views: item.views, likes: item.likes
    }))
  });
}));

// ============ 首页快捷入口管理 ============
whhRouter.get('/quick-entries', wrap(async (req, res) => {
  const whhRows = await query(
    'SELECT id, label, image, link, sort, status FROM whh_quick_entry ORDER BY sort ASC, id ASC'
  );
  ok(res, whhRows);
}));

// 上传新图片，返回可直接写入数据库的相对路径
whhRouter.post('/quick-entries/upload', (req, res) => {
  whhQuickUpload.single('file')(req, res, err => {
    if (err) return fail(res, 4001, '图片上传失败：' + err.message);
    if (!req.file) return fail(res, 4001, '请选择图片文件');
    ok(res, { url: './images/whh_quick/' + req.file.filename }, '上传成功');
  });
});

whhRouter.put('/quick-entries/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '入口 id 不合法');
  const whhRows = await query('SELECT * FROM whh_quick_entry WHERE id = ?', [whhId]);
  if (!whhRows.length) return fail(res, 4003, '入口不存在');

  const whhBody = req.body || {};
  const whhLabel = String(whhBody.label ?? whhRows[0].label).trim();
  const whhImage = String(whhBody.image ?? whhRows[0].image).trim();
  const whhLink = String(whhBody.link ?? whhRows[0].link).trim();
  const whhStatus = whhBody.status === 0 || whhBody.status === '0' ? 0 : 1;
  if (!whhLabel) return fail(res, 4001, '名称不能为空');
  if (!whhImage) return fail(res, 4001, '图片不能为空');
  if (!whhLink) return fail(res, 4001, '跳转链接不能为空');

  await query(
    'UPDATE whh_quick_entry SET label = ?, image = ?, link = ?, status = ? WHERE id = ?',
    [whhLabel, whhImage, whhLink, whhStatus, whhId]
  );
  ok(res, { id: whhId }, '修改成功');
}));

// ============ 站点图片管理 ============
whhRouter.get('/site-images', wrap(async (req, res) => {
  const whhRows = await query(
    `SELECT img_key, label, image, sort, updated_at
     FROM whh_site_image
     ORDER BY sort ASC, id ASC`
  );
  ok(res, whhRows.map(item => ({
    imgKey: item.img_key,
    label: item.label,
    image: item.image,
    sort: item.sort,
    updatedAt: item.updated_at
  })));
}));

whhRouter.post('/site-images/upload', (req, res) => {
  whhSiteUpload.single('file')(req, res, err => {
    if (err) return fail(res, 4001, '图片上传失败：' + err.message);
    if (!req.file) return fail(res, 4001, '请选择图片文件');
    ok(res, { url: './images/whh_site/' + req.file.filename }, '上传成功');
  });
});

// 漫画封面上传：保存到 frontend/images/whh_comic
const whhComicUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, whhComicDir),
    filename: (req, file, cb) => {
      const whhExt = (path.extname(file.originalname) || '.jpg').toLowerCase();
      cb(null, 'comic_' + Date.now() + '_' + Math.random().toString(16).slice(2, 8) + whhExt);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\//.test(file.mimetype)) return cb(new Error('仅支持图片文件'));
    cb(null, true);
  }
});

whhRouter.post('/comics/upload', (req, res) => {
  whhComicUpload.single('file')(req, res, err => {
    if (err) return fail(res, 4001, '封面上传失败：' + err.message);
    if (!req.file) return fail(res, 4001, '请选择封面图片');
    ok(res, { url: './images/whh_comic/' + req.file.filename }, '上传成功');
  });
});

whhRouter.put('/site-images/:key', wrap(async (req, res) => {
  const whhKey = String(req.params.key || '').trim();
  if (!whhKey) return fail(res, 4001, '图片标识不能为空');
  const whhRows = await query('SELECT * FROM whh_site_image WHERE img_key = ?', [whhKey]);
  if (!whhRows.length) return fail(res, 4003, '图片位置不存在');

  const whhBody = req.body || {};
  const whhLabel = String(whhBody.label ?? whhRows[0].label).trim();
  const whhImage = String(whhBody.image ?? whhRows[0].image).trim();
  if (!whhLabel) return fail(res, 4001, '名称不能为空');
  if (!whhImage) return fail(res, 4001, '图片路径不能为空');

  await query(
    'UPDATE whh_site_image SET label = ?, image = ? WHERE img_key = ?',
    [whhLabel, whhImage, whhKey]
  );
  ok(res, { imgKey: whhKey }, '修改成功');
}));

// ============ 漫画管理 ============
whhRouter.get('/comics', wrap(async (req, res) => {
  const { page, size, offset } = whhPageParams(req);
  const whhKw = String(req.query.kw || '').trim();
  const whhCategoryId = Number(req.query.categoryId) || 0;
  const whhWhere = ['1 = 1'];
  const whhArgs = [];
  if (whhKw) {
    whhWhere.push('(c.title LIKE ? OR c.author LIKE ? OR c.tags LIKE ?)');
    whhArgs.push(`%${whhKw}%`, `%${whhKw}%`, `%${whhKw}%`);
  }
  if (whhCategoryId) {
    whhWhere.push('c.category_id = ?');
    whhArgs.push(whhCategoryId);
  }
  const whhWhereSql = whhWhere.join(' AND ');

  const whhCount = await query(`SELECT COUNT(*) AS total FROM whh_comic c WHERE ${whhWhereSql}`, whhArgs);
  const whhRows = await query(
    `SELECT c.*, g.name AS category_name
     FROM whh_comic c LEFT JOIN whh_category g ON c.category_id = g.id
     WHERE ${whhWhereSql} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
    [...whhArgs, size, offset]
  );

  ok(res, {
    total: Number(whhCount[0].total),
    page,
    size,
    list: whhRows.map(whhComicItem)
  });
}));

whhRouter.post('/comics', wrap(async (req, res) => {
  const whhBody = req.body || {};
  const whhTitle = String(whhBody.title || '').trim();
  const whhAuthor = String(whhBody.author || '').trim();
  const whhCategoryId = Number(whhBody.categoryId) || 0;
  if (!whhTitle) return fail(res, 4001, '漫画名称不能为空');
  if (!whhAuthor) return fail(res, 4001, '作者不能为空');

  const whhCategory = await query('SELECT id FROM whh_category WHERE id = ?', [whhCategoryId]);
  if (!whhCategory.length) return fail(res, 4003, '分类不存在');

  const whhResult = await query(
    `INSERT INTO whh_comic
     (title, author, cover, category_id, tags, description, status, views, likes, is_recommend)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      whhTitle,
      whhAuthor,
      String(whhBody.cover || './1.lp翅膀.jpg'),
      whhCategoryId,
      String(whhBody.tags || ''),
      String(whhBody.description || ''),
      whhBody.status === 'completed' ? 'completed' : 'ongoing',
      Math.max(0, Number(whhBody.views) || 0),
      Math.max(0, Number(whhBody.likes) || 0),
      whhBody.isRecommend ? 1 : 0
    ]
  );
  ok(res, { id: whhResult.insertId }, '新增成功');
}));

whhRouter.put('/comics/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '漫画 id 不合法');
  const whhRows = await query('SELECT * FROM whh_comic WHERE id = ?', [whhId]);
  if (!whhRows.length) return fail(res, 4003, '漫画不存在');

  const whhBody = req.body || {};
  const whhCategoryId = Number(whhBody.categoryId) || whhRows[0].category_id;
  const whhCategory = await query('SELECT id FROM whh_category WHERE id = ?', [whhCategoryId]);
  if (!whhCategory.length) return fail(res, 4003, '分类不存在');

  await query(
    `UPDATE whh_comic SET title = ?, author = ?, cover = ?, category_id = ?,
     tags = ?, description = ?, status = ?, views = ?, likes = ?, is_recommend = ?
     WHERE id = ?`,
    [
      String(whhBody.title || whhRows[0].title).trim(),
      String(whhBody.author || whhRows[0].author).trim(),
      String(whhBody.cover || whhRows[0].cover),
      whhCategoryId,
      String(whhBody.tags ?? whhRows[0].tags),
      String(whhBody.description ?? whhRows[0].description),
      whhBody.status === 'completed' ? 'completed' : 'ongoing',
      Math.max(0, Number(whhBody.views ?? whhRows[0].views) || 0),
      Math.max(0, Number(whhBody.likes ?? whhRows[0].likes) || 0),
      whhBody.isRecommend ? 1 : 0,
      whhId
    ]
  );
  ok(res, { id: whhId }, '修改成功');
}));

whhRouter.delete('/comics/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '漫画 id 不合法');
  const whhResult = await query('DELETE FROM whh_comic WHERE id = ?', [whhId]);
  if (!whhResult.affectedRows) return fail(res, 4003, '漫画不存在');
  ok(res, { id: whhId }, '删除成功');
}));

// ============ 用户管理 ============
whhRouter.get('/users', wrap(async (req, res) => {
  const { page, size, offset } = whhPageParams(req);
  const whhKw = String(req.query.kw || '').trim();
  const whhWhere = ['1 = 1'];
  const whhArgs = [];
  if (whhKw) {
    whhWhere.push('(username LIKE ? OR nickname LIKE ?)');
    whhArgs.push(`%${whhKw}%`, `%${whhKw}%`);
  }
  const whhWhereSql = whhWhere.join(' AND ');
  const whhCount = await query(`SELECT COUNT(*) AS total FROM whh_user WHERE ${whhWhereSql}`, whhArgs);
  const whhRows = await query(
    `SELECT id, username, nickname, avatar, role, status, created_at
     FROM whh_user WHERE ${whhWhereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...whhArgs, size, offset]
  );
  ok(res, {
    total: Number(whhCount[0].total),
    page,
    size,
    list: whhRows.map(item => ({
      id: item.id,
      username: item.username,
      nickname: item.nickname,
      avatar: item.avatar,
      role: item.role,
      status: item.status,
      createdAt: item.created_at
    }))
  });
}));

whhRouter.put('/users/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '用户 id 不合法');
  const whhRows = await query('SELECT * FROM whh_user WHERE id = ?', [whhId]);
  if (!whhRows.length) return fail(res, 4003, '用户不存在');

  const whhBody = req.body || {};
  const whhRole = whhBody.role === 'admin' ? 'admin' : (whhBody.role === 'user' ? 'user' : whhRows[0].role);
  const whhStatus = whhBody.status === 0 || whhBody.status === '0' ? 0 : 1;
  const whhAvatar = String(whhBody.avatar ?? whhRows[0].avatar).trim() || whhRows[0].avatar;
  if (whhId === req.whhUser.uid && whhRole !== 'admin') {
    return fail(res, 4004, '不能取消自己的管理员权限');
  }
  await query(
    'UPDATE whh_user SET nickname = ?, avatar = ?, role = ?, status = ? WHERE id = ?',
    [String(whhBody.nickname || whhRows[0].nickname).trim(), whhAvatar, whhRole, whhStatus, whhId]
  );
  ok(res, { id: whhId }, '修改成功');
}));

whhRouter.delete('/users/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '用户 id 不合法');
  if (whhId === req.whhUser.uid) return fail(res, 4004, '不能删除当前登录账号');
  const whhResult = await query('DELETE FROM whh_user WHERE id = ?', [whhId]);
  if (!whhResult.affectedRows) return fail(res, 4003, '用户不存在');
  ok(res, { id: whhId }, '删除成功');
}));

// ============ 评论管理 ============
whhRouter.get('/comments', wrap(async (req, res) => {
  const { page, size, offset } = whhPageParams(req);
  const whhKw = String(req.query.kw || '').trim();
  const whhWhere = ['1 = 1'];
  const whhArgs = [];
  if (whhKw) {
    whhWhere.push('(c.content LIKE ? OR c.username LIKE ? OR g.title LIKE ?)');
    whhArgs.push(`%${whhKw}%`, `%${whhKw}%`, `%${whhKw}%`);
  }
  const whhWhereSql = whhWhere.join(' AND ');
  const whhCount = await query(
    `SELECT COUNT(*) AS total FROM whh_comment c LEFT JOIN whh_comic g ON c.comic_id = g.id WHERE ${whhWhereSql}`,
    whhArgs
  );
  const whhRows = await query(
    `SELECT c.id, c.comic_id, c.username, c.content, c.rating, c.created_at, g.title AS comic_title
     FROM whh_comment c LEFT JOIN whh_comic g ON c.comic_id = g.id
     WHERE ${whhWhereSql} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
    [...whhArgs, size, offset]
  );
  ok(res, {
    total: Number(whhCount[0].total),
    page,
    size,
    list: whhRows.map(item => ({
      id: item.id,
      comicId: item.comic_id,
      comicTitle: item.comic_title || '已删除漫画',
      username: item.username,
      content: item.content,
      rating: item.rating,
      createdAt: item.created_at
    }))
  });
}));

whhRouter.delete('/comments/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '评论 id 不合法');
  const whhResult = await query('DELETE FROM whh_comment WHERE id = ?', [whhId]);
  if (!whhResult.affectedRows) return fail(res, 4003, '评论不存在');
  ok(res, { id: whhId }, '删除成功');
}));

module.exports = whhRouter;
