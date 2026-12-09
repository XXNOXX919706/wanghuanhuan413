/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * 登录鉴权工具：密码 scrypt 加盐哈希 + HMAC 自签名 token
 */
const crypto = require('crypto');

// 签名密钥：优先读取环境变量，课程作业提供默认值
const whhSecret = process.env.AUTH_SECRET || 'whh-comic-ai-2026';
const whhTokenTtl = 7 * 24 * 60 * 60 * 1000; // 7 天

// 密码加密：scrypt$盐$哈希
function whhHashPassword(password) {
  const whhSalt = crypto.randomBytes(16).toString('hex');
  const whhHash = crypto.scryptSync(String(password), whhSalt, 64).toString('hex');
  return `scrypt$${whhSalt}$${whhHash}`;
}

// 密码校验：使用 timingSafeEqual 防时序攻击
function whhVerifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const whhHash = crypto.scryptSync(String(password), parts[1], 64);
  const whhExpect = Buffer.from(parts[2], 'hex');
  if (whhHash.length !== whhExpect.length) return false;
  return crypto.timingSafeEqual(whhHash, whhExpect);
}

function whhBase64Url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 生成 token：payload.signature
function whhSignToken(user) {
  const whhPayload = whhBase64Url(JSON.stringify({
    uid: user.id,
    role: user.role,
    exp: Date.now() + whhTokenTtl
  }));
  const whhSign = crypto.createHmac('sha256', whhSecret).update(whhPayload).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${whhPayload}.${whhSign}`;
}

// 校验 token，返回 payload 或 null
function whhVerifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [whhPayload, whhSign] = token.split('.');
  if (!whhPayload || !whhSign) return null;
  const whhExpect = crypto.createHmac('sha256', whhSecret).update(whhPayload).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (whhExpect !== whhSign) return null;
  try {
    const whhData = JSON.parse(Buffer.from(whhPayload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
    if (!whhData.exp || whhData.exp < Date.now()) return null;
    return whhData;
  } catch (err) {
    return null;
  }
}

// 从请求头取 token：Authorization: Bearer xxx 或 x-token
function whhReadToken(req) {
  const whhHeader = req.headers.authorization || '';
  if (whhHeader.startsWith('Bearer ')) return whhHeader.slice(7).trim();
  return req.headers['x-token'] || '';
}

// 鉴权中间件
function whhAuth(required = true) {
  return (req, res, next) => {
    const whhData = whhVerifyToken(whhReadToken(req));
    if (!whhData) {
      if (!required) return next();
      return res.status(401).json({ code: 401, msg: '未登录或登录已过期', data: null });
    }
    req.whhUser = whhData;
    next();
  };
}

// 管理员校验
function whhAdminOnly(req, res, next) {
  if (!req.whhUser || req.whhUser.role !== 'admin') {
    return res.status(403).json({ code: 403, msg: '需要管理员权限', data: null });
  }
  next();
}

module.exports = {
  whhHashPassword,
  whhVerifyPassword,
  whhSignToken,
  whhVerifyToken,
  whhAuth,
  whhAdminOnly
};
