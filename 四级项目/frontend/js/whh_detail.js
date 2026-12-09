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

  // 功能：判断当前漫画是否已被本地收藏
  function whhIsFav() {
    try {
      return JSON.parse(localStorage.getItem(whhFavKey) || '[]').includes(whhId);
    } catch (err) {
      return false;
    }
  }

  // 功能：切换当前漫画收藏状态并写回本地存储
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

  // 功能：把接口时间字符串裁剪为年月日时分格式
  function whhFormatDate(value) {
    if (!value) return '';
    return String(value).replace('T', ' ').slice(0, 16);
  }

  // 功能：根据详情数据拼装页面结构并绑定交互事件
  function whhRender(data) {
    const whhComic = data.comic;
    const whhLogged = !!localStorage.getItem('whh_token');
    const whhFav = whhIsFav();
    const whhTags = String(whhComic.tags || '').split('/').map(tag => tag.trim()).filter(Boolean);
    const whhComments = data.comments || [];
    const whhScore = whhComments.length
      ? (whhComments.reduce((sum, item) => sum + Number(item.rating || 0), 0) / whhComments.length).toFixed(1)
      : '9.9';
    const whhHashTags = whhTags.map(tag => `<span class="whh_dt_hash">#${whhEscape(tag)}#</span>`).join(' ');

    const whhCommentsHtml = whhComments.length
      ? whhComments.map(item => `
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

    const whhFormHtml = whhLogged ? `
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
    ` : `<p class="whh_comment_login_tip">登录后才能发表评论，<a href="./login.html?redirect=${encodeURIComponent('4.comic_detail.html?id=' + whhId)}">去登录</a></p>`;

    // 章节列表：图片统一使用当前漫画的封面图
    const whhChapterNames = ['序章', '初遇', '心动', '日常', '转折', '重逢', '约定', '新的开始'];
    const whhChapterDates = ['2026-11-28', '2026-11-21', '2026-11-14', '2026-11-07', '2026-10-31', '2026-10-24', '2026-10-17', '2026-10-10'];
    const whhChaptersHtml = whhChapterNames.map((name, index) => `
      <div class="whh_dt_chapter">
        <span class="whh_dt_chapter_img_wrap">
          <img class="whh_dt_chapter_img" src="${whhEscape(whhComic.cover)}" alt="${whhEscape(whhComic.title)} 第${index + 1}话">
          <span class="whh_dt_chapter_no">${index + 1}</span>
        </span>
        <span class="whh_dt_chapter_name${index === 0 ? ' active' : ''}">${index + 1} - ${name}</span>
        <span class="whh_dt_chapter_meta">${whhChapterDates[index]} · 👍 ${whhViews(Math.max(10000, (whhComic.likes || 0) - index * 30000))}</span>
      </div>
    `).join('');

    whhRoot.innerHTML = `
      <section class="whh_dt_hero">
        <img class="whh_dt_hero_img" src="${whhEscape(whhComic.cover)}" alt="${whhEscape(whhComic.title)}">
        <div class="whh_dt_hero_mask"></div>
        <button type="button" class="whh_dt_back" id="wang_back_detail" aria-label="返回">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </section>

      <section class="whh_dt_sheet">
        <div class="whh_dt_title_row">
          <h2 class="whh_dt_title">${whhEscape(whhComic.title)}</h2>
          <div class="whh_dt_score">
            <b>${whhScore}</b>
            <span class="whh_dt_stars">★★★★★</span>
            <small>${whhComments.length}人评分</small>
          </div>
        </div>
        <div class="whh_dt_stats">
          <span class="whh_dt_top">巅峰TOP10</span>
          <span>${whhComments.length} 讨论数</span>
          <span>${whhViews(whhComic.views)} 人气</span>
        </div>
        <p class="whh_dt_desc" id="whh_dt_desc">${whhHashTags} ${whhEscape(whhComic.description || '暂无简介')}</p>
        <button type="button" class="whh_dt_expand" id="whh_dt_expand">展开 ∨</button>
        <div class="whh_dt_author">
          <span>作者：</span>
          <span class="whh_dt_avatar">${whhEscape(String(whhComic.author || '?').charAt(0))}</span>
          <b>${whhEscape(whhComic.author)}</b>
        </div>
      </section>

      <section class="whh_dt_section">
        <div class="whh_dt_section_head">
          <h3>${whhComic.status === 'completed' ? '已完结' : '连载中'}</h3>
          <span class="whh_dt_more">已更${whhChapterNames.length}话</span>
        </div>
        <div class="whh_dt_chapters">${whhChaptersHtml}</div>
      </section>

      <section class="whh_dt_promos">
        <div class="whh_dt_promo">
          <span class="whh_dt_promo_tag">C位推荐</span>
          <p>投出星光礼物即可推荐漫画到首页</p>
          <span class="whh_dt_promo_arrow">抢占C位</span>
        </div>
        <div class="whh_dt_promo whh_dt_promo--v">
          <span class="whh_dt_promo_tag">本周月票榜</span>
          <p>为你喜欢的作品投喂月票</p>
          <span class="whh_dt_promo_arrow">我要投喂</span>
        </div>
      </section>

      <section class="whh_dt_section" id="whh_dt_discuss">
        <div class="whh_dt_section_head">
          <h3>#${whhEscape(whhComic.title)}</h3>
          <span class="whh_dt_more">和 ${whhComments.length} 人一起讨论 ›</span>
        </div>
        <div class="whh_dt_card">
          <h4 class="whh_dt_card_title">发表评论</h4>
          ${whhFormHtml}
        </div>
        <div class="whh_dt_card">
          <h4 class="whh_dt_card_title">最新评论</h4>
          ${whhCommentsHtml}
        </div>
      </section>

      <div class="whh_dt_actionbar">
        <button type="button" class="whh_dt_action" id="whh_dt_comment_jump">
          <span class="whh_dt_action_icon">◎</span>
          <span>圈子</span>
        </button>
        <button type="button" class="whh_dt_action" id="whh_fav_btn">
          <span class="whh_dt_action_icon" id="whh_fav_icon">${whhFav ? '★' : '☆'}</span>
          <span id="whh_fav_text">${whhFav ? '已收藏' : '收藏'}</span>
        </button>
        <div class="whh_dt_action_rank">
          <b>未上榜</b>
          <small>火花值排名</small>
        </div>
      </div>
    `;

    const backBtn = document.getElementById('wang_back_detail');
    if (backBtn) {
      backBtn.onclick = function () {
        if (history.length > 1) history.back();
        else location.href = './index.html';
      };
    }

    const favBtn = document.getElementById('whh_fav_btn');
    const favIcon = document.getElementById('whh_fav_icon');
    const favText = document.getElementById('whh_fav_text');
    if (favBtn) {
      favBtn.onclick = function () {
        const whhNow = whhToggleFav();
        if (favIcon) favIcon.innerText = whhNow ? '★' : '☆';
        if (favText) favText.innerText = whhNow ? '已收藏' : '收藏';
      };
    }

    const expandBtn = document.getElementById('whh_dt_expand');
    const desc = document.getElementById('whh_dt_desc');
    if (expandBtn && desc) {
      expandBtn.onclick = function () {
        const expanded = desc.classList.toggle('expanded');
        expandBtn.innerText = expanded ? '收起 ∧' : '展开 ∨';
      };
    }

    const jumpBtn = document.getElementById('whh_dt_comment_jump');
    const discuss = document.getElementById('whh_dt_discuss');
    if (jumpBtn && discuss) {
      jumpBtn.onclick = function () {
        discuss.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // 功能：请求漫画详情接口并把结果交给渲染函数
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
