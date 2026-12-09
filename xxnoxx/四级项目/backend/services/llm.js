function getBaseUrl() {
  return (process.env.LLM_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
}

function getApiKey() {
  const key = process.env.LLM_API_KEY || '';
  if (!key || key.includes('请填写')) {
    throw new Error('未配置 LLM_API_KEY，请在 backend/.env 中填写你的 API Key');
  }
  return key;
}

function getModel(name) {
  const model = process.env[name] || '';
  if (!model || model.includes('请填写')) {
    throw new Error(`未配置 ${name}，请在 backend/.env 中填写模型名称`);
  }
  return model;
}

// 通用 JSON 请求，统一超时与错误信息
async function postJson(path, body, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${getBaseUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getApiKey()}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const text = await resp.text();
    if (!resp.ok) {
      throw new Error(`大模型接口 HTTP ${resp.status}：${text.slice(0, 300)}`);
    }
    return JSON.parse(text);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('大模型请求超时，请稍后重试');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// 普通对话补全
async function chat(messages, options = {}) {
  const body = {
    model: options.model || getModel('LLM_MODEL'),
    messages,
    stream: false,
    temperature: options.temperature ?? 0.7
  };
  if (options.maxTokens) body.max_tokens = options.maxTokens;

  console.log('===== 发送给 LLM 的提示词 =====');
  console.log(JSON.stringify(messages, null, 2).slice(0, 8000));

  const data = await postJson('/chat/completions', body, options.timeoutMs || 90000);
  const content = data?.choices?.[0]?.message?.content || '';

  console.log('===== LLM 返回内容 =====');
  console.log(String(content).slice(0, 8000));
  return content;
}

// 文本向量化
async function embed(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  console.log(`[embedding] 向量化 ${texts.length} 个文本片段，模型：${process.env.LLM_EMBED_MODEL}`);
  const data = await postJson('/embeddings', {
    model: getModel('LLM_EMBED_MODEL'),
    input: texts
  }, 90000);
  const vectors = (data.data || []).map(item => item.embedding);
  if (vectors.length !== texts.length) {
    throw new Error('向量化返回数量与输入不一致');
  }
  console.log(`[embedding] 完成，向量维度：${vectors[0]?.length || 0}`);
  return vectors;
}

// 多模态理解：传入图片 Buffer，转成 data URI 后走 chat/completions
async function vision(prompt, buffer, mimeType) {
  const base64 = Buffer.from(buffer).toString('base64');
  const messages = [
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } }
      ]
    }
  ];
  console.log('===== 发送给多模态模型的提示词 =====');
  console.log(prompt);
  const data = await postJson('/chat/completions', {
    model: getModel('LLM_VISION_MODEL'),
    messages,
    stream: false,
    temperature: 0.2,
    max_tokens: 1500
  }, 120000);
  const content = data?.choices?.[0]?.message?.content || '';
  console.log('===== 多模态模型返回 =====');
  console.log(String(content).slice(0, 8000));
  return content;
}

// 语音转文字
async function transcribe(buffer, filename, mimeType) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename);
  form.append('model', getModel('LLM_ASR_MODEL'));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const resp = await fetch(`${getBaseUrl()}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getApiKey()}` },
      body: form,
      signal: controller.signal
    });
    const text = await resp.text();
    if (!resp.ok) {
      throw new Error(`语音识别接口 HTTP ${resp.status}：${text.slice(0, 300)}`);
    }
    const data = JSON.parse(text);
    console.log('===== 语音识别返回 =====');
    console.log(JSON.stringify(data).slice(0, 4000));
    return data.text || data.result || '';
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('语音识别请求超时');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// 历史对话压缩：把较早的消息摘要为一段文字
async function summarizeMessages(history, previousSummary = '') {
  if (!history.length) return previousSummary;
  const transcript = history
    .map(item => `${item.role === 'user' ? '用户' : '助手'}：${item.content}`)
    .join('\n')
    .slice(0, 12000);

  const messages = [
    {
      role: 'system',
      content: '你是对话摘要助手。请用中文把历史对话压缩为不超过 200 字的摘要，保留用户偏好、已确认的事实、关键结论和未完成任务，不要编造。'
    },
    {
      role: 'user',
      content: `${previousSummary ? `已有摘要：${previousSummary}\n\n` : ''}待压缩的历史对话：\n${transcript}`
    }
  ];

  const summary = await chat(messages, { temperature: 0.2, maxTokens: 400, timeoutMs: 60000 });
  return summary.trim();
}

module.exports = { chat, embed, vision, transcribe, summarizeMessages };
