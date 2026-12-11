// 在线演示版：拦截 /api 请求，用内置数据返回，不依赖后端
(function () {
  const D = window.WHH_DEMO_DATA || { categories: [], list: [], byId: {}, quickEntries: [], siteImages: { list: [], map: {} } };
  const origFetch = window.fetch ? window.fetch.bind(window) : null;

  function resp(data, code, msg) {
    return Promise.resolve(new Response(JSON.stringify({ code: code || 0, msg: msg || 'ok', data: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    }));
  }

  // 按关键词 / 分类 / 推荐 / 排序筛选并分页
  function listComics(q) {
    const kw = (q.get('kw') || '').trim();
    const cid = Number(q.get('categoryId')) || 0;
    const rec = q.get('recommend') === '1';
    const sort = q.get('sort') || 'hot';
    const page = Math.max(1, Number(q.get('page')) || 1);
    const size = Math.min(50, Math.max(1, Number(q.get('size')) || 8));
    let rows = D.list.filter(c =>
      (!kw || (c.title + c.author + (c.tags || '')).indexOf(kw) >= 0) &&
      (!cid || c.categoryId === cid) &&
      (!rec || c.isRecommend)
    );
    rows = rows.slice().sort((a, b) =>
      sort === 'new' ? b.id - a.id : sort === 'like' ? b.likes - a.likes : b.views - a.views);
    return { total: rows.length, page: page, size: size, list: rows.slice((page - 1) * size, page * size) };
  }

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const idx = url.indexOf('/api/');
    if (idx < 0 || !origFetch) return origFetch ? origFetch(input, init) : Promise.reject(new Error('no fetch'));

    let rest = url.slice(idx + 5);
    let qs = '';
    const qi = rest.indexOf('?');
    if (qi >= 0) { qs = rest.slice(qi + 1); rest = rest.slice(0, qi); }
    const q = new URLSearchParams(qs);
    const method = ((init && init.method) || 'GET').toUpperCase();

    if (rest === 'quick-entries') return resp(D.quickEntries);
    if (rest === 'site-images') return resp(D.siteImages);
    if (rest === 'categories') return resp(D.categories);
    if (rest === 'comics') return resp(listComics(q));
    if (rest === 'search') {
      const kw = (q.get('kw') || '').trim();
      if (!kw) return resp(null, 4001, '搜索关键词不能为空');
      return resp(Object.assign({ keyword: kw }, listComics(q)));
    }
    const detail = rest.match(/^comics\/(\d+)$/);
    if (detail && method === 'GET') {
      const d = D.byId[detail[1]];
      return d ? resp(d) : resp(null, 4003, '漫画不存在');
    }
    const postComment = rest.match(/^comics\/(\d+)\/comments$/);
    if (postComment && method === 'POST') return resp(null, 4001, '在线演示版未连接数据库，无法发表评论');
    if (rest.indexOf('auth/') === 0) return resp(null, 4004, '在线演示版未连接数据库，登录功能请在本地运行');
    if (rest.indexOf('admin/') === 0) return resp(null, 403, '在线演示版不提供后台功能');
    if (rest === 'health') return resp({ db: 'demo' });
    return resp(null, 4004, '在线演示版未提供该接口');
  };

  document.addEventListener('DOMContentLoaded', function () {
    const tip = document.createElement('div');
    tip.textContent = '在线演示版：页面与漫画内容为静态数据，登录、评论、后台等功能需在本地运行';
    tip.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:6px 10px;font-size:12px;' +
      'background:rgba(0,0,0,.72);color:#fff;text-align:center;';
    document.body.appendChild(tip);
  });
})();
