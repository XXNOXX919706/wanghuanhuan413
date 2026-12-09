/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 公共接口层：统一 fetch 封装、登录态存取、漫画卡片渲染
 */
const whhApiBase = location.port === '8413' ? '' : 'http://localhost:8413';
const whhTokenKey = 'whh_token';
const whhUserKey = 'whh_user';

// 统一请求：自动携带 token，401 统一跳转登录页，20 秒超时并给出可读错误
async function whhRequest(path, options = {}) {
  const whhOpt = { ...options, headers: { ...(options.headers || {}) } };
  const whhToken = localStorage.getItem(whhTokenKey);
  if (whhToken) whhOpt.headers.Authorization = 'Bearer ' + whhToken;
  const whhIsFormData = typeof FormData !== 'undefined' && whhOpt.body instanceof FormData;
  if (whhOpt.body && !whhIsFormData && !whhOpt.headers['Content-Type']) {
    whhOpt.headers['Content-Type'] = 'application/json';
  }

  const whhController = new AbortController();
  const whhTimer = setTimeout(() => whhController.abort(), 20000);
  let whhRes;
  try {
    whhRes = await fetch(whhApiBase + '/api' + path, { ...whhOpt, signal: whhController.signal });
  } catch (err) {
    console.error('[网络异常]', path, err);
    const whhMsg = err && err.name === 'AbortError'
      ? '请求超时，请检查后端服务是否正常'
      : '网络连接失败，请确认后端 8413 端口已启动';
    throw new Error(whhMsg);
  } finally {
    clearTimeout(whhTimer);
  }

  let whhJson = null;
  try {
    whhJson = await whhRes.json();
  } catch (err) {
    console.error('[接口解析失败]', path, err);
    throw new Error('服务器返回格式异常');
  }
  console.log('[接口响应]', path, whhJson);

  if (whhRes.status === 401) {
    whhClearAuth();
    const whhRedirect = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.href = './login.html?redirect=' + whhRedirect;
    throw new Error(whhJson.msg || '未登录');
  }
  if (whhRes.status === 403) {
    console.error('[无权限]', whhJson.msg);
    throw new Error(whhJson.msg || '无权限');
  }
  if (!whhRes.ok || whhJson.code !== 0) {
    console.error('[接口失败]', path, whhJson.msg);
    throw new Error(whhJson.msg || '请求失败');
  }
  return whhJson.data;
}

// 登录态
function whhSetAuth(token, user) {
  localStorage.setItem(whhTokenKey, token);
  localStorage.setItem(whhUserKey, JSON.stringify(user));
}

function whhGetUser() {
  try {
    return JSON.parse(localStorage.getItem(whhUserKey) || 'null');
  } catch (err) {
    return null;
  }
}

function whhClearAuth() {
  localStorage.removeItem(whhTokenKey);
  localStorage.removeItem(whhUserKey);
}

// 需要登录才能操作的页面
function whhRequireLogin() {
  if (!localStorage.getItem(whhTokenKey)) {
    const whhRedirect = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.href = './login.html?redirect=' + whhRedirect;
    return false;
  }
  return true;
}

// HTML 转义，避免渲染脏数据
function whhEscape(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 数字格式化：385000000 -> 3.9亿
function whhViews(num) {
  const whhNum = Number(num) || 0;
  if (whhNum >= 100000000) return (whhNum / 100000000).toFixed(1) + '亿';
  if (whhNum >= 10000) return (whhNum / 10000).toFixed(1) + '万';
  return String(whhNum);
}

// 漫画卡片 HTML（列表页通用）
function whhComicCard(item) {
  return `
    <div class="wang_comic_card" data-id="${item.id}" onclick="location.href='./4.comic_detail.html?id=${item.id}'">
      <div class="wang_comic_card_img">
        <img src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
      </div>
      <p class="wang_comic_card_name">${whhEscape(item.title)}</p>
      <p class="wang_comic_card_tag">${whhEscape(item.categoryName || item.tags || '')}</p>
    </div>
  `;
}

// 追加分页按钮
function whhRenderPager(container, page, total, size, onGo) {
  if (!container) return;
  const whhPages = Math.max(1, Math.ceil(total / size));
  if (whhPages <= 1) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = `
    <button class="whh_pager_btn" ${page <= 1 ? 'disabled' : ''} data-page="${page - 1}">上一页</button>
    <span class="whh_pager_info">${page} / ${whhPages}</span>
    <button class="whh_pager_btn" ${page >= whhPages ? 'disabled' : ''} data-page="${page + 1}">下一页</button>
  `;
  container.querySelectorAll('.whh_pager_btn').forEach(btn => {
    btn.onclick = () => onGo(Number(btn.dataset.page));
  });
}

// 站点固定图片：按 data-whh-img / data-whh-bg 标记从后端读取并替换
async function whhApplySiteImages() {
  if (document.body && document.body.classList.contains('whh_admin_body')) return;
  try {
    const data = await whhRequest('/site-images');
    const whhMap = data.map || {};
    document.querySelectorAll('[data-whh-img]').forEach(img => {
      const whhUrl = whhMap[img.dataset.whhImg];
      if (whhUrl) img.src = whhUrl;
    });
    document.querySelectorAll('[data-whh-bg]').forEach(box => {
      const whhUrl = whhMap[box.dataset.whhBg];
      if (whhUrl) box.style.backgroundImage = "url('" + whhUrl + "')";
    });
    console.log('[站点图片] 已从后端加载', Object.keys(whhMap).length, '张');
  } catch (err) {
    console.warn('[站点图片] 加载失败，保留页面默认图', err);
  }
}

document.addEventListener('DOMContentLoaded', whhApplySiteImages);
