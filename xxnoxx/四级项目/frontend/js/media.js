/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-11-27 | 大模型：DeepSeek-V4.1-Flash
 *
 * 多模态识别页面逻辑：OCR、图像识别与语音识别
 */
(function () {
  const { log, escapeHtml, requestJson } = window.whhAi;

  // 选项卡切换
  document.querySelectorAll('.whh_tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.whh_tab').forEach(item => item.classList.remove('whh_active'));
      document.querySelectorAll('.whh_panel').forEach(item => item.classList.remove('whh_active'));
      tab.classList.add('whh_active');
      const panel = document.getElementById(`whh_panel_${tab.dataset.tab}`);
      if (panel) panel.classList.add('whh_active');
    });
  });

  // 功能：为文件框绑定选择后即时预览图片或音频
  function bindPreview(inputId, previewId, mediaId, type) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const media = document.getElementById(mediaId);
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) {
        preview.style.display = 'none';
        return;
      }
      preview.style.display = 'block';
      media.src = URL.createObjectURL(file);
      if (type === 'image') media.alt = file.name;
    });
  }

  bindPreview('whh_ocr_file', 'whh_ocr_preview', 'whh_ocr_img', 'image');
  bindPreview('whh_vision_file', 'whh_vision_preview', 'whh_vision_img', 'image');
  bindPreview('whh_asr_file', 'whh_asr_preview', 'whh_asr_audio', 'audio');

  // 功能：把所选文件以表单形式提交到指定识别接口
  async function uploadTo(url, inputId, statusEl) {
    const input = document.getElementById(inputId);
    const file = input.files[0];
    if (!file) {
      statusEl.textContent = '请先选择文件';
      return null;
    }
    const form = new FormData();
    form.append('file', file);
    log('上传文件', file.name, file.size, '接口', url);
    const data = await requestJson(url, { method: 'POST', body: form });
    return data;
  }

  // OCR
  document.getElementById('whh_ocr_run').addEventListener('click', async () => {
    const button = document.getElementById('whh_ocr_run');
    const status = document.getElementById('whh_ocr_status');
    const result = document.getElementById('whh_ocr_result');
    button.disabled = true;
    status.textContent = '识别中...';
    result.style.display = 'none';
    try {
      const data = await uploadTo('/api/ai/ocr', 'whh_ocr_file', status);
      if (!data) return;
      result.style.display = 'block';
      result.textContent = data.text || '未识别到文字';
      status.textContent = `识别完成：${data.filename}`;
    } catch (err) {
      status.textContent = '识别失败：' + err.message;
      result.style.display = 'block';
      result.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  });

  // 图像识别
  document.getElementById('whh_vision_run').addEventListener('click', async () => {
    const button = document.getElementById('whh_vision_run');
    const status = document.getElementById('whh_vision_status');
    const wrapper = document.getElementById('whh_vision_result');
    const kv = document.getElementById('whh_vision_kv');
    const raw = document.getElementById('whh_vision_raw');
    button.disabled = true;
    status.textContent = '识别中...';
    wrapper.style.display = 'none';
    try {
      const data = await uploadTo('/api/ai/vision', 'whh_vision_file', status);
      if (!data) return;
      const info = data.result || {};
      kv.innerHTML = `
        <span>标题</span><span>${escapeHtml(info.title || '未识别')}</span>
        <span>题材</span><span>${escapeHtml(info.genre || '未识别')}</span>
        <span>画风</span><span>${escapeHtml(info.style || '未识别')}</span>
        <span>角色</span><span>${escapeHtml((info.characters || []).join('、') || '未识别')}</span>
        <span>概述</span><span>${escapeHtml(info.summary || '未识别')}</span>
        <span>置信度</span><span>${escapeHtml(String(info.confidence))}</span>
        <span>人工复核</span><span>${info.need_review ? '需要' : '不需要'}</span>
      `;
      raw.textContent = JSON.stringify(info, null, 2);
      wrapper.style.display = 'block';
      status.textContent = `识别完成：${data.filename}`;
    } catch (err) {
      status.textContent = '识别失败：' + err.message;
    } finally {
      button.disabled = false;
    }
  });

  // 语音识别
  document.getElementById('whh_asr_run').addEventListener('click', async () => {
    const button = document.getElementById('whh_asr_run');
    const status = document.getElementById('whh_asr_status');
    const result = document.getElementById('whh_asr_result');
    button.disabled = true;
    status.textContent = '转写中...';
    result.style.display = 'none';
    try {
      const data = await uploadTo('/api/ai/asr', 'whh_asr_file', status);
      if (!data) return;
      result.style.display = 'block';
      result.textContent = data.text || '未识别到语音内容';
      status.textContent = `转写完成：${data.filename}`;
    } catch (err) {
      status.textContent = '转写失败：' + err.message;
      result.style.display = 'block';
      result.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  });
})();
