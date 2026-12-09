/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-11-27 | 大模型：DeepSeek-V4.1-Flash
 *
 * 智能聊天页面逻辑：会话列表、多轮消息、发送与中断
 */
(function () {
  const { log, escapeHtml, renderMarkdown, requestJson } = window.whhAi;

  const whh_el = {
    sidebar: document.getElementById('whh_sidebar'),
    menuBtn: document.getElementById('whh_menu_btn'),
    newSession: document.getElementById('whh_new_session'),
    sessionList: document.getElementById('whh_session_list'),
    messageList: document.getElementById('whh_message_list'),
    status: document.getElementById('whh_chat_status'),
    input: document.getElementById('whh_input'),
    send: document.getElementById('whh_send'),
    stop: document.getElementById('whh_stop')
  };

  const whh_state = {
    sessionId: 0,
    sessions: [],
    controller: null,
    sending: false
  };

  // 功能：更新聊天页状态栏的提示文字
  function setStatus(text) {
    whh_el.status.textContent = text;
  }

  // 功能：在消息区显示空会话的欢迎引导文案
  function showEmpty() {
    whh_el.messageList.innerHTML =
      '<div class="whh_empty">你好，我是腾讯动漫 AI 助手<br>可以聊剧情、求推荐，也可以问平台使用问题</div>';
  }

  // 功能：将消息列表滚动到底部以显示最新消息
  function scrollBottom() {
    whh_el.messageList.scrollTop = whh_el.messageList.scrollHeight;
  }

  // 功能：渲染左侧会话列表并高亮当前选中的会话
  function renderSessions() {
    if (!whh_state.sessions.length) {
      whh_el.sessionList.innerHTML = '<div class="whh_empty" style="padding:16px 8px">暂无会话</div>';
      return;
    }
    whh_el.sessionList.innerHTML = whh_state.sessions
      .map(item => {
        const active = Number(item.id) === Number(whh_state.sessionId) ? ' whh_active' : '';
        return `<div class="whh_session_item${active}" data-id="${item.id}">
          <span class="whh_session_title">${escapeHtml(item.title || '新会话')}</span>
          <button class="whh_session_op" type="button" data-act="rename" title="重命名">✎</button>
          <button class="whh_session_op" type="button" data-act="delete" title="删除">×</button>
        </div>`;
      })
      .join('');
  }

  // 功能：向消息区追加一条消息气泡并返回该气泡节点
  function appendMessage(role, content, pending) {
    const wrap = document.createElement('div');
    wrap.className = `whh_msg ${role === 'user' ? 'whh_msg_user' : 'whh_msg_ai'}`;
    const bubble = document.createElement('div');
    bubble.className = 'whh_bubble';
    if (pending) {
      bubble.innerHTML = '<span class="whh_loading_dots">正在思考</span>';
    } else if (role === 'user') {
      bubble.innerHTML = escapeHtml(content).replace(/\n/g, '<br>');
    } else {
      bubble.innerHTML = renderMarkdown(content);
    }
    wrap.appendChild(bubble);
    whh_el.messageList.appendChild(wrap);
    scrollBottom();
    return bubble;
  }

  // 功能：加载会话列表并选中指定或最近的一个会话
  async function loadSessions(preferredId) {
    try {
      const list = await requestJson('/api/sessions');
      whh_state.sessions = list || [];
      if (preferredId) whh_state.sessionId = Number(preferredId);
      if (!whh_state.sessionId && whh_state.sessions.length) {
        whh_state.sessionId = Number(whh_state.sessions[0].id);
      }
      renderSessions();
      if (whh_state.sessionId) {
        await selectSession(whh_state.sessionId);
      } else {
        showEmpty();
        setStatus('还没有会话，点击左侧「新建会话」开始');
      }
    } catch (err) {
      setStatus('会话列表加载失败：' + err.message);
    }
  }

  // 功能：只重新拉取并渲染会话列表，不切换当前会话
  async function refreshSessionListOnly() {
    try {
      whh_state.sessions = (await requestJson('/api/sessions')) || [];
      renderSessions();
    } catch (err) {
      log('刷新会话列表失败', err.message);
    }
  }

  // 功能：切换到指定会话并加载它的全部历史消息
  async function selectSession(id) {
    whh_state.sessionId = Number(id);
    renderSessions();
    whh_el.sidebar.classList.remove('whh_open');
    try {
      const data = await requestJson(`/api/sessions/${id}/messages`);
      whh_el.messageList.innerHTML = '';
      if (!data.messages.length) {
        showEmpty();
      } else {
        data.messages.forEach(item => appendMessage(item.role, item.content, false));
      }
      const summaryTip = data.session && data.session.summary ? ' · 已压缩早期历史' : '';
      setStatus(`当前会话共 ${data.messages.length} 条消息${summaryTip}`);
      scrollBottom();
    } catch (err) {
      setStatus('消息加载失败：' + err.message);
    }
  }

  // 功能：切换发送中状态，控制发送与停止按钮的显隐
  function setSending(sending) {
    whh_state.sending = sending;
    whh_el.send.disabled = sending;
    whh_el.stop.style.display = sending ? 'inline-block' : 'none';
  }

  // 功能：发送用户消息、等待模型回复并支持中途中断
  async function sendMessage() {
    if (whh_state.sending) return;
    const text = whh_el.input.value.trim();
    if (!text) {
      setStatus('请输入内容后再发送');
      return;
    }

    whh_el.input.value = '';
    appendMessage('user', text, false);
    const pendingBubble = appendMessage('assistant', '', true);
    setSending(true);
    setStatus('正在请求大模型...');
    whh_state.controller = new AbortController();

    try {
      const payload = { message: text };
      if (whh_state.sessionId) payload.sessionId = whh_state.sessionId;
      const data = await requestJson('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: whh_state.controller.signal
      });
      whh_state.sessionId = Number(data.sessionId);
      pendingBubble.innerHTML = renderMarkdown(data.reply);
      const summaryTip = data.summaryUpdated ? ' · 已压缩早期历史' : '';
      setStatus(`本次携带 ${data.usedMessages} 条上下文${summaryTip}`);
      scrollBottom();
      // 首条消息后会话标题会由后端自动生成，这里统一刷新列表
      await refreshSessionListOnly();
    } catch (err) {
      if (err.name === 'AbortError') {
        pendingBubble.textContent = '已停止生成';
        setStatus('已停止本次请求');
      } else {
        pendingBubble.textContent = '抱歉，服务暂时不可用：' + err.message;
        setStatus('请求失败：' + err.message);
      }
    } finally {
      setSending(false);
      whh_state.controller = null;
    }
  }

  whh_el.newSession.addEventListener('click', async () => {
    try {
      const created = await requestJson('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '新会话' })
      });
      whh_state.sessionId = Number(created.id);
      await refreshSessionListOnly();
      whh_el.messageList.innerHTML = '';
      showEmpty();
      setStatus('已新建会话，开始输入吧');
      whh_el.sidebar.classList.remove('whh_open');
    } catch (err) {
      setStatus('新建会话失败：' + err.message);
    }
  });

  whh_el.sessionList.addEventListener('click', async event => {
    const item = event.target.closest('.whh_session_item');
    if (!item) return;
    const id = Number(item.dataset.id);
    const actionBtn = event.target.closest('[data-act]');

    if (actionBtn) {
      event.stopPropagation();
      if (actionBtn.dataset.act === 'rename') {
        const current = whh_state.sessions.find(s => Number(s.id) === id);
        const next = window.prompt('请输入新的会话名称', current ? current.title : '');
        if (next && next.trim()) {
          try {
            await requestJson(`/api/sessions/${id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: next.trim() })
            });
            await refreshSessionListOnly();
            setStatus('会话已重命名');
          } catch (err) {
            setStatus('重命名失败：' + err.message);
          }
        }
      } else if (actionBtn.dataset.act === 'delete') {
        if (!window.confirm('确定删除这个会话及其全部消息吗？')) return;
        try {
          await requestJson(`/api/sessions/${id}`, { method: 'DELETE' });
          if (Number(whh_state.sessionId) === id) {
            whh_state.sessionId = 0;
            showEmpty();
          }
          await loadSessions();
          setStatus('会话已删除');
        } catch (err) {
          setStatus('删除失败：' + err.message);
        }
      }
      return;
    }
    await selectSession(id);
  });

  whh_el.send.addEventListener('click', sendMessage);

  whh_el.stop.addEventListener('click', () => {
    if (whh_state.controller) {
      whh_state.controller.abort();
    }
  });

  whh_el.input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  whh_el.menuBtn.addEventListener('click', () => {
    whh_el.sidebar.classList.toggle('whh_open');
  });

  loadSessions();
})();
