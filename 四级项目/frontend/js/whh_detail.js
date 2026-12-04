/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 详情页：通过 URL 参数 id 调用详情接口，渲染简介、评分、评论与相关推荐
 */
(function whhDetailPage() {
  const whhRoot = document.getElementById('whh_detail_root');
  const whhId = Number(new URLSearchParams(location.search).get('id'));
  const whhBack = document.getElementById('wang_back_detail');
  if (whhBack) whhBack.onclick = () => history.back();

  const whhFavKey = 'whh_favorites';

  function whhIsFav() {
    try {
      return JSON.parse(localStorage.getItem(whhFavKey) || '[]').includes(whhId);
    } catch (err) {
      return false;
    }
  }

  function whhToggleFav() {
    let list;
    try {
      list = JSON.parse(localStorage.getItem(whhFavKey) || '[]');
    } catch (err) {
      list = [];
    }
    if (list.includes(whhId)) {
      list = list.filter(item => item !== whhId);
    } else {
      list.push(whhId);
    }
    localStorage.setItem(whhFavKey, JSON.stringify(list));
    return list.includes(whhId);
  }

  function whhFormatDate(value) {
    if (!value) return '';
    return String(value).replace('T', ' ').slice(0, 16);
  }

  function whhRender(data) {
    const whhComic = data.comic;
    const whhLogged = !!localStorage.getItem('whh_token');
    const whhFav = whhIsFav();
    const whhCommentsHtml = data.comments.length
      ? data.comments.map(item => `
        <div class="whh_comment_item">
          <img class="whh_comment_avatar" src="${whhEscape(item.avatar)}" alt="头像">
          <div class="whh_comment_body">
            <div class="whh_comment_head">
              <b>${whhEscape(item.username)}</b>
              <span>${whhFormatDate(item.createdAt)}</span>
            </div>
            <div class="whh_comment_text">${whhEscape(item.content).replace(/\n/g, '<br>')}</div>
            <div class="whh_comment_head"><span>评分 ${item.rating} 分</span></div>
          </div>
        </div>
      `).join('')
      : '<p class="whh_empty">还没有评论，来抢沙发吧</p>';

    whhRoot.innerHTML = `
      <section class="whh_detail_cover">
        <img src="${whhEscape(whhComic.cover)}" alt="${whhEscape(whhComic.title)}">
        <div class="whh_detail_cover_text">
          <h2>${whhEscape(whhComic.title)}</h2>
          <p>${whhEscape(whhComic.author)} · ${whhEscape(whhComic.categoryName)} · ${whhComic.status === 'completed' ? '已完结' : '连载中'}</p>
        </div>
      </section>

      <section class="whh_detail_card">
        <div class="whh_detail_tags">
          ${String(whhComic.tags || '').split('/').filter(Boolean).map(tag =>
            `<span class="whh_detail_tag">${whhEscape(tag.trim())}</span>`).join('')}
        </div>
        <div class="whh_detail_stats">
          <span>阅读 <b>${whhViews(whhComic.views)}</b></span>
          <span>点赞 <b>${whhViews(whhComic.likes)}</b></span>
          <span>评论 <b>${data.comments.length}</b></span>
        </div>
        <p class="whh_detail_desc">${whhEscape(whhComic.description || '暂无简介')}</p>
        <div class="whh_detail_actions">
          <button class="whh_btn${whhFav ? '' : ' whh_btn--ghost'}" id="whh_fav_btn">${whhFav ? '已收藏' : '收藏漫画'}</button>
          <a class="whh_btn whh_btn--ghost" href="./5.%20read.html?id=${whhComic.id}">开始阅读</a>
        </div>
      </section>

      <section class="whh_detail_card">
        <h3>发表评论</h3>
        ${whhLogged ? `
          <form class="whh_comment_form" id="whh_comment_form">
            <textarea id="whh_comment_content" maxlength="200" placeholder="说说你对这部漫画的看法（200 字以内）"></textarea>
            <div class="whh_comment_form_row">
              <label>评分：
                <select id="whh_comment_rating">
                  <option value="10">10 分</option>
                  <option value="9">9 分</option>
                  <option value="8">8 分</option>
                  <option value="7">7 分</option>
                  <option value="6">6 分</option>
                </select>
              </label>
              <button class="whh_btn" type="submit" id="whh_comment_submit">提交评论</button>
            </div>
            <div class="whh_field_tip" id="whh_comment_tip"></div>
          </form>
        ` : `<p class="whh_comment_login_tip">登录后才能发表评论，<a href="./login.html?redirect=${encodeURIComponent('4.comic_detail.html?id=' + whhId)}">去登录</a></p>`}
      </section>

      <section class="whh_detail_card">
        <h3>最新评论</h3>
        ${whhCommentsHtml}
      </section>

      <section class="whh_detail_card">
        <h3>相关推荐</h3>
        <div class="wang_comic_list">
          ${data.related.map(whhComicCard).join('') || '<p class="whh_empty">暂无相关推荐</p>'}
        </div>
      </section>
    `;

    const favBtn = document.getElementById('whh_fav_btn');
    if (favBtn) {
      favBtn.onclick = function () {
        const whhNow = whhToggleFav();
        this.innerText = whhNow ? '已收藏' : '收藏漫画';
        this.className = 'whh_btn' + (whhNow ? '' : ' whh_btn--ghost');
      };
    }

    const form = document.getElementById('whh_comment_form');
    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const whhContent = document.getElementById('whh_comment_content').value.trim();
        const whhRating = document.getElementById('whh_comment_rating').value;
        const whhTip = document.getElementById('whh_comment_tip');
        if (!whhContent) {
          whhTip.innerText = '评论内容不能为空';
          return;
        }
        whhTip.innerText = '';
        try {
          await whhRequest(`/comics/${whhId}/comments`, {
            method: 'POST',
            body: JSON.stringify({ content: whhContent, rating: Number(whhRating) })
          });
          whhLoad();
        } catch (err) {
          whhTip.innerText = err.message;
        }
      });
    }
  }

  function whhLoad() {
    whhRequest(`/comics/${whhId}`)
      .then(data => whhRender(data))
      .catch(err => {
        whhRoot.innerHTML = `<p class="whh_empty">详情加载失败：${whhEscape(err.message)}<br><a href="./index.html">返回首页</a></p>`;
      });
  }

  if (!whhId) {
    whhRoot.innerHTML = '<p class="whh_empty">缺少漫画 id，请从列表进入详情页<br><a href="./index.html">返回首页</a></p>';
    return;
  }
  whhLoad();
})();
