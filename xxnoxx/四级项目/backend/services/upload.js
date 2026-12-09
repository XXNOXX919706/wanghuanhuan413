const path = require('path');
const fs = require('fs');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}${ext}`;
    cb(null, name);
  }
});

const kbUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.pdf', '.txt', '.md'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('知识库仅支持 PDF / TXT / MD 文件'));
    }
  }
});

const imageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (String(file.mimetype).startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('仅支持图片文件（JPG / PNG / WEBP 等）'));
    }
  }
});

const audioUpload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (String(file.mimetype).startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('仅支持音频文件（MP3 / WAV / M4A 等）'));
    }
  }
});

// multer 在部分环境下会把中文文件名按 latin1 解码，这里还原
function decodeFilename(name = '') {
  try {
    const decoded = Buffer.from(name, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? name : decoded;
  } catch (err) {
    return name;
  }
}

module.exports = { kbUpload, imageUpload, audioUpload, uploadDir, decodeFilename };
