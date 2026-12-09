/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 前台内容接口：分类、漫画列表、详情、搜索、评论
 */
const express = require('express');
const { query } = require('../db');
const { ok, fail, wrap } = require('../utils/http');
const { whhAuth } = require('../services/whh_auth');

const whhRouter = express.Router();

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
    createdAt: row.created_at
  };
}

function whhPageParams(req) {
  const whhPage = Math.max(1, Number(req.query.page) || 1);
  const whhSize = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  return { page: whhPage, size: whhSize, offset: (whhPage - 1) * whhSize };
}

// 列表 / 搜索共用查询
async function whhListComics(req) {
  const { page, size, offset } = whhPageParams(req);
  const whhKw = String(req.query.kw || '').trim();
  const whhCategoryId = Number(req.query.categoryId) || 0;
  const whhRecommend = String(req.query.recommend || '') === '1';
  const whhSort = String(req.query.sort || 'hot');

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
  if (whhRecommend) whhWhere.push('c.is_recommend = 1');

  const whhOrder = whhSort === 'new'
    ? 'c.id DESC'
    : whhSort === 'like' ? 'c.likes DESC' : 'c.views DESC';

  const whhWhereSql = whhWhere.join(' AND ');
  const whhCount = await query(`SELECT COUNT(*) AS total FROM whh_comic c WHERE ${whhWhereSql}`, whhArgs);
  const whhRows = await query(
    `SELECT c.*, g.name AS category_name
     FROM whh_comic c
     LEFT JOIN whh_category g ON c.category_id = g.id
     WHERE ${whhWhereSql}
     ORDER BY ${whhOrder}
     LIMIT ? OFFSET ?`,
    [...whhArgs, size, offset]
  );

  return {
    total: Number(whhCount[0]?.total || 0),
    page,
    size,
    list: whhRows.map(whhComicItem)
  };
}

// 分类列表（带漫画数量）
whhRouter.get('/categories', wrap(async (req, res) => {
  const whhRows = await query(
    `SELECT g.id, g.name, g.icon, g.sort, COUNT(c.id) AS total
     FROM whh_category g
     LEFT JOIN whh_comic c ON c.category_id = g.id
     GROUP BY g.id, g.name, g.icon, g.sort
     ORDER BY g.sort ASC, g.id ASC`
  );
  ok(res, whhRows.map(item => ({
    id: item.id,
    name: item.name,
    icon: item.icon,
    sort: item.sort,
    total: Number(item.total)
  })));
}));

// 首页轮播图下方 5 个快捷入口：图片与文字全部来自数据库
whhRouter.get('/quick-entries', wrap(async (req, res) => {
  const whhRows = await query(
    `SELECT id, label, image, link, sort
     FROM whh_quick_entry
     WHERE status = 1
     ORDER BY sort ASC, id ASC`
  );
  ok(res, whhRows);
}));

// 站点固定图片：首页轮播、榜单精选、我的页、阅读页
whhRouter.get('/site-images', wrap(async (req, res) => {
  const whhRows = await query(
    `SELECT img_key, label, image
     FROM whh_site_image
     ORDER BY sort ASC, id ASC`
  );
  const whhMap = {};
  whhRows.forEach(item => { whhMap[item.img_key] = item.image; });
  ok(res, { list: whhRows, map: whhMap });
}));

// 漫画列表：分页 / 关键词 / 分类 / 推荐 / 排序
whhRouter.get('/comics', wrap(async (req, res) => {
  ok(res, await whhListComics(req));
}));

// 搜索（必须带 kw）
whhRouter.get('/search', wrap(async (req, res) => {
  const whhKw = String(req.query.kw || '').trim();
  if (!whhKw) return fail(res, 4001, '搜索关键词不能为空');
  const whhData = await whhListComics(req);
  ok(res, { keyword: whhKw, ...whhData });
}));

// 漫画详情：按 URL 传入的 id 加载
whhRouter.get('/comics/:id', wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  if (!whhId) return fail(res, 4001, '漫画 id 不合法');

  const whhRows = await query(
    `SELECT c.*, g.name AS category_name
     FROM whh_comic c LEFT JOIN whh_category g ON c.category_id = g.id
     WHERE c.id = ?`,
    [whhId]
  );
  if (!whhRows.length) return fail(res, 4003, '漫画不存在');

  // 阅读量 +1，模拟业务写入
  await query('UPDATE whh_comic SET views = views + 1 WHERE id = ?', [whhId]);

  const whhComments = await query(
    `SELECT c.id, c.comic_id, c.username, c.content, c.rating, c.created_at, u.avatar
     FROM whh_comment c LEFT JOIN whh_user u ON c.user_id = u.id
     WHERE c.comic_id = ? ORDER BY c.id DESC LIMIT 20`,
    [whhId]
  );
  const whhRelated = await query(
    `SELECT c.*, g.name AS category_name
     FROM whh_comic c LEFT JOIN whh_category g ON c.category_id = g.id
     WHERE c.category_id = ? AND c.id <> ? ORDER BY c.views DESC LIMIT 4`,
    [whhRows[0].category_id, whhId]
  );
  // 章节：按章节序号升序，与漫画详情同级返回
  const whhChapters = await query(
    `SELECT chapter_no, title, cover FROM whh_chapter
     WHERE comic_id = ? ORDER BY chapter_no ASC`,
    [whhId]
  );

  ok(res, {
    comic: whhComicItem(whhRows[0]),
    chapters: whhChapters.map(item => ({
      chapterNo: item.chapter_no,
      title: item.title,
      cover: item.cover
    })),
    comments: whhComments.map(item => ({
      id: item.id,
      comicId: item.comic_id,
      username: item.username,
      avatar: item.avatar || './1.lp翅膀.jpg',
      content: item.content,
      rating: item.rating,
      createdAt: item.created_at
    })),
    related: whhRelated.map(whhComicItem)
  });
}));

// 发表评论（需登录）
whhRouter.post('/comics/:id/comments', whhAuth(true), wrap(async (req, res) => {
  const whhId = Number(req.params.id);
  const whhContent = String(req.body?.content || '').trim();
  const whhRating = Math.min(10, Math.max(1, Number(req.body?.rating) || 10));
  if (!whhId) return fail(res, 4001, '漫画 id 不合法');
  if (!whhContent) return fail(res, 4001, '评论内容不能为空');
  if (whhContent.length > 200) return fail(res, 4002, '评论不能超过 200 字');

  const whhComic = await query('SELECT id FROM whh_comic WHERE id = ?', [whhId]);
  if (!whhComic.length) return fail(res, 4003, '漫画不存在');

  const whhUser = await query('SELECT nickname, username FROM whh_user WHERE id = ?', [req.whhUser.uid]);
  if (!whhUser.length) return fail(res, 4003, '用户不存在');

  const whhResult = await query(
    'INSERT INTO whh_comment (comic_id, user_id, username, content, rating) VALUES (?, ?, ?, ?, ?)',
    [whhId, req.whhUser.uid, whhUser[0].nickname || whhUser[0].username, whhContent, whhRating]
  );

  ok(res, {
    id: whhResult.insertId,
    comicId: whhId,
    username: whhUser[0].nickname || whhUser[0].username,
    content: whhContent,
    rating: whhRating
  }, '评论成功');
}));

module.exports = whhRouter;
