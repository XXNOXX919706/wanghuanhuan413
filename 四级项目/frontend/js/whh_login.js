/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 登录 / 注册页表单校验与提交
 */
(function whhAuthPage() {
  const whhUserPattern = /^[A-Za-z0-9_]{4,20}$/;
  const whhEmailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  // 管理员已登录时直接进入后台，不再停留在登录页
  const whhCurrentUser = whhGetUser();
  if (whhCurrentUser && whhCurrentUser.role === 'admin' && localStorage.getItem(whhTokenKey)) {
    location.replace('./8.%20admin.html');
  }

  // 功能：把校验提示写入指定元素并返回是否通过
  function whhTip(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text || '';
    return !text;
  }

  // ========= 登录 =========
  const loginForm = document.getElementById('whh_login_form');
  if (loginForm) {
    const usernameInput = document.getElementById('whh_login_username');
    const passwordInput = document.getElementById('whh_login_password');
    const submitBtn = document.getElementById('whh_login_submit');
    const msgBox = document.getElementById('whh_login_msg');

    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      msgBox.innerText = '';
      const whhUsername = usernameInput.value.trim();
      const whhPassword = passwordInput.value;

      let valid = true;
      valid = whhTip('whh_tip_username', whhUserPattern.test(whhUsername) ? '' : '用户名需为 4-20 位字母、数字或下划线') && valid;
      valid = whhTip('whh_tip_password', /^.{6,20}$/.test(whhPassword) ? '' : '密码长度需为 6-20 位') && valid;
      if (!valid) return;

      submitBtn.disabled = true;
      submitBtn.innerText = '登录中...';
      try {
        const whhData = await whhRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username: whhUsername, password: whhPassword })
        });
        whhSetAuth(whhData.token, whhData.user);
        msgBox.style.color = '#2ea56b';
        msgBox.innerText = '登录成功，正在跳转...';

        const whhRedirect = new URLSearchParams(location.search).get('redirect');
        if (whhData.user.role === 'admin') {
          location.href = './8.%20admin.html';
        } else if (whhRedirect && !/admin/i.test(decodeURIComponent(whhRedirect))) {
          location.href = decodeURIComponent(whhRedirect);
        } else {
          location.href = './index.html';
        }
      } catch (err) {
        msgBox.style.color = '#e8436a';
        msgBox.innerText = err.message;
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = '登 录';
      }
    });
  }

  // ========= 注册 =========
  const registerForm = document.getElementById('whh_register_form');
  if (registerForm) {
    const usernameInput = document.getElementById('whh_reg_username');
    const nicknameInput = document.getElementById('whh_reg_nickname');
    const emailInput = document.getElementById('whh_reg_email');
    const passwordInput = document.getElementById('whh_reg_password');
    const confirmInput = document.getElementById('whh_reg_confirm');
    const submitBtn = document.getElementById('whh_register_submit');
    const msgBox = document.getElementById('whh_register_msg');

    // 实时校验，提升表单体验
    usernameInput.addEventListener('blur', function () {
      whhTip('whh_tip_reg_username', whhUserPattern.test(this.value.trim()) ? '' : '用户名需为 4-20 位字母、数字或下划线');
    });
    emailInput.addEventListener('blur', function () {
      whhTip('whh_tip_reg_email', whhEmailPattern.test(this.value.trim()) ? '' : '邮箱格式不正确');
    });
    passwordInput.addEventListener('blur', function () {
      whhTip('whh_tip_reg_password', /^.{6,20}$/.test(this.value) ? '' : '密码长度需为 6-20 位');
    });
    confirmInput.addEventListener('blur', function () {
      whhTip('whh_tip_reg_confirm', this.value && this.value === passwordInput.value ? '' : '两次输入的密码不一致');
    });

    registerForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      msgBox.innerText = '';
      const whhUsername = usernameInput.value.trim();
      const whhNickname = nicknameInput.value.trim();
      const whhEmail = emailInput.value.trim();
      const whhPassword = passwordInput.value;
      const whhConfirm = confirmInput.value;

      let valid = true;
      valid = whhTip('whh_tip_reg_username', whhUserPattern.test(whhUsername) ? '' : '用户名需为 4-20 位字母、数字或下划线') && valid;
      valid = whhTip('whh_tip_reg_nickname', !whhNickname || (whhNickname.length >= 2 && whhNickname.length <= 20) ? '' : '昵称长度需为 2-20 位') && valid;
      valid = whhTip('whh_tip_reg_email', whhEmailPattern.test(whhEmail) ? '' : '请输入正确的邮箱地址') && valid;
      valid = whhTip('whh_tip_reg_password', /^.{6,20}$/.test(whhPassword) ? '' : '密码长度需为 6-20 位') && valid;
      valid = whhTip('whh_tip_reg_confirm', whhConfirm && whhConfirm === whhPassword ? '' : '两次输入的密码不一致') && valid;
      if (!valid) return;

      submitBtn.disabled = true;
      submitBtn.innerText = '注册中...';
      try {
        const whhData = await whhRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            username: whhUsername,
            nickname: whhNickname || whhUsername,
            email: whhEmail,
            password: whhPassword
          })
        });
        whhSetAuth(whhData.token, whhData.user);
        msgBox.style.color = '#2ea56b';
        msgBox.innerText = '注册成功，正在跳转首页...';
        setTimeout(() => { location.href = './index.html'; }, 800);
      } catch (err) {
        msgBox.style.color = '#e8436a';
        msgBox.innerText = err.message;
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = '注 册';
      }
    });
  }
})();
