/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 公共脚本：轮播、返回顶部、首页推荐、分类筛选、排行榜、搜索、我的、AI 悬浮球
 */
window.onload = function () {
  // ========= 1、首页轮播图 =========
  const bannerList = document.querySelector('.wang_banner_list');
  const dots = document.querySelectorAll('.wang_dot');
  let bannerIndex = 0;
  const totalBanner = 3;
  let bannerTimer;

  function setBanner(idx) {
    bannerIndex = idx;
    if (bannerList) bannerList.style.transform = `translateX(-${bannerIndex * 100}%)`;
    dots.forEach(d => d.classList.remove('active'));
    if (dots[bannerIndex]) dots[bannerIndex].classList.add('active');
  }
  function autoBanner() {
    bannerTimer = setInterval(() => {
      bannerIndex = (bannerIndex + 1) % totalBanner;
      setBanner(bannerIndex);
    }, 3000);
  }
  if (bannerList) {
    autoBanner();
    bannerList.addEventListener('touchstart', () => clearInterval(bannerTimer));
    bannerList.addEventListener('touchend', () => autoBanner());
  }
  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      clearInterval(bannerTimer);
      setBanner(index);
      autoBanner();
    });
  });

  // ========= 2、返回顶部 =========
  const backTopBtn = document.getElementById('wang_backtop');
  if (backTopBtn) {
    window.addEventListener('scroll', function () {
      backTopBtn.style.display = window.scrollY > 200 ? 'block' : 'none';
    });
    backTopBtn.onclick = function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }

  // ========= 3、顶部搜索跳转 =========
  const searchBtn = document.getElementById('wang_search_btn');
  const searchEntry = document.getElementById('wang_search_entry');
  if (searchBtn) searchBtn.onclick = () => location.href = './6.%20search.html';
  if (searchEntry) searchEntry.onclick = (e) => {
    e.preventDefault();
    location.href = './6.%20search.html';
  };

  // ========= 4、首页榜单精选：接口加载 =========
  const homeList = document.getElementById('wang_home_comics');
  if (homeList) {
    whhRequest('/comics?page=1&size=6&sort=hot')
      .then(data => {
        homeList.innerHTML = data.list.map(item => `
          <div class="wang_rank_card" onclick="location.href='./4.comic_detail.html?id=${item.id}'">
            <div class="wang_rank_card_img">
              <img src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
            </div>
            <div class="wang_rank_card_text">
              <p class="wang_rank_card_name">${whhEscape(item.title)}</p>
              <p class="wang_rank_card_desc">${whhEscape(item.description || item.tags)}</p>
            </div>
          </div>
        `).join('');
      })
      .catch(err => console.error('[首页推荐加载失败]', err.message));
  }

  // ========= 5、分类页：分类标签 + 分类漫画筛选 =========
  const categoryList = document.getElementById('wang_category_list');
  if (categoryList) {
    let currentCategory = 0;
    let currentPage = 1;

    function loadCategoryComics(page) {
      currentPage = page || 1;
      const query = `/comics?page=${currentPage}&size=6${currentCategory ? '&categoryId=' + currentCategory : ''}`;
      const box = document.getElementById('wang_category_comics');
      const pager = document.getElementById('wang_category_pager');
      whhRequest(query)
        .then(data => {
          box.innerHTML = data.list.length
            ? data.list.map(whhComicCard).join('')
            : '<p class="whh_empty">该分类下暂无漫画</p>';
          whhRenderPager(pager, data.page, data.total, data.size, loadCategoryComics);
        })
        .catch(err => {
          box.innerHTML = '<p class="whh_empty">加载失败：' + whhEscape(err.message) + '</p>';
        });
    }

    whhRequest('/categories')
      .then(list => {
        let html = `<div class="wang_category_item active" data-id="0"><div>📚</div><div>全部</div></div>`;
        html += list.map(item => `
          <div class="wang_category_item" data-id="${item.id}">
            <div>${item.icon}</div>
            <div>${item.name}</div>
          </div>
        `).join('');
        categoryList.innerHTML = html;
        categoryList.querySelectorAll('.wang_category_item').forEach(item => {
          item.onclick = function () {
            categoryList.querySelectorAll('.wang_category_item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            currentCategory = Number(this.dataset.id) || 0;
            loadCategoryComics(1);
          };
        });
      })
      .catch(err => console.error('[分类加载失败]', err.message));

    loadCategoryComics(1);
  }

  // ========= 6、排行榜：接口加载 + tab 切换 =========
  const rankList = document.getElementById('wang_rank_list');
  if (rankList) {
    let rankSort = 'hot';

    function loadRank() {
      whhRequest(`/comics?page=1&size=10&sort=${rankSort}`)
        .then(data => {
          const list = data.list;
          // 前三名颁奖台
          [1, 2, 3].forEach(rank => {
            const item = list[rank - 1];
            const nameEl = document.getElementById('podium_name_' + rank);
            const tagEl = document.getElementById('podium_tag_' + rank);
            const imgEl = document.getElementById('podium_img_' + rank);
            if (!item) return;
            if (nameEl) nameEl.innerText = item.title;
            if (tagEl) tagEl.innerText = item.categoryName + ' · ' + whhViews(item.views) + '人气';
            if (imgEl) {
              imgEl.src = item.cover;
              imgEl.alt = item.title;
            }
          });
          // 4~10 名
          rankList.innerHTML = list.slice(3).map((item, index) => `
            <div class="wang_rank_item" onclick="location.href='./4.comic_detail.html?id=${item.id}'">
              <div class="wang_rank_num">${index + 4}</div>
              <img src="${whhEscape(item.cover)}" class="wang_rank_item_img" alt="${whhEscape(item.title)}">
              <div class="wang_rank_info">
                <div class="wang_rank_title">${whhEscape(item.title)}</div>
                <div class="wang_rank_tag">${whhEscape(item.tags)}</div>
                <div class="wang_rank_view">阅读：${whhViews(item.views)}</div>
              </div>
            </div>
          `).join('');
        })
        .catch(err => {
          rankList.innerHTML = '<p class="whh_empty">排行榜加载失败：' + whhEscape(err.message) + '</p>';
        });
    }

    const rankTabs = document.querySelectorAll('.wang_rank_tab_item');
    rankTabs.forEach((tab, index) => {
      tab.onclick = function () {
        rankTabs.forEach(t => t.classList.remove('wang_rank_tab_active'));
        this.classList.add('wang_rank_tab_active');
        rankSort = ['hot', 'new', 'like'][index] || 'hot';
        loadRank();
      };
    });
    loadRank();
  }

  // ========= 7、搜索页：关键词 + 历史记录 =========
  const searchInput = document.getElementById('wang_search_input');
  if (searchInput) {
    const historyKey = 'whh_search_history';
    const resultBox = document.getElementById('wang_search_results');
    const pagerBox = document.getElementById('wang_search_pager');
    const historyBox = document.getElementById('wang_history_list');

    function readHistory() {
      try {
        return JSON.parse(localStorage.getItem(historyKey) || '[]');
      } catch (err) {
        return [];
      }
    }
    function saveHistory(kw) {
      let list = readHistory().filter(item => item !== kw);
      list.unshift(kw);
      list = list.slice(0, 8);
      localStorage.setItem(historyKey, JSON.stringify(list));
      renderHistory();
    }
    function renderHistory() {
      if (!historyBox) return;
      const list = readHistory();
      historyBox.innerHTML = list.length
        ? list.map(kw => `<div class="history_item" data-kw="${whhEscape(kw)}">${whhEscape(kw)}</div>`).join('')
        : '<p class="whh_empty">暂无搜索历史</p>';
      historyBox.querySelectorAll('.history_item').forEach(item => {
        item.onclick = () => {
          searchInput.value = item.dataset.kw;
          doSearch(item.dataset.kw, 1);
        };
      });
    }

    function doSearch(kw, page) {
      if (!kw) return;
      const url = `/search?kw=${encodeURIComponent(kw)}&page=${page || 1}&size=8`;
      whhRequest(url)
        .then(data => {
          resultBox.innerHTML = data.list.length
            ? data.list.map(item => `
              <div class="comic_card" data-id="${item.id}" onclick="location.href='./4.comic_detail.html?id=${item.id}'">
                <img class="card_img" src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
                <p class="card_text">${whhEscape(item.title)}</p>
                <div class="card_bottom">
                  <span>${whhEscape(item.author)}</span>
                  <span>❤️ ${whhViews(item.likes)}</span>
                </div>
              </div>
            `).join('')
            : '<p class="whh_empty">没有找到相关漫画，换个关键词试试</p>';
          whhRenderPager(pagerBox, data.page, data.total, data.size, p => doSearch(kw, p));
        })
        .catch(err => {
          resultBox.innerHTML = '<p class="whh_empty">搜索失败：' + whhEscape(err.message) + '</p>';
        });
    }

    const kwParam = new URLSearchParams(location.search).get('kw') || '';
    if (kwParam) {
      searchInput.value = kwParam;
      doSearch(kwParam, 1);
    } else {
      resultBox.innerHTML = '<p class="whh_empty">输入关键词，搜索你想看的漫画</p>';
    }
    renderHistory();

    const submitBtn = document.getElementById('wang_search_submit');
    if (submitBtn) {
      submitBtn.onclick = function () {
        const kw = searchInput.value.trim();
        if (!kw) {
          alert('请输入漫画名称');
          return;
        }
        saveHistory(kw);
        history.replaceState(null, '', './6.%20search.html?kw=' + encodeURIComponent(kw));
        doSearch(kw, 1);
      };
    }
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && submitBtn) submitBtn.click();
    });

    const clearBtn = document.querySelector('.del_icon');
    if (clearBtn) {
      clearBtn.onclick = function () {
        localStorage.removeItem(historyKey);
        renderHistory();
      };
    }
  }

  // ========= 8、我的页面：登录态展示 =========
  const mineAuth = document.getElementById('whh_mine_auth');
  if (mineAuth) {
    const user = whhGetUser();
    const mineName = document.getElementById('whh_mine_name');
    const mineRole = document.getElementById('whh_mine_role');
    const mineAccount = document.getElementById('whh_mine_account');
    const mineAvatar = document.getElementById('whh_mine_avatar');

    if (user && localStorage.getItem(whhTokenKey)) {
      // 顶部占位账号替换为当前登录用户
      if (mineName) mineName.innerText = user.nickname || user.username;
      if (mineRole) mineRole.innerText = user.role === 'admin' ? '管理员' : '普通用户';
      if (mineAccount) mineAccount.innerText = '@' + user.username;
      if (mineAvatar && user.avatar) mineAvatar.style.backgroundImage = `url('${user.avatar}')`;

      mineAuth.innerHTML = `
        <div class="whh_mine_actions">
          ${user.role === 'admin' ? '<a class="whh_btn" href="./8.%20admin.html">进入后台管理</a>' : ''}
          <button class="whh_btn whh_btn--ghost" id="whh_logout_btn">退出登录</button>
        </div>
      `;
      const logoutBtn = document.getElementById('whh_logout_btn');
      if (logoutBtn) {
        logoutBtn.onclick = function () {
          whhClearAuth();
          location.reload();
        };
      }
    } else {
      mineAuth.innerHTML = `
        <div class="whh_mine_guest">
          <p>登录后可同步收藏、评论与阅读记录</p>
          <a class="whh_btn" href="./login.html">登录</a>
          <a class="whh_btn whh_btn--ghost" href="./register.html">注册</a>
        </div>
      `;
    }
  }
};

