/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-11-27 | 大模型：DeepSeek-V4.1-Flash
 *
 * RAG 知识库页面逻辑：文档上传、列表与引用问答
 */
(function () {
  const { log, escapeHtml, renderMarkdown, requestJson, formatSize } = window.whhAi;

  const whh_el = {
    file: document.getElementById('whh_kb_file'),
    upload: document.getElementById('whh_kb_upload'),
    progress: document.getElementById('whh_kb_progress_bar'),
    status: document.getElementById('whh_kb_status'),
    list: document.getElementById('whh_kb_list'),
    question: document.getElementById('whh_kb_question'),
    ask: document.getElementById('whh_kb_ask'),
    askStatus: document.getElementById('whh_kb_ask_status'),
    answer: document.getElementById('whh_kb_answer'),
    sources: document.getElementById('whh_kb_sources')
  };

  const whh_statusText = {
    parsing: '解析中',
    ready: '已就绪',
    failed: '解析失败'
  };

  const whh_statusClass = {
    parsing: 'whh_tag_wait',
    ready: 'whh_tag_ok',
    failed: 'whh_tag_fail'
  };

  // 功能：更新知识库上传区域的状态提示文字
  function setStatus(text) {
    whh_el.status.textContent = text;
  }

  // 功能：拉取知识库文档列表并按解析状态渲染每一项
  async function loadList() {
    try {
      const list = await requestJson('/api/kb/list');
      if (!list || !list.length) {
        whh_el.list.innerHTML = '<div class="whh_empty" style="padding:20px 0">还没有文档，先上传一个 PDF 或 TXT 吧</div>';
        return;
      }
      whh_el.list.innerHTML = list
        .map(item => {
          const cls = whh_statusClass[item.status] || '';
          const label = whh_statusText[item.status] || item.status;
          return `<div class="whh_kb_item">
            <div class="whh_kb_info">
              <div class="whh_kb_name">${escapeHtml(item.filename)}</div>
              <div class="whh_kb_meta">
                <span class="whh_tag ${cls}">${label}</span>
                ${escapeHtml(item.file_type.toUpperCase())} · ${formatSize(item.file_size)} · ${item.chunk_count || 0} 个片段
                ${item.error_msg ? `<br><span style="color:#c0392b">${escapeHtml(item.error_msg)}</span>` : ''}
              </div>
            </div>
            <button class="whh_btn whh_btn_small" type="button" data-id="${item.id}">删除</button>
          </div>`;
        })
        .join('');
    } catch (err) {
      whh_el.list.innerHTML = `<div class="whh_empty" style="padding:20px 0;color:#c0392b">加载失败：${escapeHtml(err.message)}</div>`;
    }
  }

  // 功能：校验文件后用 XHR 上传到知识库并显示解析进度
  function uploadFile() {
    const file = whh_el.file.files[0];
    if (!file) {
      setStatus('请先选择文件');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatus('文件超过 10MB 限制');
      return;
    }

    const form = new FormData();
    form.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/kb/upload');
    whh_el.upload.disabled = true;
    whh_el.progress.style.width = '0%';
    setStatus(`正在上传并解析：${file.name}`);
    log('上传知识库文件', file.name, file.size);

    xhr.upload.onprogress = event => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        whh_el.progress.style.width = `${percent}%`;
        setStatus(`上传进度 ${percent}%（解析与向量化仍需等待）`);
      }
    };

    xhr.onload = () => {
      whh_el.upload.disabled = false;
      let data;
      try {
        data = JSON.parse(xhr.responseText);
      } catch (err) {
        setStatus('接口返回格式错误');
        return;
      }
      log('上传响应', data);
      if (data.code === 0) {
        whh_el.progress.style.width = '100%';
        setStatus(`解析完成：${data.data.filename}，共 ${data.data.chunkCount} 个片段`);
        whh_el.file.value = '';
        loadList();
      } else {
        whh_el.progress.style.width = '0%';
        setStatus(`解析失败：${data.msg}`);
        loadList();
      }
    };

    xhr.onerror = () => {
      whh_el.upload.disabled = false;
      whh_el.progress.style.width = '0%';
      setStatus('网络错误，上传失败');
    };

    xhr.send(form);
  }

  // 功能：把问题提交给 RAG 接口并渲染回答与引用来源
  async function askQuestion() {
    const question = whh_el.question.value.trim();
    if (!question) {
      whh_el.askStatus.textContent = '请输入问题';
      return;
    }
    whh_el.ask.disabled = true;
    whh_el.askStatus.textContent = '正在检索并生成回答...';
    whh_el.answer.style.display = 'block';
    whh_el.answer.textContent = '正在思考...';
    whh_el.sources.innerHTML = '';

    try {
      const data = await requestJson('/api/ai/rag-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });
      whh_el.answer.innerHTML = renderMarkdown(data.answer);
      if (data.sources && data.sources.length) {
        whh_el.sources.innerHTML = data.sources
          .map(
            item => `<div class="whh_source_item">
              <b>[${item.index}] ${escapeHtml(item.filename)}</b>
              <span class="whh_tag">第 ${item.chunkIndex + 1} 段</span>
              <span class="whh_tag">相似度 ${item.score}</span>
              <div style="margin-top:4px">${escapeHtml(item.snippet)}...</div>
            </div>`
          )
          .join('');
      } else {
        whh_el.sources.innerHTML = '<div class="whh_muted" style="margin-top:8px">没有检索到相关片段</div>';
      }
      whh_el.askStatus.textContent = '回答已生成';
    } catch (err) {
      whh_el.answer.textContent = '提问失败：' + err.message;
      whh_el.askStatus.textContent = '请求失败';
    } finally {
      whh_el.ask.disabled = false;
    }
  }

  whh_el.upload.addEventListener('click', uploadFile);
  whh_el.ask.addEventListener('click', askQuestion);

  whh_el.list.addEventListener('click', async event => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;
    if (!window.confirm('确定删除这个文档及其全部片段吗？')) return;
    try {
      await requestJson(`/api/kb/${button.dataset.id}`, { method: 'DELETE' });
      loadList();
      setStatus('文档已删除');
    } catch (err) {
      setStatus('删除失败：' + err.message);
    }
  });

  loadList();
})();
