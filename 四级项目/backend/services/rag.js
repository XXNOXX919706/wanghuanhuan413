// 文本切分：按段落聚合到约 size 字，长段落再按句子切，保留少量重叠
function chunkText(text, size = 500, overlap = 60) {
  const normalized = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks = [];
  let buffer = '';

  for (const paragraph of paragraphs) {
    if ((buffer ? buffer.length + 2 : 0) + paragraph.length <= size) {
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
      continue;
    }
    if (buffer) {
      chunks.push(buffer);
      buffer = '';
    }
    if (paragraph.length <= size) {
      buffer = paragraph;
      continue;
    }
    const sentences = paragraph.split(/(?<=[。！？.!?])/);
    for (const sentence of sentences) {
      if (buffer.length + sentence.length > size && buffer) {
        chunks.push(buffer);
        buffer = buffer.slice(-overlap);
      }
      buffer += sentence;
    }
  }
  if (buffer) chunks.push(buffer);

  return chunks
    .map(item => item.trim())
    .filter(item => item.length > 0);
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// 向量不可用时的降级方案：按字重合度粗排
function keywordScore(query, text) {
  const chars = Array.from(new Set(String(query).replace(/\s/g, '')));
  if (!chars.length) return 0;
  const hit = chars.filter(ch => String(text).includes(ch)).length;
  return hit / chars.length;
}

module.exports = { chunkText, cosineSimilarity, keywordScore };