// ========= 9、右下角 AI 助手悬浮球（点击展开 AI 功能入口） =========
(function wang_ai_mountFab() {
  var path = decodeURIComponent(location.pathname);
  if (/9\.\s?ai\.html$/i.test(path) || /ai-service\.html$/i.test(path)) return;
  if (document.querySelector('.wang_ai_fab')) return;

  var a = document.createElement('a');
  a.className = 'wang_ai_fab';
  a.href = './ai-service.html';
  a.setAttribute('aria-label', 'AI 助手');
  a.setAttribute('aria-expanded', 'false');
  a.innerHTML = 'AI<br>助手';

  var menu = document.createElement('div');
  menu.className = 'whh_ai_menu';
  menu.innerHTML = [
    '<a class="whh_ai_menu_item" href="./ai-service.html">🤖 AI 客服</a>',
    '<a class="whh_ai_menu_item" href="./chat.html">💬 智能聊天</a>',
    '<a class="whh_ai_menu_item" href="./kb.html">📚 知识库</a>',
    '<a class="whh_ai_menu_item" href="./media.html">🖼️ 多模态</a>',
    '<a class="whh_ai_menu_item" href="./comment.html">🔍 评论分析</a>'
  ].join('');

  a.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    var open = menu.classList.toggle('open');
    a.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  menu.addEventListener('click', function (e) {
    e.stopPropagation();
  });
  document.addEventListener('click', function () {
    menu.classList.remove('open');
    a.setAttribute('aria-expanded', 'false');
  });

  document.body.appendChild(menu);
  document.body.appendChild(a);
})();

// ========= 10、首页轮播图下方 5 个圆形入口：从数据库接口加载 =========
(function wang_loadQuickEntries() {
  var box = document.getElementById('wang_quick_entry');
  if (!box || typeof whhRequest !== 'function') return;
  whhRequest('/quick-entries').then(function (list) {
    if (!Array.isArray(list) || !list.length) return;
    var esc = typeof whhEscape === 'function' ? whhEscape : function (v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };
    box.innerHTML = list.map(function (item) {
      return '<a href="' + esc(item.link) + '" class="wang_quick_item">' +
        '<img class="wang_quick_img" src="' + esc(item.image) + '" alt="' + esc(item.label) + '">' +
        '<span class="wang_quick_label">' + esc(item.label) + '</span>' +
        '</a>';
    }).join('');
    console.log('[首页快捷入口] 已从数据库加载 ' + list.length + ' 条', list);
  }).catch(function (err) {
    console.error('[首页快捷入口] 加载失败，保留默认图片', err);
  });
})();
