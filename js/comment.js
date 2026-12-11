/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-11-27 | 大模型：DeepSeek-V4.1-Flash
 *
 * 评论情感分析页面逻辑：结果渲染、JSON 展开与低置信度提示
 */
// 评论情感分析页（Harness Engineering）
(function () {
  const { requestJson, escapeHtml, log } = window.whhAi;

  const titleInput = document.getElementById('whh_comment_title');
  const commentInput = document.getElementById('whh_comment_input');
  const countLabel = document.getElementById('whh_comment_count');
  const runButton = document.getElementById('whh_comment_run');
  const clearButton = document.getElementById('whh_comment_clear');
  const statusLabel = document.getElementById('whh_comment_status');
  const resultBox = document.getElementById('whh_comment_result');
  const sentimentBadge = document.getElementById('whh_sentiment_badge');
  const scoreValue = document.getElementById('whh_score_value');
  const scoreFill = document.getElementById('whh_score_fill');
  const confidenceLabel = document.getElementById('whh_confidence');
  const reviewFlag = document.getElementById('whh_review_flag');
  const aspectsBox = document.getElementById('whh_aspects');
  const entitiesBox = document.getElementById('whh_entities');
  const keywordsBox = document.getElementById('whh_keywords');
  const summaryText = document.getElementById('whh_summary');
  const rawBox = document.getElementById('whh_raw');

  const SENTIMENT_TEXT = { positive: '正面', neutral: '中性', negative: '负面' };
  const POLARITY_TEXT = { positive: '正面', neutral: '中性', negative: '负面' };

  // 功能：同步评论输入框的字数统计显示
  function updateCount() {
    countLabel.textContent = `${commentInput.value.length} / 2000`;
  }

  // 功能：更新评论分析页的状态提示文字
  function setStatus(text) {
    statusLabel.textContent = text || '';
  }

  // 功能：切换分析按钮的禁用状态与按钮文案
  function setLoading(loading) {
    runButton.disabled = loading;
    runButton.textContent = loading ? '分析中...' : '开始分析';
  }

  // 功能：生成单个评价维度的极性彩色标签 HTML
  function polarityTag(polarity) {
    const key = POLARITY_TEXT[polarity] ? polarity : 'neutral';
    return `<span class="whh_polarity whh_polarity_${key}">${POLARITY_TEXT[key]}</span>`;
  }

  // 功能：把分析结果渲染到情感、维度、实体等区域
  function render(data) {
    const sentiment = SENTIMENT_TEXT[data.sentiment] ? data.sentiment : 'neutral';
    const score = Math.max(0, Math.min(100, Number(data.score) || 0));
    const confidence = Math.max(0, Math.min(1, Number(data.confidence) || 0));

    resultBox.style.display = 'block';
    sentimentBadge.textContent = SENTIMENT_TEXT[sentiment];
    sentimentBadge.className = `whh_sentiment_badge whh_sentiment_${sentiment}`;
    scoreValue.textContent = `${score} / 100`;
    scoreFill.style.width = `${score}%`;
    scoreFill.className = `whh_score_fill whh_score_${sentiment}`;
    confidenceLabel.textContent = `置信度 ${Math.round(confidence * 100)}%`;
    reviewFlag.style.display = data.need_review ? 'block' : 'none';

    if (Array.isArray(data.aspects) && data.aspects.length) {
      aspectsBox.innerHTML = data.aspects
        .map(
          item => `<div class="whh_aspect_item">
            <div class="whh_aspect_head"><b>${escapeHtml(item.name)}</b>${polarityTag(item.polarity)}</div>
            <p class="whh_muted">${escapeHtml(item.reason || '评论中未给出具体依据')}</p>
          </div>`
        )
        .join('');
    } else {
      aspectsBox.innerHTML = '<p class="whh_muted">未提取到明确的评价维度</p>';
    }

    const entityGroups = [
      { label: '漫画', list: data.entities?.comics },
      { label: '角色', list: data.entities?.characters },
      { label: '标签', list: data.entities?.tags }
    ];
    entitiesBox.innerHTML = entityGroups
      .map(group => {
        const tags = Array.isArray(group.list) && group.list.length
          ? group.list.map(item => `<span class="whh_tag">${escapeHtml(item)}</span>`).join('')
          : '<span class="whh_muted">无</span>';
        return `<div class="whh_entity_group"><span class="whh_entity_label">${group.label}</span>${tags}</div>`;
      })
      .join('');

    keywordsBox.innerHTML = Array.isArray(data.keywords) && data.keywords.length
      ? data.keywords.map(item => `<span class="whh_tag">${escapeHtml(item)}</span>`).join('')
      : '<span class="whh_muted">未提取到关键词</span>';

    summaryText.textContent = data.summary || '暂无总结';
    rawBox.textContent = JSON.stringify(data, null, 2);
  }

  // 功能：提交评论到情感分析接口并展示返回结果
  async function analyze() {
    const comment = commentInput.value.trim();
    if (!comment) {
      setStatus('请先输入评论内容');
      commentInput.focus();
      return;
    }

    setLoading(true);
    setStatus('正在调用大模型分析，请稍候...');

    try {
      const data = await requestJson('/api/ai/comment-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment,
          comicTitle: titleInput.value.trim()
        })
      });
      render(data);
      setStatus(`分析完成，记录 ID：${data.id}`);
      log('评论分析结果', data);
    } catch (err) {
      setStatus(`分析失败：${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  commentInput.addEventListener('input', updateCount);

  commentInput.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      analyze();
    }
  });

  runButton.addEventListener('click', analyze);

  clearButton.addEventListener('click', () => {
    titleInput.value = '';
    commentInput.value = '';
    resultBox.style.display = 'none';
    setStatus('');
    updateCount();
    commentInput.focus();
  });

  document.querySelectorAll('.whh_sample_btn').forEach(button => {
    button.addEventListener('click', () => {
      commentInput.value = button.dataset.sample || '';
      updateCount();
      commentInput.focus();
    });
  });

  updateCount();
})();
