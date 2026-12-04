// 统一响应格式：{ code: 0, msg: 'ok', data: {} }
function ok(res, data = null, msg = 'ok') {
  res.json({ code: 0, msg, data });
}

// 业务失败仍返回 HTTP 200，由 code 区分；便于前端统一处理
function fail(res, code, msg, data = null) {
  res.status(200).json({ code, msg, data });
}

// 包装异步路由，统一交给错误中间件
function wrap(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = { ok, fail, wrap };
