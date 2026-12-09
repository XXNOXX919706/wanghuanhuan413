/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-11-27 | 大模型：DeepSeek-V4.1-Flash
 *
 * AI 页面公共方法：日志、文本转义、Markdown 渲染与请求封装
 */
// AI 页面公共工具（新增变量统一 whh_ 前缀）
(function () {
  // 功能：以「腾讯动漫AI」前缀输出调试日志
  function log(...args) {
    console.log('[腾讯动漫AI]', ...args);
  }

  // 功能：转义字符串中的 HTML 特殊字符，防止脚本注入
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 功能：把行内代码、加粗与 Markdown 链接转换为 HTML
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

    // 功能：若列表仍处于打开状态则补上 </ul> 闭合标签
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

  // 功能：发起请求并解析统一 JSON 响应，code 非 0 时抛错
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

  // 功能：把字节数换算成 KB 或 MB 的易读文本
  function formatSize(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  window.whhAi = { log, escapeHtml, renderMarkdown, requestJson, formatSize };
})();
