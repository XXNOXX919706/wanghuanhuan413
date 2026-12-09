require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { initDb, query, DB_NAME } = require('./db');
const { getSystemInfo } = require('./utils/system');

const app = express();
const PORT = Number(process.env.PORT || 8413);
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// 跨域：课程实验允许所有来源
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// 请求日志：便于实验取证
app.use((req, res, next) => {
  const start = Date.now();
  console.log(`\n[${new Date().toLocaleString()}] ${req.method} ${req.originalUrl}`);
  if (req.body && Object.keys(req.body).length) {
    console.log('请求体：', JSON.stringify(req.body).slice(0, 2000));
  }
  res.on('finish', () => {
    console.log(`[${new Date().toLocaleString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode}（${Date.now() - start}ms）`);
  });
  next();
});

// 健康检查
app.get('/api/health', async (req, res) => {
  let dbStatus = 'ok';
  try {
    await query('SELECT 1');
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }
  res.json({
    code: 0,
    msg: 'ok',
    data: {
      service: 'ok',
      db: dbStatus,
      dbName: DB_NAME,
      model: process.env.LLM_MODEL || '',
      port: PORT,
      system: getSystemInfo()
    }
  });
});

// 业务路由
app.use('/api/ai', require('./routes/ai'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/kb', require('./routes/kb'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/content'));

// 前端静态资源（现有页面 + 新增 AI 页面）
app.use(express.static(FRONTEND_DIR));

// xxnoxx 课堂实践目录（项目根目录下），统一通过 8413 访问
app.use('/xxnoxx', express.static(path.join(__dirname, '..', '..', 'xxnoxx')));

// 未匹配的 API
app.use('/api', (req, res) => {
  res.status(404).json({ code: 404, msg: '接口不存在', data: null });
});

// 统一错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误：', err);
  if (err instanceof multer.MulterError) {
    return res.json({ code: 4001, msg: `文件上传失败：${err.message}`, data: null });
  }
  if (err && /仅支持|文件/.test(err.message || '')) {
    return res.json({ code: 4001, msg: err.message, data: null });
  }
  res.status(500).json({ code: 5000, msg: `服务器内部错误：${err.message}`, data: null });
});

// 启动：数据库初始化失败不阻塞静态页面，但接口会返回明确错误
initDb()
  .then(() => console.log(`[DB] 已连接数据库 ${DB_NAME}`))
  .catch(err => {
    console.warn('[DB] 初始化失败，请检查 backend/.env 中的数据库配置：', err.message);
  });

app.listen(PORT, () => {
  console.log('==========================================');
  console.log(`腾讯动漫 AI 应用已启动：http://localhost:${PORT}`);
  console.log(`前端目录：${FRONTEND_DIR}`);
  console.log(`模型：${process.env.LLM_MODEL || '未配置'}`);
  console.log('==========================================');
});
