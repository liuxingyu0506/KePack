import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createApp } from './src/app.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
// 默认监听 0.0.0.0：本机仍用 localhost，同一局域网的其他电脑可用主机 IP 登录演示。
const host = process.env.HOST || '0.0.0.0';

function lanAddresses() {
  const result = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const item of entries || []) {
      if (item.family === 'IPv4' && !item.internal) result.push(item.address);
    }
  }
  return [...new Set(result)];
}

const app = createApp({
  dbPath: process.env.XYZL_DB_PATH || path.join(root, 'data', 'xyzl.db'),
  publicDir: path.join(root, 'public'),
});

app.server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n端口 ${port} 已被占用，可以换一个端口启动：\n  PowerShell:  $env:PORT=4180; npm start\n`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

app.server.listen(port, host, () => {
  const ips = host === '0.0.0.0' || host === '::' ? lanAddresses() : host === '127.0.0.1' || host === 'localhost' ? [] : [host];
  console.log('');
  console.log('  科小包 USTC · AI 校园事务管理 PWA 已启动');
  console.log(`  本机访问：      http://localhost:${port}`);
  if (ips.length) {
    for (const ip of ips) console.log(`  局域网访问：    http://${ip}:${port}   ← 同一 Wi-Fi 的其他电脑用这个地址`);
    console.log('');
    console.log('  演示提示：其他电脑无需安装任何东西，打开上面的局域网地址即可登录；');
    console.log('  若 Windows 防火墙弹窗请选择「允许访问」（专用网络）。切换到不同 Wi-Fi 后 IP 可能变化。');
  } else {
    console.log('  当前仅本机可访问（HOST=127.0.0.1）。需要其他电脑登录时请用默认 HOST=0.0.0.0 启动。');
  }
  console.log('');
  console.log('  演示账号（需在登录页输入账号与密码）：');
  console.log('    林小满   xiaoman / Xyzl@2026');
  console.log('    陈  屿   chenyu  / Xyzl@2026');
  console.log('');
  console.log('  账号、密码摘要与事务数据保存在 data/xyzl.db，上传照片保存在 data/uploads/；');
  console.log('  首次访问后可在 Chrome / Edge 地址栏安装为应用。');
  console.log('  按 Ctrl+C 停止服务。');
  console.log('');
});

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  app.close().then(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
