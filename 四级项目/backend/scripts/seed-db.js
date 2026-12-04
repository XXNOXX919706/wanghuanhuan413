require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'seed.sql'), 'utf8');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'comic_ai',
    multipleStatements: true,
    charset: 'utf8mb4'
  });
  await conn.query(sql);
  const [[sessionCount]] = await conn.query('SELECT COUNT(*) AS total FROM session');
  await conn.end();
  console.log(`测试数据写入完成，当前会话数：${sessionCount.total}`);
}

main().catch(err => {
  console.error('写入测试数据失败：', err.message);
  process.exit(1);
});
