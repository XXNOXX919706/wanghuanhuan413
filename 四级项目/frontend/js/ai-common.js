// AI 页面公共工具（新增变量统一 whh_ 前缀）
(function () {
  function log(...args) {
    console.log('[腾讯动漫AI]', ...args);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inlineFormat(text) {
    let html = escapeHtml(text);
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>'
    );
    return html;
  }

  // 轻量 Markdown 渲染：代码块、行内代码、加粗、标题、列表、链接
  function renderMarkdown(text) {
    const source = String(text == null ? '' : text);
    const codeBlocks = [];
    const withPlaceholder = source.replace(/```([\w-]*)\n?([\s\S]*?)```/g, (match, lang, code) => {
      const index = codeBlocks.length;
      codeBlocks.push(
        `<pre><code class="language-${escapeHtml(lang)}">${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
      );
      return `\u0000CODE${index}\u0000`;
    });

    const lines = withPlaceholder.split('\n');
    let html = '';
    let inList = false;

    const closeList = () => {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
    };

    lines.forEach(line => {
      const placeholder = line.match(/^\u0000CODE(\d+)\u0000$/);
      if (placeholder) {
        closeList();
        html += codeBlocks[Number(placeholder[1])] || '';
        return;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        if (!inList) {
          html += '<ul>';
          inList = true;
        }
        html += `<li>${inlineFormat(line.replace(/^\s*[-*]\s+/, ''))}</li>`;
        return;
      }
      closeList();
      if (/^###\s+/.test(line)) {
        html += `<h4>${inlineFormat(line.replace(/^###\s+/, ''))}</h4>`;
      } else if (/^##?\s+/.test(line)) {
        html += `<h3>${inlineFormat(line.replace(/^##?\s+/, ''))}</h3>`;
      } else if (line.trim() === '') {
        html += '<br>';
      } else {
        html += `<p>${inlineFormat(line)}</p>`;
      }
    });
    closeList();
    return html;
  }

  async function requestJson(url, options = {}) {
    log('请求', url, options.body || '');
    const resp = await fetch(url, options);
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(`接口返回格式错误：${text.slice(0, 120)}`);
    }
    log('响应', url, data);
    if (data.code !== 0) {
      throw new Error(data.msg || '请求失败');
    }
    return data.data;
  }

  function formatSize(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  window.whhAi = { log, escapeHtml, renderMarkdown, requestJson, formatSize };
})();
