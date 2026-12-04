// 粗略估算 Token：中文按 1 字≈1 token，英文按 4 字符≈1 token 折中处理
function estimateTokens(text = '') {
  const str = String(text);
  const cjk = (str.match(/[\u4e00-\u9fa5]/g) || []).length;
  const rest = str.length - cjk;
  return Math.ceil(cjk + rest / 4);
}

function estimateMessages(messages = []) {
  return messages.reduce((sum, item) => sum + estimateTokens(item.content) + 4, 0);
}

// 解析模型返回的 JSON，兼容 ```json 包裹与前后多余文字
function parseJsonLoose(raw = '') {
  if (typeof raw !== 'string') return raw;
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  return JSON.parse(text);
}

module.exports = { estimateTokens, estimateMessages, parseJsonLoose };
