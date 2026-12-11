// 姓名：王欢欢 | 学号：24002120413 | 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
// 功能：AI 客服页交互逻辑，负责多轮对话、历史记录还原、图片识别、录音与语音识别

(function () {
    // 功能：后端服务地址，页面与接口不同源时统一走这里（后端已开启 CORS）
    var WHH_API_BASE = 'http://localhost:8413';

    var whh_state = {
        sessionId: 0,
        sending: false,
        recording: false,
        recorder: null,
        chunks: [],
        recordStart: 0,
        recordTimer: null,
        recognizer: null,
        recognizing: false
    };

    // 功能：统一的控制台日志，方便在浏览器中查看请求与响应
    function whh_log() {
        console.log.apply(console, ['[AI客服]'].concat(Array.prototype.slice.call(arguments)));
    }

    // 功能：请求后端接口并解析统一响应格式，code 非 0 时抛出错误
    async function whh_request(url, options) {
        var target = url.indexOf('/api/') === 0 ? WHH_API_BASE + url : url;
        whh_log('请求', target, options && options.body ? options.body : '');
        var resp = await fetch(target, options || {});
        var text = await resp.text();
        var json;
        try {
            json = JSON.parse(text);
        } catch (err) {
            throw new Error('接口返回格式错误：' + text.slice(0, 120));
        }
        whh_log('响应', url, json);
        if (json.code !== 0) {
            throw new Error(json.msg || '请求失败');
        }
        return json.data;
    }

    // 功能：获取当前时间的 HH:mm，用于气泡时间
    function whh_now() {
        var d = new Date();
        return (d.getHours() < 10 ? '0' + d.getHours() : d.getHours()) + ':' +
            (d.getMinutes() < 10 ? '0' + d.getMinutes() : d.getMinutes());
    }

    // 功能：转义用户输入中的 HTML 字符
    function whh_escape(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    // 功能：更新顶部后端连接状态
    function whh_setStatus(online) {
        var el = document.getElementById('whh_status');
        el.className = 'whh_service_status ' + (online ? 'whh_service_status--on' : 'whh_service_status--off');
        el.textContent = online ? '服务已连接' : '连接失败';
    }

    // 功能：向聊天区追加一条消息气泡，支持图片、音频与系统提示
    function whh_append(role, content, extra) {
        var list = document.getElementById('whh_message_list');
        var row = document.createElement('div');
        row.className = 'whh_service_row';
        if (role === 'user') row.className += ' whh_service_row--user';
        if (role === 'sys') row.className += ' whh_service_row--sys';

        var inner = '';
        if (extra && extra.image) {
            inner += '<img src="' + extra.image + '" alt="用户图片">';
        }
        if (extra && extra.audio) {
            inner += '<audio controls src="' + extra.audio + '"></audio>';
        }
        if (content) {
            inner += role === 'ai' || role === 'sys'
                ? window.whhAi.renderMarkdown(content)
                : '<div>' + whh_escape(content) + '</div>';
        }
        inner += '<div class="whh_service_time">' + whh_now() + '</div>';

        row.innerHTML = role === 'user' || role === 'sys'
            ? '<div class="whh_service_bubble">' + inner + '</div>'
            : '<div class="whh_service_avatar">AI</div><div class="whh_service_bubble">' + inner + '</div>';
        list.appendChild(row);
        window.scrollTo(0, document.body.scrollHeight);
    }

    // 功能：显示或移除“正在输入”的三个跳动小点
    function whh_typing(on) {
        var old = document.getElementById('whh_typing');
        if (old) old.parentNode.removeChild(old);
        if (!on) return;
        var list = document.getElementById('whh_message_list');
        var row = document.createElement('div');
        row.className = 'whh_service_row';
        row.id = 'whh_typing';
        row.innerHTML = '<div class="whh_service_avatar">AI</div>' +
            '<div class="whh_service_bubble whh_service_dots"><span></span><span></span><span></span></div>';
        list.appendChild(row);
        window.scrollTo(0, document.body.scrollHeight);
    }

    // 功能：清空聊天区，只保留系统欢迎语
    function whh_resetList() {
        document.getElementById('whh_message_list').innerHTML = '';
        whh_append('ai', '你好，我是腾讯动漫 AI 客服小漫～找漫画、会员、充值、登录都可以问我，也支持图片识别和语音对话。');
    }

    // 功能：加载最近一个会话的历史记录，实现“保留之前的聊天记录”
    async function whh_loadHistory() {
        try {
            var sessions = await whh_request('/api/sessions');
            whh_setStatus(true);
            if (!sessions || !sessions.length) {
                whh_resetList();
                return;
            }
            whh_state.sessionId = sessions[0].id;
            var detail = await whh_request('/api/sessions/' + whh_state.sessionId + '/messages');
            document.getElementById('whh_message_list').innerHTML = '';
            if (detail.session && detail.session.summary) {
                whh_append('sys', '历史摘要：' + detail.session.summary);
            }
            (detail.messages || []).forEach(function (item) {
                var role = item.role === 'user' ? 'user' : 'ai';
                whh_append(role, item.content);
            });
            if (!detail.messages || !detail.messages.length) whh_resetList();
        } catch (err) {
            console.error('[AI客服] 历史记录加载失败', err);
            whh_setStatus(false);
            whh_resetList();
        }
    }

    // 功能：新建会话并清空聊天区
    async function whh_newSession() {
        try {
            var data = await whh_request('/api/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: 'AI 客服咨询' })
            });
            whh_state.sessionId = data.id;
            whh_resetList();
        } catch (err) {
            console.error('[AI客服] 新建会话失败', err);
            whh_append('sys', '新建会话失败：' + err.message);
        }
    }

    // 功能：发送文字消息到 /api/chat，处理多轮回复与上下文压缩提示
    async function whh_sendText(text) {
        var value = String(text || '').trim();
        if (!value || whh_state.sending) return;
        whh_state.sending = true;
        document.getElementById('whh_send').disabled = true;
        whh_append('user', value);
        whh_typing(true);
        try {
            var data = await whh_request('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: whh_state.sessionId, message: value })
            });
            whh_typing(false);
            whh_state.sessionId = data.sessionId;
            whh_append('ai', data.reply);
            if (data.summaryUpdated) {
                whh_append('sys', '早期聊天记录已自动压缩为摘要，后续回答会参考摘要内容。');
            }
        } catch (err) {
            console.error('[AI客服] 聊天失败', err);
            whh_typing(false);
            whh_append('sys', '聊天失败：' + err.message);
        } finally {
            whh_state.sending = false;
            document.getElementById('whh_send').disabled = false;
        }
    }

    // 功能：把表单中的文件上传到 /api/vision 做图像识别，并把结构化结果渲染成回复
    async function whh_sendImage(file) {
        if (!file) return;
        var preview = URL.createObjectURL(file);
        whh_append('user', '', { image: preview });
        whh_typing(true);
        try {
            var form = new FormData();
            form.append('file', file);
            var data = await whh_request('/api/ai/vision', { method: 'POST', body: form });
            whh_typing(false);
            var r = data.result || {};
            var lines = [
                '识别结果（置信度 ' + Math.round((r.confidence || 0) * 100) + '%）',
                '- 作品标题：' + (r.title || '无法判断'),
                '- 题材：' + (r.genre || '未知'),
                '- 画风：' + (r.style || '未知'),
                '- 角色：' + ((r.characters && r.characters.length) ? r.characters.join('、') : '未识别'),
                '- 画面概述：' + (r.summary || '无')
            ];
            if (r.need_review) lines.push('- 提示：结果置信度较低，建议人工复核');
            whh_append('ai', lines.join('\n'));
        } catch (err) {
            console.error('[AI客服] 图像识别失败', err);
            whh_typing(false);
            whh_append('sys', '图像识别失败：' + err.message);
        }
    }

    // 功能：把录音上传到 /api/asr 做语音识别，识别文本回填输入框
    async function whh_sendAudio(blob, seconds) {
        var url = URL.createObjectURL(blob);
        whh_append('user', '[语音] ' + seconds + ' 秒', { audio: url });
        whh_typing(true);
        try {
            var form = new FormData();
            form.append('file', blob, 'voice-' + Date.now() + '.webm');
            var data = await whh_request('/api/ai/asr', { method: 'POST', body: form });
            whh_typing(false);
            whh_append('ai', '语音识别结果：' + (data.text || '（未识别到内容）'));
            document.getElementById('whh_input').value = data.text || '';
        } catch (err) {
            console.error('[AI客服] 语音识别失败', err);
            whh_typing(false);
            whh_append('sys', '语音识别失败：' + err.message);
        }
    }

    // 功能：开始录音，按钮显示实时秒数
    function whh_startRecord() {
        if (!navigator.mediaDevices || !window.MediaRecorder) {
            whh_append('sys', '当前浏览器不支持录音，建议使用 Chrome 或 Edge。');
            return;
        }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
            whh_state.chunks = [];
            whh_state.recorder = new MediaRecorder(stream);
            whh_state.recorder.ondataavailable = function (e) {
                if (e.data && e.data.size > 0) whh_state.chunks.push(e.data);
            };
            whh_state.recorder.onstop = function () {
                stream.getTracks().forEach(function (track) { track.stop(); });
                var blob = new Blob(whh_state.chunks, { type: 'audio/webm' });
                var seconds = Math.max(1, Math.round((Date.now() - whh_state.recordStart) / 1000));
                whh_sendAudio(blob, seconds);
            };
            whh_state.recorder.start();
            whh_state.recording = true;
            whh_state.recordStart = Date.now();
            var btn = document.getElementById('whh_record_btn');
            btn.classList.add('whh_service_quick--on');
            btn.textContent = '录音中 0s';
            whh_state.recordTimer = setInterval(function () {
                btn.textContent = '录音中 ' + Math.round((Date.now() - whh_state.recordStart) / 1000) + 's';
            }, 1000);
        }).catch(function (err) {
            console.error('[AI客服] 麦克风权限失败', err);
            whh_append('sys', '没有拿到麦克风权限，请在浏览器中允许麦克风后重试。');
        });
    }

    // 功能：停止录音并恢复按钮文案
    function whh_stopRecord() {
        if (whh_state.recorder && whh_state.recording) whh_state.recorder.stop();
        whh_state.recording = false;
        clearInterval(whh_state.recordTimer);
        var btn = document.getElementById('whh_record_btn');
        btn.classList.remove('whh_service_quick--on');
        btn.textContent = '录音';
    }

    // 功能：语音输入，使用浏览器语音识别把说话内容写进输入框并发送
    function whh_startVoice() {
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        var btn = document.getElementById('whh_voice_btn');
        if (!SR) {
            whh_append('sys', '当前浏览器不支持语音识别，建议使用 Chrome 或 Edge，也可以直接用「录音」上传识别。');
            return;
        }
        if (whh_state.recognizing) {
            whh_state.recognizer.stop();
            return;
        }
        whh_state.recognizer = new SR();
        whh_state.recognizer.lang = 'zh-CN';
        whh_state.recognizer.interimResults = true;
        whh_state.recognizer.onstart = function () {
            whh_state.recognizing = true;
            btn.classList.add('whh_service_quick--on');
            btn.textContent = '正在听…';
        };
        whh_state.recognizer.onresult = function (event) {
            var text = '';
            for (var i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
            document.getElementById('whh_input').value = text;
            if (event.results[event.results.length - 1].isFinal) whh_sendText(text);
        };
        whh_state.recognizer.onerror = function () {
            whh_append('sys', '语音识别没有成功，请检查麦克风权限后重试。');
        };
        whh_state.recognizer.onend = function () {
            whh_state.recognizing = false;
            btn.classList.remove('whh_service_quick--on');
            btn.textContent = '语音输入';
        };
        whh_state.recognizer.start();
    }

    // 功能：绑定所有按钮与输入事件，并加载历史会话
    function whh_init() {
        var input = document.getElementById('whh_input');
        document.getElementById('whh_send').onclick = function () {
            var value = input.value.trim();
            if (!value) return;
            input.value = '';
            whh_sendText(value);
        };
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('whh_send').click();
            }
        });
        document.getElementById('whh_new_chat').onclick = whh_newSession;
        document.getElementById('whh_image_btn').onclick = function () {
            document.getElementById('whh_image_file').click();
        };
        document.getElementById('whh_image_file').onchange = function (e) {
            whh_sendImage(e.target.files[0]);
            e.target.value = '';
        };
        document.getElementById('whh_record_btn').onclick = function () {
            if (whh_state.recording) whh_stopRecord();
            else whh_startRecord();
        };
        document.getElementById('whh_voice_btn').onclick = whh_startVoice;
        whh_loadHistory();
    }

    whh_init();
})();
