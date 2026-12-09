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

  // 功能：切换到指定索引的轮播图并同步圆点高亮
  function setBanner(idx) {
    bannerIndex = idx;
    if (bannerList) bannerList.style.transform = `translateX(-${bannerIndex * 100}%)`;
    dots.forEach(d => d.classList.remove('active'));
    if (dots[bannerIndex]) dots[bannerIndex].classList.add('active');
  }
  // 功能：启动定时器让首页轮播图每三秒自动切换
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

  // ========= 5、分类页：题材筛选 + 排序 + 标签 + 3 列网格 =========
  const categoryList = document.getElementById('wang_category_list');
  if (categoryList) {
    const comicBox = document.getElementById('wang_category_comics');
    const tagsBox = document.getElementById('whh_cat_tags');
    const expandBtn = document.getElementById('whh_cat_expand');
    const backBtn = document.getElementById('whh_cat_back');
    let currentCategory = 0;
    let currentSort = 'hot';
    let currentTag = '';
    let allComics = [];

    // 功能：按当前选中标签筛选并渲染分类页漫画网格
    function renderComics() {
      const list = currentTag
        ? allComics.filter(item => String(item.tags || '').indexOf(currentTag) > -1)
        : allComics;
      comicBox.innerHTML = list.length
        ? list.map(item => `
          <a class="whh_cat_card" href="./4.comic_detail.html?id=${item.id}">
            <img class="whh_cat_cover" src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
            <p class="whh_cat_name">${whhEscape(item.title)}</p>
          </a>
        `).join('')
        : '<p class="whh_empty">该分类下暂无漫画</p>';
    }

    // 功能：汇总全部漫画标签并渲染可点击的筛选标签
    function renderTags() {
      const tags = [];
      allComics.forEach(item => {
        String(item.tags || '').split('/').forEach(tag => {
          const name = tag.trim();
          if (name && tags.indexOf(name) === -1) tags.push(name);
        });
      });
      tagsBox.innerHTML = tags.slice(0, 18).map(tag =>
        `<span class="whh_cat_tag${tag === currentTag ? ' active' : ''}" data-tag="${whhEscape(tag)}">${whhEscape(tag)}</span>`
      ).join('');
      tagsBox.querySelectorAll('.whh_cat_tag').forEach(el => {
        el.onclick = function () {
          currentTag = currentTag === this.dataset.tag ? '' : this.dataset.tag;
          tagsBox.querySelectorAll('.whh_cat_tag').forEach(i => {
            i.classList.toggle('active', i.dataset.tag === currentTag);
          });
          renderComics();
        };
      });
    }

    // 功能：按分类与排序请求接口并刷新分类页列表
    function loadComics() {
      const query = `/comics?page=1&size=30&sort=${currentSort}${currentCategory ? '&categoryId=' + currentCategory : ''}`;
      whhRequest(query)
        .then(data => {
          allComics = data.list || [];
          currentTag = '';
          renderComics();
          renderTags();
          console.log('[分类页] 已加载 ' + allComics.length + ' 部漫画');
        })
        .catch(err => {
          comicBox.innerHTML = '<p class="whh_empty">加载失败：' + whhEscape(err.message) + '</p>';
          console.error('[分类漫画加载失败]', err);
        });
    }

    whhRequest('/categories')
      .then(list => {
        let html = '<div class="whh_cat_filter active" data-id="0">全部</div>';
        html += list.map(item =>
          `<div class="whh_cat_filter" data-id="${item.id}">${whhEscape(item.name)}</div>`
        ).join('');
        categoryList.innerHTML = html;
        categoryList.querySelectorAll('.whh_cat_filter').forEach(item => {
          item.onclick = function () {
            categoryList.querySelectorAll('.whh_cat_filter').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            currentCategory = Number(this.dataset.id) || 0;
            loadComics();
          };
        });
      })
      .catch(err => console.error('[分类加载失败]', err));

    document.querySelectorAll('.whh_cat_sort').forEach(btn => {
      btn.onclick = function () {
        document.querySelectorAll('.whh_cat_sort').forEach(i => i.classList.remove('active'));
        this.classList.add('active');
        currentSort = this.dataset.sort;
        loadComics();
      };
    });

    if (expandBtn) {
      expandBtn.onclick = function () {
        const expanded = tagsBox.classList.toggle('expanded');
        expandBtn.innerHTML = expanded ? '收起 <span>▴</span>' : '展开 <span>▾</span>';
      };
    }

    if (backBtn) {
      backBtn.onclick = function () {
        if (history.length > 1) history.back();
        else location.href = './index.html';
      };
    }

    loadComics();
  }

  // ========= 6、排行榜：左侧分类 + 日 / 周 / 月榜 + 榜一背景 =========
  const rankList = document.getElementById('wang_rank_list');
  if (rankList) {
    const rankSide = document.getElementById('whh_rank_side');
    const rankTitle = document.getElementById('whh_rank_title');
    const heroImg = document.getElementById('whh_rank_hero_img');
    const heroName = document.getElementById('whh_rank_hero_name');
    const rankBack = document.getElementById('whh_rank_back');
    const rankNames = ['热度榜', '畅销榜', '新作榜', '月票榜', '漫剧榜', '星推榜', '女生榜', '男生榜', '免费榜'];
    let rankComics = [];
    let rankCategory = 0;
    let rankPeriod = 0;

    // 用不同起始位置轮换，保证每个榜的榜一不同，日 / 周 / 月榜排名也不同
    function buildRankList() {
      const base = rankComics.slice().sort((a, b) => (b.views || 0) - (a.views || 0));
      if (!base.length) return [];
      // 功能：按分类与榜单周期计算排名起始偏移量
      const offset = (rankCategory + rankPeriod * 3) % base.length;
      return base.slice(offset).concat(base.slice(0, offset));
    }

    // 功能：渲染排行榜左侧分类列表并绑定切换事件
    function renderRankSide() {
      rankSide.innerHTML = rankNames.map((name, index) =>
        `<div class="whh_rank_side_item${index === rankCategory ? ' active' : ''}" data-index="${index}">${name}</div>`
      ).join('');
      rankSide.querySelectorAll('.whh_rank_side_item').forEach(item => {
        item.onclick = function () {
          rankCategory = Number(this.dataset.index) || 0;
          renderRankSide();
          renderRankList();
        };
      });
    }

    // 功能：渲染当前榜单的榜一背景与完整排名列表
    function renderRankList() {
      const list = buildRankList();
      const first = list[0];
      rankTitle.textContent = '- ' + rankNames[rankCategory] + ' -';
      if (first) {
        heroImg.src = first.cover;
        heroImg.alt = first.title;
        heroName.textContent = first.title;
      }
      rankList.innerHTML = list.length ? list.map((item, index) => {
        const no = index + 1;
        const noClass = no <= 3 ? ' whh_rank_badge--' + no : '';
        const heat = Math.max(120, 5200 - index * 190 - rankCategory * 23 + rankPeriod * 80);
        const up = [2, 6, 9].indexOf(no) > -1
          ? `<span class="whh_rank_up">↑${(no % 4) + 3}</span>`
          : '';
        const tags = String(item.tags || '').split('/').map(tag => tag.trim()).filter(Boolean).slice(0, 2).join(' ');
        return `
          <a class="whh_rank_row" href="./4.comic_detail.html?id=${item.id}">
            <span class="whh_rank_cover_wrap">
              <span class="whh_rank_badge${noClass}">${no}</span>
              <img class="whh_rank_cover" src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
            </span>
            <span class="whh_rank_meta">
              <span class="whh_rank_name">${whhEscape(item.title)} -</span>
              <span class="whh_rank_tags">${whhEscape(tags)}</span>
              <span class="whh_rank_desc">${whhEscape(item.description || '热门漫画，值得一看')}</span>
            </span>
            <span class="whh_rank_heat">${up}<strong>${heat}</strong><small>热度值</small></span>
          </a>`;
      }).join('') : '<p class="whh_empty">暂无榜单数据</p>';
      console.log('[排行榜] ' + rankNames[rankCategory] + ' / ' + ['日榜', '周榜', '月榜'][rankPeriod] + '，榜一：' + (first ? first.title : '无'));
    }

    document.querySelectorAll('.whh_rank_period').forEach(btn => {
      btn.onclick = function () {
        document.querySelectorAll('.whh_rank_period').forEach(item => item.classList.remove('active'));
        this.classList.add('active');
        rankPeriod = Number(this.dataset.period) || 0;
        renderRankList();
      };
    });

    if (rankBack) {
      rankBack.onclick = function () {
        if (history.length > 1) history.back();
        else location.href = './index.html';
      };
    }

    whhRequest('/comics?page=1&size=30&sort=hot')
      .then(data => {
        rankComics = data.list || [];
        renderRankSide();
        renderRankList();
      })
      .catch(err => {
        rankList.innerHTML = '<p class="whh_empty">排行榜加载失败：' + whhEscape(err.message) + '</p>';
        console.error('[排行榜加载失败]', err);
      });
  }

  // ========= 7、搜索页：搜索发现 + 搜索榜 / 热度榜 + 搜索结果 =========
  const searchInput = document.getElementById('wang_search_input');
  if (searchInput) {
    const resultBox = document.getElementById('wang_search_results');
    const pagerBox = document.getElementById('wang_search_pager');
    const discoverBox = document.getElementById('whh_search_discover');
    const boardsBox = document.getElementById('whh_search_boards');
    const resultSection = document.getElementById('whh_search_result');
    const chipsBox = document.getElementById('whh_search_chips');
    const rankBox = document.getElementById('whh_search_rank');
    const hotBox = document.getElementById('whh_search_hot');
    const historyBlock = document.getElementById('whh_search_history_block');
    const historyBox = document.getElementById('whh_search_history');
    const historyClear = document.getElementById('whh_search_history_clear');
    const suggestBox = document.getElementById('whh_search_suggest');
    const inputWrap = document.querySelector('.whh_search_input_wrap');
    const scrollbar = document.getElementById('whh_search_scrollbar');
    const scrollThumb = document.getElementById('whh_search_scrollthumb');

    // 搜索记录
    const historyKey = 'whh_search_history';
    // 功能：从本地存储读取搜索历史关键词数组
    function readHistory() {
      try {
        return JSON.parse(localStorage.getItem(historyKey) || '[]');
      } catch (err) {
        return [];
      }
    }
    // 功能：把搜索关键词去重后存入历史并限制十条
    function saveHistory(kw) {
      let list = readHistory().filter(item => item !== kw);
      list.unshift(kw);
      list = list.slice(0, 10);
      localStorage.setItem(historyKey, JSON.stringify(list));
      renderHistory();
    }
    // 功能：渲染搜索历史标签并绑定点击再次搜索
    function renderHistory() {
      if (!historyBlock || !historyBox) return;
      const list = readHistory();
      historyBlock.style.display = list.length ? '' : 'none';
      historyBox.innerHTML = list.map(kw =>
        `<span class="whh_search_history_item" data-kw="${whhEscape(kw)}">${whhEscape(kw)}</span>`
      ).join('');
      historyBox.querySelectorAll('.whh_search_history_item').forEach(item => {
        item.onclick = function () {
          searchInput.value = item.dataset.kw;
          doSearch(item.dataset.kw, 1);
        };
      });
    }
    if (historyClear) {
      historyClear.onclick = function () {
        localStorage.removeItem(historyKey);
        renderHistory();
      };
    }

    // 搜索框下方的半透明联想词条
    let suggestTimer = null;
    // 功能：关闭搜索联想下拉框并清空其中内容
    function hideSuggest() {
      if (!suggestBox) return;
      suggestBox.classList.remove('open');
      suggestBox.innerHTML = '';
    }
    // 功能：渲染搜索联想词条列表并绑定选中搜索
    function renderSuggest(list) {
      if (!suggestBox) return;
      if (!list.length) {
        suggestBox.innerHTML = '<div class="whh_search_empty">没有相关漫画词条</div>';
        suggestBox.classList.add('open');
        return;
      }
      suggestBox.innerHTML = list.slice(0, 8).map(item => `
        <div class="whh_search_suggest_item" data-kw="${whhEscape(item.title)}">
          <span class="whh_search_suggest_title">${whhEscape(item.title)}</span>
          <span>${whhEscape(item.author)}</span>
        </div>
      `).join('');
      suggestBox.classList.add('open');
      suggestBox.querySelectorAll('.whh_search_suggest_item').forEach(item => {
        item.onclick = function () {
          searchInput.value = item.dataset.kw;
          hideSuggest();
          doSearch(item.dataset.kw, 1);
        };
      });
    }
    // 功能：按关键词请求联想词条数据并渲染下拉框
    function requestSuggest(kw) {
      whhRequest('/comics?page=1&size=8&kw=' + encodeURIComponent(kw))
        .then(data => renderSuggest(data.list || []))
        .catch(err => {
          console.error('[联想词条加载失败]', err);
          hideSuggest();
        });
    }
    searchInput.addEventListener('input', function () {
      const kw = this.value.trim();
      clearTimeout(suggestTimer);
      if (!kw) {
        hideSuggest();
        return;
      }
      suggestTimer = setTimeout(() => requestSuggest(kw), 250);
    });
    searchInput.addEventListener('focus', function () {
      const kw = this.value.trim();
      if (kw) requestSuggest(kw);
    });
    document.addEventListener('click', function (e) {
      if (inputWrap && !inputWrap.contains(e.target)) hideSuggest();
    });

    // 功能：截取漫画前两个标签拼接成展示文字
    function whhSearchTags(tags) {
      return String(tags || '').split('/').map(t => t.trim()).filter(Boolean).slice(0, 2).join(' ');
    }

    // 功能：渲染搜索页榜单条目并标注前三名序号
    function renderRank(box, list) {
      box.innerHTML = list.map((item, index) => {
        const no = index + 1;
        const noClass = no <= 3 ? ' whh_rank_no--' + no : '';
        const up = [5, 10, 13, 14].indexOf(no) > -1 ? '<span class="whh_rank_up">↑</span>' : '';
        return `
          <a class="whh_rank_item" href="./4.comic_detail.html?id=${item.id}">
            <span class="whh_rank_no${noClass}">${no}</span>${up}
            <img class="whh_rank_cover" src="${whhEscape(item.cover)}" alt="${whhEscape(item.title)}">
            <span class="whh_rank_info">
              <span class="whh_rank_name">${whhEscape(item.title)}</span>
              <span class="whh_rank_tags">${whhEscape(whhSearchTags(item.tags))}</span>
            </span>
          </a>`;
      }).join('');
    }

    // 数据不足 14 条时循环补齐，允许重复
    function fillRank(base, total) {
      const list = [];
      if (!base.length) return list;
      for (let i = 0; i < total; i++) list.push(base[i % base.length]);
      return list;
    }

    // 功能：请求搜索榜与热度榜数据并填充两栏榜单
    function loadBoards() {
      Promise.all([
        whhRequest('/comics?page=1&size=12&sort=hot'),
        whhRequest('/comics?page=1&size=12&sort=like')
      ]).then(([hot, like]) => {
        renderRank(rankBox, fillRank(hot.list || [], 22));
        renderRank(hotBox, fillRank(like.list || [], 22));
        setTimeout(updateScrollThumb, 60);
        console.log('[搜索榜] 已加载 ' + (hot.list || []).length + ' 条，[热度榜] ' + (like.list || []).length + ' 条');
      }).catch(err => {
        rankBox.innerHTML = '<p class="whh_empty">加载失败</p>';
        hotBox.innerHTML = '<p class="whh_empty">加载失败</p>';
        console.error('[搜索榜加载失败]', err);
      });
    }

    // 功能：加载分类名称作为搜索发现的快捷词条
    function loadChips() {
      whhRequest('/categories').then(list => {
        chipsBox.innerHTML = (list || []).slice(0, 6).map(item =>
          `<span class="whh_search_chip" data-kw="${whhEscape(item.name)}">${whhEscape(item.name)}</span>`
        ).join('');
        chipsBox.querySelectorAll('.whh_search_chip').forEach(chip => {
          chip.onclick = function () {
            searchInput.value = chip.dataset.kw;
            doSearch(chip.dataset.kw, 1);
          };
        });
      }).catch(err => console.error('[搜索发现加载失败]', err));
    }

    // 功能：切换搜索页的发现态与结果态显示
    function showSearchMode(on) {
      discoverBox.style.display = on ? 'none' : '';
      historyBlock.style.display = on ? 'none' : (readHistory().length ? '' : 'none');
      boardsBox.style.display = on ? 'none' : '';
      scrollbar.style.display = on ? 'none' : '';
      resultSection.style.display = on ? 'block' : 'none';
      if (!on) requestAnimationFrame(updateScrollThumb);
    }

    // 榜单横向滑动条：拖动滑块切换搜索榜 / 热度榜
    let whhDragging = false;
    let whhDragStartX = 0;
    let whhDragStartLeft = 0;

    // 功能：根据横向滚动位置刷新自定义滚动条滑块
    function updateScrollThumb() {
      if (!boardsBox || !scrollbar || !scrollThumb) return;
      const max = boardsBox.scrollWidth - boardsBox.clientWidth;
      if (max <= 0 || boardsBox.style.display === 'none') {
        scrollbar.style.visibility = 'hidden';
        return;
      }
      scrollbar.style.visibility = 'visible';
      const trackW = scrollbar.clientWidth;
      const thumbW = Math.max(38, trackW * boardsBox.clientWidth / boardsBox.scrollWidth);
      scrollThumb.style.width = thumbW + 'px';
      // 功能：按滚动比例计算滑块的水平偏移距离
      const left = (boardsBox.scrollLeft / max) * (trackW - thumbW);
      scrollThumb.style.transform = 'translateX(' + left + 'px)';
    }

    boardsBox.addEventListener('scroll', updateScrollThumb);
    window.addEventListener('resize', updateScrollThumb);

    if (scrollThumb) {
      scrollThumb.addEventListener('pointerdown', function (e) {
        whhDragging = true;
        whhDragStartX = e.clientX;
        whhDragStartLeft = boardsBox.scrollLeft;
        scrollThumb.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      document.addEventListener('pointermove', function (e) {
        if (!whhDragging) return;
        const trackW = scrollbar.clientWidth;
        const thumbW = scrollThumb.offsetWidth;
        const max = boardsBox.scrollWidth - boardsBox.clientWidth;
        boardsBox.scrollLeft = whhDragStartLeft + (e.clientX - whhDragStartX) / Math.max(1, trackW - thumbW) * max;
      });
      document.addEventListener('pointerup', function () {
        whhDragging = false;
      });
    }

    if (scrollbar) {
      scrollbar.addEventListener('click', function (e) {
        if (e.target === scrollThumb) return;
        const max = boardsBox.scrollWidth - boardsBox.clientWidth;
        if (max <= 0) return;
        const rect = scrollbar.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        boardsBox.scrollLeft = ratio * max;
      });
    }

    // 功能：按关键词与页码请求搜索并渲染结果与分页
    function doSearch(kw, page) {
      if (!kw) return;
      if (!page || page === 1) saveHistory(kw);
      hideSuggest();
      showSearchMode(true);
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

    const submitBtn = document.getElementById('wang_search_submit');
    if (submitBtn) {
      submitBtn.onclick = function () {
        const kw = searchInput.value.trim();
        if (!kw) {
          alert('请输入漫画名称');
          return;
        }
        history.replaceState(null, '', './6.%20search.html?kw=' + encodeURIComponent(kw));
        doSearch(kw, 1);
      };
    }
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && submitBtn) submitBtn.click();
    });

    const backBtn = document.getElementById('wang_back_search');
    if (backBtn) {
      backBtn.onclick = function () {
        if (history.length > 1) history.back();
        else location.href = './index.html';
      };
    }

    const kwParam = new URLSearchParams(location.search).get('kw') || '';
    renderHistory();
    if (kwParam) {
      searchInput.value = kwParam;
      doSearch(kwParam, 1);
    } else {
      showSearchMode(false);
      loadBoards();
      loadChips();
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
