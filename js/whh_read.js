/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-09 | 大模型：DeepSeek-V4.1-Flash
 *
 * 阅读页脚本：按 ?id= 从后端加载封面、标题、数据、标签、简介、作者、状态与章节
 */

// 功能：把后端漫画状态转换为中文展示文案
function whhReadStatusText(status) {
  return status === 'completed' ? '已完结' : '连载中';
}

// 功能：从地址栏读取漫画 id，没有或非法时返回 0
function whhReadQueryId() {
  return Number(new URLSearchParams(location.search).get('id')) || 0;
}

// 功能：拼装章节展示文字，避免与标题中已有的「第N话」重复
function whhReadChapterText(chapter) {
  const whhTitle = String(chapter.title || '').trim();
  const whhPrefix = '第' + chapter.chapterNo + '话';
  return whhTitle.indexOf(whhPrefix) === 0 ? whhTitle : whhPrefix + ' ' + whhTitle;
}

// 功能：渲染阅读页顶部封面、标题与浏览量点赞数据
function whhReadRenderHead(comic) {
  const whhCover = document.getElementById('whh_read_cover');
  if (whhCover) {
    whhCover.src = comic.cover || '';
    whhCover.alt = comic.title || '漫画封面';
  }
  const whhTitleBox = document.getElementById('whh_read_title');
  if (whhTitleBox) whhTitleBox.textContent = comic.title || '';
  const whhStats = document.getElementById('whh_read_stats');
  if (whhStats) {
    whhStats.textContent = whhViews(comic.views) + '人气值 | ' + whhViews(comic.likes) + '点赞';
  }
}

// 功能：渲染阅读页标签、简介与作者信息
function whhReadRenderIntro(comic) {
  const whhTags = document.getElementById('whh_read_tags');
  if (whhTags) {
    whhTags.innerHTML = String(comic.tags || '').split('/').map(function (whhTag) {
      const whhName = whhTag.trim();
      return whhName ? '<span class="read_tag">' + whhEscape(whhName) + '</span>' : '';
    }).join('');
  }
  const whhDesc = document.getElementById('whh_read_desc_text');
  if (whhDesc) whhDesc.textContent = comic.description || '暂无简介';
  const whhAuthor = document.getElementById('whh_read_author');
  if (whhAuthor) {
    whhAuthor.innerHTML = '<span class="author_avatar"></span>' +
      '<span class="author_name">' + whhEscape(comic.author || '佚名') + '</span>';
  }
}

// 功能：渲染阅读页章节列表与选集统计信息
function whhReadRenderChapters(comic, chapters) {
  const whhList = document.getElementById('whh_read_chapters');
  if (whhList) {
    whhList.innerHTML = chapters.length ? chapters.map(function (whhChapter) {
      const whhText = whhEscape(whhReadChapterText(whhChapter));
      return '<div class="chapter_item">' +
        '<img src="' + whhEscape(whhChapter.cover) + '" alt="' + whhText + '">' +
        '<p>' + whhText + '</p>' +
        '</div>';
    }).join('') : '<p class="whh_empty">暂无章节</p>';
  }
  const whhTip = document.getElementById('whh_read_select_tip');
  if (whhTip) whhTip.textContent = whhReadStatusText(comic.status) + ' | 共' + chapters.length + '个内容';
  const whhCurrent = document.getElementById('whh_read_current');
  if (whhCurrent) {
    whhCurrent.textContent = chapters.length ? whhReadChapterText(chapters[0]) : '';
  }
}

// 功能：把漫画详情与章节数据整体填充到阅读页
function whhReadRender(data) {
  const whhComic = data.comic || {};
  const whhChapters = data.chapters || [];
  whhReadRenderHead(whhComic);
  whhReadRenderIntro(whhComic);
  whhReadRenderChapters(whhComic, whhChapters);
  console.log('[阅读页] 已加载漫画：' + (whhComic.title || '') + '，章节数 ' + whhChapters.length);
}

// 功能：绑定阅读页简介展开与返回按钮交互
function whhReadBindEvents() {
  const whhDesc = document.getElementById('whh_read_desc_text');
  const whhExpand = document.getElementById('whh_read_expand');
  if (whhDesc && whhExpand) {
    whhDesc.style.display = '-webkit-box';
    whhDesc.style.webkitBoxOrient = 'vertical';
    whhDesc.style.webkitLineClamp = '2';
    whhDesc.style.overflow = 'hidden';
    whhExpand.onclick = function () {
      const whhExpanded = whhDesc.style.webkitLineClamp === 'none';
      whhDesc.style.webkitLineClamp = whhExpanded ? '2' : 'none';
      whhExpand.textContent = whhExpanded ? '展开∨' : '收起∧';
    };
  }
  const whhBack = document.getElementById('wang_back_read');
  if (whhBack) {
    whhBack.onclick = function () {
      if (history.length > 1) history.back();
      else location.href = './index.html';
    };
  }
}

// 功能：按地址栏 id 读取漫画详情，缺省时取漫画列表第一部再加载整套数据
function whhReadLoad() {
  const whhId = whhReadQueryId();
  if (whhId) {
    whhRequest('/comics/' + whhId).then(whhReadRender).catch(function (err) {
      console.error('[阅读页] 加载失败', err.message);
    });
    return;
  }
  whhRequest('/comics?page=1&size=1')
    .then(function (data) {
      const whhFirst = (data.list || [])[0];
      if (!whhFirst) throw new Error('暂无漫画数据');
      return whhRequest('/comics/' + whhFirst.id);
    })
    .then(whhReadRender)
    .catch(function (err) {
      console.error('[阅读页] 加载失败', err.message);
      const whhTitle = document.getElementById('whh_read_title');
      if (whhTitle) whhTitle.textContent = '漫画加载失败';
    });
}

// 功能：阅读页初始化入口，存在阅读页容器时才执行
if (document.getElementById('whh_read_cover')) {
  whhReadBindEvents();
  whhReadLoad();
}
