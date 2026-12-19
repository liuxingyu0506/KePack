/**
 * 彻底重置本地数据库（账号、会话、集市数据都会重建）。
 * 用法：npm run reset-db
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = process.env.XYZL_DB_PATH ? path.dirname(process.env.XYZL_DB_PATH) : path.join(root, 'data');
const base = process.env.XYZL_DB_PATH || path.join(dataDir, 'xyzl.db');

let removed = 0;
for (const suffix of ['', '-wal', '-shm', '-journal']) {
  const file = `${base}${suffix}`;
  if (fs.existsSync(file)) {
    fs.rmSync(file);
    removed += 1;
  }
}
console.log(removed ? `已删除旧数据库文件（${removed} 个），下次启动会重新写入演示账号与数据。` : '没有找到旧数据库，无需重置。');

// 同步清理上传照片，避免新数据库出现孤儿文件。
const uploadDir = path.join(dataDir, 'uploads');
if (fs.existsSync(uploadDir)) {
  for (const name of fs.readdirSync(uploadDir)) {
    if (/^img_[a-f0-9]{24}\.(jpg|png|webp)$/.test(name)) fs.rmSync(path.join(uploadDir, name), { force: true });
  }
  console.log('已清理上传照片目录中的旧文件。');
}
