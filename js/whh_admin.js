/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台管理逻辑：仪表盘图表 + 漫画/用户/评论三实体 CRUD、搜索、分页
 */
(function whhAdminPage() {
  const whhLoading = document.getElementById('whh_admin_loading');
  const whhMain = document.getElementById('whh_admin_main');
  let whhCategories = [];
  let whhComicCache = [];
  let whhUserCache = [];
  let whhChartCategory = null;
  let whhChartWeek = null;

  // 功能：转义 HTML 特殊字符，防止表格内容被当作标签解析
  function whhEsc(text) {
    return whhEscape(text);
  }

  // 功能：把接口返回的时间字符串裁剪为年月日时分显示
  function whhDate(value) {
    return value ? String(value).replace('T', ' ').slice(0, 16) : '';
  }

  // ========= 仪表盘 =========
  async function whhLoadStats() {
    const data = await whhRequest('/admin/stats');
    document.getElementById('whh_stat_comics').innerText = data.totalComics;
    document.getElementById('whh_stat_users').innerText = data.totalUsers;
    document.getElementById('whh_stat_comments').innerText = data.totalComments;
    document.getElementById('whh_stat_views').innerText = whhViews(data.totalViews);

    document.getElementById('whh_top_comics').innerHTML = data.topComics.map(item =>
      `<li>${whhEsc(item.title)} — 阅读 ${whhViews(item.views)} / 点赞 ${whhViews(item.likes)}</li>`
    ).join('');

    if (typeof echarts === 'undefined') {
      console.error('[图表] 未找到本地 echarts.min.js');
      return;
    }

    whhChartCategory = whhChartCategory || echarts.init(document.getElementById('whh_chart_category'));
    whhChartCategory.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 36, right: 16, top: 20, bottom: 24 },
      xAxis: { type: 'category', data: data.categoryStats.map(i => i.name), axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', minInterval: 1 },
      series: [{
        type: 'bar',
        data: data.categoryStats.map(i => i.value),
        barWidth: 18,
        itemStyle: { borderRadius: [6, 6, 0, 0], color: '#ff5b7f' }
      }]
    });

    whhChartWeek = whhChartWeek || echarts.init(document.getElementById('whh_chart_week'));
    whhChartWeek.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 36, right: 16, top: 20, bottom: 24 },
      xAxis: { type: 'category', data: data.weekComments.map(i => i.day.slice(5)), axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', minInterval: 1 },
      series: [{
        type: 'line',
        smooth: true,
        data: data.weekComments.map(i => i.value),
        symbolSize: 7,
        lineStyle: { color: '#4d8dff', width: 3 },
        itemStyle: { color: '#4d8dff' },
        areaStyle: { color: 'rgba(77,141,255,.12)' }
      }]
    });
  }

  // ========= 漫画管理 =========
  function whhRenderComicRows(list) {
    whhComicCache = list;
    const tbody = document.getElementById('whh_comic_tbody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="whh_empty">暂无数据</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(item => `
      <tr>
        <td>${item.id}</td>
        <td><img class="whh_admin_thumb" src="${whhEsc(item.cover)}" alt="封面"></td>
        <td>${whhEsc(item.title)}</td>
        <td>${whhEsc(item.author)}</td>
        <td>${whhEsc(item.categoryName)}</td>
        <td>${item.status === 'completed' ? '已完结' : '连载中'}</td>
        <td>${whhViews(item.views)}</td>
        <td>${whhViews(item.likes)}</td>
        <td>${item.isRecommend ? '是' : '否'}</td>
        <td>
          <button class="whh_admin_op" data-edit="${item.id}">编辑</button>
          <button class="whh_admin_op whh_admin_op--danger" data-del="${item.id}">删除</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => whhOpenComicModal(Number(btn.dataset.edit));
    });
    tbody.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('确定删除这部漫画吗？相关评论也会一并删除')) return;
        await whhRequest('/admin/comics/' + btn.dataset.del, { method: 'DELETE' });
        whhLoadComics(1);
        whhLoadStats();
      };
    });
  }

  // 功能：按关键词和页码请求漫画列表，渲染表格与分页条
  async function whhLoadComics(page) {
    const kw = document.getElementById('whh_comic_kw').value.trim();
    const data = await whhRequest(`/admin/comics?page=${page || 1}&size=8&kw=${encodeURIComponent(kw)}`);
    whhRenderComicRows(data.list);
    whhRenderPager(document.getElementById('whh_comic_pager'), data.page, data.total, data.size, whhLoadComics);
  }

  // 功能：把分类数据填充到漫画表单的分类下拉框
  function whhFillCategorySelect() {
    document.getElementById('whh_comic_category').innerHTML = whhCategories.map(item =>
      `<option value="${item.id}">${whhEsc(item.name)}</option>`
    ).join('');
  }

  // 功能：打开漫画新增或编辑弹窗并回填该漫画的字段
  function whhOpenComicModal(id) {
    const modal = document.getElementById('whh_comic_modal');
    const isEdit = !!id;
    const whhItem = whhComicCache.find(item => item.id === id) || {};
    document.getElementById('whh_comic_modal_title').innerText = isEdit ? '编辑漫画' : '新增漫画';
    document.getElementById('whh_comic_id').value = isEdit ? id : '';
    document.getElementById('whh_comic_title').value = whhItem.title || '';
    document.getElementById('whh_comic_author').value = whhItem.author || '';
    document.getElementById('whh_comic_cover').value = whhItem.cover || './images/1.lp翅膀.jpg';
    document.getElementById('whh_comic_category').value = whhItem.categoryId || (whhCategories[0] && whhCategories[0].id) || '';
    document.getElementById('whh_comic_tags').value = whhItem.tags || '';
    document.getElementById('whh_comic_status').value = whhItem.status || 'ongoing';
    document.getElementById('whh_comic_views').value = whhItem.views || 0;
    document.getElementById('whh_comic_likes').value = whhItem.likes || 0;
    document.getElementById('whh_comic_recommend').checked = !!whhItem.isRecommend;
    document.getElementById('whh_comic_desc').value = whhItem.description || '';
    document.getElementById('whh_comic_cover_file').value = '';
    document.getElementById('whh_comic_cover_preview').src = whhItem.cover || './images/1.lp翅膀.jpg';
    modal.style.display = 'flex';
  }

  // 功能：上传漫画封面图片并回填路径输入框与预览图
  async function whhUploadComicCover(file) {
    const whhForm = new FormData();
    whhForm.append('file', file);
    try {
      const data = await whhRequest('/admin/comics/upload', { method: 'POST', body: whhForm });
      document.getElementById('whh_comic_cover').value = data.url;
      document.getElementById('whh_comic_cover_preview').src = data.url;
      console.log('[漫画封面] 上传成功', data.url);
    } catch (err) {
      alert(err.message);
    }
  }

  // 功能：读取漫画表单校验后新增或更新，并刷新列表与统计
  async function whhSaveComic() {
    const id = document.getElementById('whh_comic_id').value;
    const body = {
      title: document.getElementById('whh_comic_title').value.trim(),
      author: document.getElementById('whh_comic_author').value.trim(),
      cover: document.getElementById('whh_comic_cover').value.trim(),
      categoryId: Number(document.getElementById('whh_comic_category').value),
      tags: document.getElementById('whh_comic_tags').value.trim(),
      status: document.getElementById('whh_comic_status').value,
      views: Number(document.getElementById('whh_comic_views').value) || 0,
      likes: Number(document.getElementById('whh_comic_likes').value) || 0,
      isRecommend: document.getElementById('whh_comic_recommend').checked,
      description: document.getElementById('whh_comic_desc').value.trim()
    };
    if (!body.title || !body.author) {
      alert('漫画名称和作者不能为空');
      return;
    }
    if (id) {
      await whhRequest('/admin/comics/' + id, { method: 'PUT', body: JSON.stringify(body) });
    } else {
      await whhRequest('/admin/comics', { method: 'POST', body: JSON.stringify(body) });
    }
    document.getElementById('whh_comic_modal').style.display = 'none';
    whhLoadComics(1);
    whhLoadStats();
  }

  // ========= 用户管理 =========
  async function whhLoadUsers(page) {
    const kw = document.getElementById('whh_user_kw').value.trim();
    const data = await whhRequest(`/admin/users?page=${page || 1}&size=8&kw=${encodeURIComponent(kw)}`);
    whhUserCache = data.list;
    const tbody = document.getElementById('whh_user_tbody');
    tbody.innerHTML = data.list.length ? data.list.map(item => `
      <tr>
        <td>${item.id}</td>
        <td>${whhEsc(item.username)}</td>
        <td>${whhEsc(item.nickname)}</td>
        <td><span class="whh_admin_tag ${item.role === 'admin' ? 'whh_admin_tag--admin' : ''}">${item.role === 'admin' ? '管理员' : '用户'}</span></td>
        <td><span class="whh_admin_tag ${item.status ? 'whh_admin_tag--on' : 'whh_admin_tag--off'}">${item.status ? '正常' : '禁用'}</span></td>
        <td>${whhDate(item.createdAt)}</td>
        <td>
          <button class="whh_admin_op" data-edit="${item.id}">编辑</button>
          <button class="whh_admin_op whh_admin_op--danger" data-del="${item.id}">删除</button>
        </td>
      </tr>
    `).join('') : '<tr><td colspan="7" class="whh_empty">暂无数据</td></tr>';

    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => {
        const user = whhUserCache.find(item => item.id === Number(btn.dataset.edit));
        if (!user) return;
        document.getElementById('whh_user_id').value = user.id;
        document.getElementById('whh_user_nickname').value = user.nickname;
        document.getElementById('whh_user_avatar').value = user.avatar || '';
        document.getElementById('whh_user_role').value = user.role;
        document.getElementById('whh_user_status').value = String(user.status);
        document.getElementById('whh_user_modal').style.display = 'flex';
      };
    });
    tbody.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('确定删除该用户吗？')) return;
        try {
          await whhRequest('/admin/users/' + btn.dataset.del, { method: 'DELETE' });
          whhLoadUsers(1);
          whhLoadStats();
        } catch (err) {
          alert(err.message);
        }
      };
    });
    whhRenderPager(document.getElementById('whh_user_pager'), data.page, data.total, data.size, whhLoadUsers);
  }

  // 功能：校验用户弹窗表单的昵称后提交更新并刷新列表
  async function whhSaveUser() {
    const id = document.getElementById('whh_user_id').value;
    const body = {
      nickname: document.getElementById('whh_user_nickname').value.trim(),
      avatar: document.getElementById('whh_user_avatar').value.trim(),
      role: document.getElementById('whh_user_role').value,
      status: Number(document.getElementById('whh_user_status').value)
    };
    if (!body.nickname) {
      alert('昵称不能为空');
      return;
    }
    try {
      await whhRequest('/admin/users/' + id, { method: 'PUT', body: JSON.stringify(body) });
      document.getElementById('whh_user_modal').style.display = 'none';
      whhLoadUsers(1);
    } catch (err) {
      alert(err.message);
    }
  }

  // ========= 评论管理 =========
  async function whhLoadComments(page) {
    const kw = document.getElementById('whh_comment_kw').value.trim();
    const data = await whhRequest(`/admin/comments?page=${page || 1}&size=8&kw=${encodeURIComponent(kw)}`);
    const tbody = document.getElementById('whh_comment_tbody');
    tbody.innerHTML = data.list.length ? data.list.map(item => `
      <tr>
        <td>${item.id}</td>
        <td>${whhEsc(item.comicTitle)}</td>
        <td>${whhEsc(item.username)}</td>
        <td class="whh_cell_text" title="${whhEsc(item.content)}">${whhEsc(item.content)}</td>
        <td>${item.rating}</td>
        <td>${whhDate(item.createdAt)}</td>
        <td><button class="whh_admin_op whh_admin_op--danger" data-del="${item.id}">删除</button></td>
      </tr>
    `).join('') : '<tr><td colspan="7" class="whh_empty">暂无数据</td></tr>';

    tbody.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('确定删除这条评论吗？')) return;
        await whhRequest('/admin/comments/' + btn.dataset.del, { method: 'DELETE' });
        whhLoadComments(1);
        whhLoadStats();
      };
    });
    whhRenderPager(document.getElementById('whh_comment_pager'), data.page, data.total, data.size, whhLoadComments);
  }

  // ========= 首页入口管理 =========
  let whhQuickCache = [];

  // 功能：请求首页快捷入口列表并渲染到管理表格
  async function whhLoadQuick() {
    const data = await whhRequest('/admin/quick-entries');
    whhQuickCache = data || [];
    const tbody = document.getElementById('whh_quick_tbody');
    tbody.innerHTML = whhQuickCache.length ? whhQuickCache.map(item => `
      <tr>
        <td>${item.id}</td>
        <td><img class="whh_admin_thumb" src="${whhEsc(item.image)}" alt="${whhEsc(item.label)}" style="border-radius:50%"></td>
        <td>${whhEsc(item.label)}</td>
        <td class="whh_cell_text" title="${whhEsc(item.image)}">${whhEsc(item.image)}</td>
        <td class="whh_cell_text" title="${whhEsc(item.link)}">${whhEsc(item.link)}</td>
        <td><span class="whh_admin_tag ${item.status ? 'whh_admin_tag--on' : 'whh_admin_tag--off'}">${item.status ? '启用' : '停用'}</span></td>
        <td><button class="whh_admin_op" data-edit="${item.id}">编辑</button></td>
      </tr>
    `).join('') : '<tr><td colspan="7" class="whh_empty">暂无数据</td></tr>';

    tbody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => whhOpenQuickModal(Number(btn.dataset.edit));
    });
  }

  // 功能：打开首页入口编辑弹窗并回填名称、图片与链接
  function whhOpenQuickModal(id) {
    const item = whhQuickCache.find(row => row.id === id);
    if (!item) return;
    document.getElementById('whh_quick_id').value = item.id;
    document.getElementById('whh_quick_label').value = item.label || '';
    document.getElementById('whh_quick_image').value = item.image || '';
    document.getElementById('whh_quick_link').value = item.link || '';
    document.getElementById('whh_quick_status').value = String(item.status);
    document.getElementById('whh_quick_file').value = '';
    document.getElementById('whh_quick_preview').src = item.image || '';
    document.getElementById('whh_quick_modal').style.display = 'flex';
  }

  // 功能：校验首页入口表单后提交保存并重新加载列表
  async function whhSaveQuick() {
    const id = document.getElementById('whh_quick_id').value;
    const body = {
      label: document.getElementById('whh_quick_label').value.trim(),
      image: document.getElementById('whh_quick_image').value.trim(),
      link: document.getElementById('whh_quick_link').value.trim(),
      status: Number(document.getElementById('whh_quick_status').value)
    };
    if (!body.label || !body.image || !body.link) {
      alert('名称、图片和跳转链接不能为空');
      return;
    }
    try {
      await whhRequest('/admin/quick-entries/' + id, { method: 'PUT', body: JSON.stringify(body) });
      document.getElementById('whh_quick_modal').style.display = 'none';
      whhLoadQuick();
      console.log('[首页入口] 已保存，前台刷新后生效', body);
    } catch (err) {
      alert(err.message);
    }
  }

  // 功能：上传选中的入口图片并回填图片地址与预览
  async function whhUploadQuickImage(file) {
    const whhForm = new FormData();
    whhForm.append('file', file);
    try {
      const data = await whhRequest('/admin/quick-entries/upload', { method: 'POST', body: whhForm });
      document.getElementById('whh_quick_image').value = data.url;
      document.getElementById('whh_quick_preview').src = data.url;
      console.log('[首页入口] 图片上传成功', data.url);
    } catch (err) {
      alert(err.message);
    }
  }

  // ========= 站点图片管理 =========
  let whhSiteCache = [];

  // 功能：获取站点图片配置列表并渲染到管理表格
  async function whhLoadSiteImages() {
    const data = await whhRequest('/admin/site-images');
    whhSiteCache = data || [];
    const tbody = document.getElementById('whh_site_tbody');
    tbody.innerHTML = whhSiteCache.length ? whhSiteCache.map(item => `
      <tr>
        <td><code>${whhEsc(item.imgKey)}</code></td>
        <td><img class="whh_admin_thumb" src="${whhEsc(item.image)}" alt="${whhEsc(item.label)}"></td>
        <td>${whhEsc(item.label)}</td>
        <td class="whh_cell_text" title="${whhEsc(item.image)}">${whhEsc(item.image)}</td>
        <td>${whhDate(item.updatedAt)}</td>
        <td><button class="whh_admin_op" data-site="${whhEsc(item.imgKey)}">编辑</button></td>
      </tr>
    `).join('') : '<tr><td colspan="6" class="whh_empty">暂无图片</td></tr>';

    tbody.querySelectorAll('[data-site]').forEach(btn => {
      btn.onclick = () => whhOpenSiteModal(btn.dataset.site);
    });
  }

  // 功能：打开站点图片编辑弹窗并回填键名、名称与路径
  function whhOpenSiteModal(key) {
    const item = whhSiteCache.find(row => row.imgKey === key);
    if (!item) return;
    document.getElementById('whh_site_key').value = item.imgKey;
    document.getElementById('whh_site_label').value = item.label || '';
    document.getElementById('whh_site_image').value = item.image || '';
    document.getElementById('whh_site_file').value = '';
    document.getElementById('whh_site_preview').src = item.image || '';
    document.getElementById('whh_site_modal').style.display = 'flex';
  }

  // 功能：校验站点图片名称与路径后提交保存并刷新列表
  async function whhSaveSiteImage() {
    const key = document.getElementById('whh_site_key').value;
    const body = {
      label: document.getElementById('whh_site_label').value.trim(),
      image: document.getElementById('whh_site_image').value.trim()
    };
    if (!body.label || !body.image) {
      alert('名称和图片路径不能为空');
      return;
    }
    try {
      await whhRequest('/admin/site-images/' + encodeURIComponent(key), {
        method: 'PUT',
        body: JSON.stringify(body)
      });
      document.getElementById('whh_site_modal').style.display = 'none';
      whhLoadSiteImages();
      console.log('[页面图片] 已保存，前台刷新后生效', key, body);
    } catch (err) {
      alert(err.message);
    }
  }

  // 功能：上传站点图片文件并更新路径输入框与预览图
  async function whhUploadSiteImage(file) {
    const whhForm = new FormData();
    whhForm.append('file', file);
    try {
      const data = await whhRequest('/admin/site-images/upload', { method: 'POST', body: whhForm });
      document.getElementById('whh_site_image').value = data.url;
      document.getElementById('whh_site_preview').src = data.url;
      console.log('[页面图片] 上传成功', data.url);
    } catch (err) {
      alert(err.message);
    }
  }

  // ========= 事件绑定 =========
  function whhBind() {
    document.getElementById('whh_admin_logout').onclick = function () {
      whhClearAuth();
      location.href = './login.html';
    };

    document.querySelectorAll('.whh_admin_nav').forEach(nav => {
      nav.onclick = function () {
        document.querySelectorAll('.whh_admin_nav').forEach(n => n.classList.remove('active'));
        this.classList.add('active');
        const whhPanel = this.dataset.panel;
        document.querySelectorAll('.whh_admin_panel').forEach(p => {
          p.classList.toggle('active', p.dataset.panel === whhPanel);
        });
        const whhTitles = { dashboard: '仪表盘', quick: '首页入口', site: '图片管理', comics: '漫画管理', users: '用户管理', comments: '评论管理' };
        document.getElementById('whh_admin_page_title').innerText = whhTitles[whhPanel] || '后台管理';
        if (whhPanel === 'quick') whhLoadQuick();
        if (whhPanel === 'site') whhLoadSiteImages();
        if (whhPanel === 'dashboard') {
          requestAnimationFrame(() => {
            if (whhChartCategory) whhChartCategory.resize();
            if (whhChartWeek) whhChartWeek.resize();
          });
        }
      };
    });

    document.getElementById('whh_quick_cancel').onclick = () => {
      document.getElementById('whh_quick_modal').style.display = 'none';
    };
    document.getElementById('whh_quick_save').onclick = whhSaveQuick;
    document.getElementById('whh_quick_image').addEventListener('input', function () {
      document.getElementById('whh_quick_preview').src = this.value.trim();
    });
    document.getElementById('whh_quick_file').addEventListener('change', function () {
      if (this.files && this.files[0]) whhUploadQuickImage(this.files[0]);
    });

    document.getElementById('whh_site_cancel').onclick = () => {
      document.getElementById('whh_site_modal').style.display = 'none';
    };
    document.getElementById('whh_site_save').onclick = whhSaveSiteImage;
    document.getElementById('whh_site_image').addEventListener('input', function () {
      document.getElementById('whh_site_preview').src = this.value.trim();
    });
    document.getElementById('whh_site_file').addEventListener('change', function () {
      if (this.files && this.files[0]) whhUploadSiteImage(this.files[0]);
    });

    document.getElementById('whh_comic_search').onclick = () => whhLoadComics(1);    document.getElementById('whh_comic_kw').addEventListener('keydown', e => {
      if (e.key === 'Enter') whhLoadComics(1);
    });
    document.getElementById('whh_comic_add').onclick = () => whhOpenComicModal(0);
    document.getElementById('whh_comic_cancel').onclick = () => {
      document.getElementById('whh_comic_modal').style.display = 'none';
    };
    document.getElementById('whh_comic_save').onclick = whhSaveComic;
    document.getElementById('whh_comic_cover').addEventListener('input', function () {
      document.getElementById('whh_comic_cover_preview').src = this.value.trim();
    });
    document.getElementById('whh_comic_cover_file').addEventListener('change', function () {
      if (this.files && this.files[0]) whhUploadComicCover(this.files[0]);
    });

    document.getElementById('whh_user_search').onclick = () => whhLoadUsers(1);
    document.getElementById('whh_user_kw').addEventListener('keydown', e => {
      if (e.key === 'Enter') whhLoadUsers(1);
    });
    document.getElementById('whh_user_cancel').onclick = () => {
      document.getElementById('whh_user_modal').style.display = 'none';
    };
    document.getElementById('whh_user_save').onclick = whhSaveUser;

    document.getElementById('whh_comment_search').onclick = () => whhLoadComments(1);
    document.getElementById('whh_comment_kw').addEventListener('keydown', e => {
      if (e.key === 'Enter') whhLoadComments(1);
    });

    window.addEventListener('resize', function () {
      if (whhChartCategory) whhChartCategory.resize();
      if (whhChartWeek) whhChartWeek.resize();
    });
  }

  // ========= 初始化 =========
  (async function whhInit() {
    try {
      const whhMe = await whhRequest('/auth/me');
      if (whhMe.role !== 'admin') {
        whhLoading.innerText = '当前账号无后台权限，正在返回阅读端...';
        setTimeout(() => location.replace('./index.html'), 800);
        return;
      }
      whhLoading.style.display = 'none';
      whhMain.style.display = 'block';
      document.getElementById('whh_admin_user').innerText = '管理员 · ' + (whhMe.nickname || whhMe.username);

      whhBind();
      whhCategories = await whhRequest('/categories');
      whhFillCategorySelect();
      await Promise.all([
        whhLoadStats(),
        whhLoadQuick(),
        whhLoadSiteImages(),
        whhLoadComics(1),
        whhLoadUsers(1),
        whhLoadComments(1)
      ]);
    } catch (err) {
      console.error('[后台初始化失败]', err);
      whhLoading.innerText = '进入后台失败：' + err.message;
    }
  })();
})();
