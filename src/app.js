/**
 * 科小包 · HTTP 服务
 * - /api/auth/*  账号密码认证（除 login/register 外均需有效会话）
 * - /api/*       业务接口，统一经过 requireAuth，未登录一律 401
 * - 其余           public/ 下的 PWA 静态资源（App Shell、Manifest、Service Worker）
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { AppStore } from './store.js';
import { HttpError } from './errors.js';
import {
  SESSION_COOKIE,
  parseCookies,
  buildSessionCookie,
  verifyPassword,
  burnPasswordCheck,
  normalizeUsername,
  validateUsername,
  validatePasswordStrength,
} from './auth.js';
import { CATEGORY_META, MEET_ZONES } from './agent.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJson(req, maxBytes = 128 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('error', () => reject(new HttpError(400, '请求读取失败')));
    req.on('end', () => {
      if (tooLarge) return reject(new HttpError(413, '请求内容过大'));
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new HttpError(400, '请求格式不正确'));
        }
        resolve(parsed);
      } catch {
        reject(new HttpError(400, '请求格式不正确'));
      }
    });
  });
}

const asString = (v) => (typeof v === 'string' ? v.trim() : '');

export function createApp({
  dbPath = path.resolve('data', 'xyzl.db'),
  publicDir = path.resolve('public'),
  uploadDir,
  matchDelayMs = Number(process.env.XYZL_MATCH_DELAY_MS ?? 650),
  secureCookies = process.env.COOKIE_SECURE === '1',
} = {}) {
  const resolvedUploadDir = uploadDir || path.join(path.dirname(dbPath === ':memory:' ? path.resolve('data', 'xyzl.db') : path.resolve(dbPath)), 'uploads');
  const store = new AppStore({ dbPath, matchDelayMs, uploadDir: resolvedUploadDir });
  const publicRoot = path.resolve(publicDir);

  async function handleApi(req, res, url) {
    const method = req.method || 'GET';
    const pathname = url.pathname;
    const json = (status, data, headers) => sendJson(res, status, data, headers);

    /* ----------------------------- 公开认证接口 ----------------------------- */
    if (pathname === '/api/health' && method === 'GET') {
      return json(200, { ok: true, service: '科小包', time: new Date().toISOString() });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) throw new HttpError(400, '请输入账号和密码');
      if (username.length > 40 || password.length > 128) throw new HttpError(401, '账号或密码不正确');
      const row = store.getUserByUsername(username);
      const passed = row ? verifyPassword(password, row.password_hash) : burnPasswordCheck(password);
      if (!passed) throw new HttpError(401, '账号或密码不正确，请检查后重试');
      const token = store.createSession(row.id);
      return json(
        200,
        { user: store.publicUser(row, { self: true }) },
        { 'Set-Cookie': buildSessionCookie(token, { secure: secureCookies }) },
      );
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readJson(req);
      const username = normalizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      const name = asString(body.name);
      const college = asString(body.college).slice(0, 20);
      if (!validateUsername(username)) throw new HttpError(400, '账号需为 3–20 位字母、数字或下划线');
      const strengthError = validatePasswordStrength(password);
      if (strengthError) throw new HttpError(400, strengthError);
      if (name.length < 2 || name.length > 12) throw new HttpError(400, '昵称需为 2–12 个字符');
      if (store.getUserByUsername(username)) throw new HttpError(409, '该账号已被注册，换一个试试');
      const row = store.createRegisteredUser({ username, password, name, college });
      const token = store.createSession(row.id);
      return json(
        201,
        { user: store.publicUser(row, { self: true }) },
        { 'Set-Cookie': buildSessionCookie(token, { secure: secureCookies }) },
      );
    }

    /* ----------------------------- 以下全部需要登录 ----------------------------- */
    const cookies = parseCookies(req);
    const sessionToken = cookies[SESSION_COOKIE];
    const userRow = sessionToken ? store.getSessionUser(sessionToken) : null;

    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (sessionToken) store.deleteSession(sessionToken);
      return json(200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', { clear: true, secure: secureCookies }) });
    }

    if (!userRow) throw new HttpError(401, '请先登录后再继续', 'UNAUTHENTICATED');
    const userId = userRow.id;

    if (pathname === '/api/auth/me' && method === 'GET') {
      return json(200, { user: store.publicUser(userRow, { self: true }) });
    }

    if (pathname === '/api/state' && method === 'GET') {
      return json(200, store.getState(userId));
    }

    if (pathname === '/api/me/schedule' && method === 'PUT') {
      const body = await readJson(req);
      const user = store.updateSchedule(userId, body.events);
      return json(200, { user, message: '日程已更新，AI 面交管家会按最新空档推荐' });
    }

    if (pathname === '/api/interests' && method === 'POST') {
      const body = await readJson(req);
      return json(201, { interest: store.saveInterest(userId, body), message: '已加入你的个性化日程' });
    }

    let interestMatch = pathname.match(/^\/api\/interests\/([\w-]+)$/);
    if (interestMatch && method === 'DELETE') {
      return json(200, store.deleteInterest(interestMatch[1], userId));
    }

    if (pathname === '/api/notifications/read' && method === 'POST') {
      store.markNotificationsRead(userId);
      return json(200, { ok: true });
    }

    if (pathname === '/api/supplies' && method === 'POST') {
      const body = await readJson(req, 12 * 1024 * 1024);
      const title = asString(body.title);
      const category = asString(body.category);
      const description = asString(body.description);
      const conditionLabel = asString(body.conditionLabel);
      const price = Number(body.price);
      if (title.length < 2 || title.length > 40) throw new HttpError(400, '标题需为 2–40 个字符');
      if (!CATEGORY_META[category]) throw new HttpError(400, '请选择有效的物品分类');
      if (!Number.isFinite(price) || price <= 0 || price > 99999) throw new HttpError(400, '请输入 0–99999 之间的有效价格');
      if (description.length > 300) throw new HttpError(400, '描述不能超过 300 个字符');
      if (conditionLabel.length > 24) throw new HttpError(400, '成色描述不能超过 24 个字符');
      const zones = Array.isArray(body.zones) ? body.zones.filter((z) => typeof z === 'string' && MEET_ZONES.includes(z)) : [];
      if (!zones.length) throw new HttpError(400, '请至少选择一个方便面交的区域');
      const images = store.saveImages(body.images);
      const supply = store.createSupply(userId, {
        title,
        category,
        price: Math.round(price * 100) / 100,
        description,
        conditionLabel,
        zones: [...new Set(zones)],
        images,
      });
      store.queueMatching('supply', supply.id);
      return json(201, { supply, matching: 'queued' });
    }

    if (pathname === '/api/demands' && method === 'POST') {
      const body = await readJson(req, 12 * 1024 * 1024);
      const rawText = asString(body.rawText);
      if (rawText.length < 4 || rawText.length > 300) throw new HttpError(400, '请用 4–300 个字符描述你要求购的东西');
      if (body.images != null && !Array.isArray(body.images)) throw new HttpError(400, '图片列表格式不正确');
      const images = store.saveImages(body.images);
      const demand = store.createDemand(userId, rawText, images);
      store.queueMatching('demand', demand.id);
      return json(201, { demand, matching: 'queued' });
    }

    let m = pathname.match(/^\/api\/matches\/([\w-]+)\/plan$/);
    if (m && method === 'POST') {
      return json(200, store.planMatch(m[1], userId));
    }

    m = pathname.match(/^\/api\/matches\/([\w-]+)\/messages\/read$/);
    if (m && method === 'POST') {
      return json(200, { ok: true, updated: store.markMessagesRead(m[1], userId) });
    }

    m = pathname.match(/^\/api\/matches\/([\w-]+)\/messages$/);
    if (m && method === 'POST') {
      const body = await readJson(req);
      if (typeof body.text !== 'string') throw new HttpError(400, '留言内容不能为空');
      return json(201, { message: store.sendMessage(m[1], userId, body.text) });
    }

    if (pathname === '/api/appointments' && method === 'POST') {
      const body = await readJson(req);
      const matchId = asString(body.matchId);
      const candidateKey = asString(body.candidateKey);
      if (!matchId || !candidateKey) throw new HttpError(400, '请选择一个面交时间方案');
      return json(201, { appointment: store.createAppointment(matchId, candidateKey, userId) });
    }

    m = pathname.match(/^\/api\/appointments\/([\w-]+)\/confirm$/);
    if (m && method === 'POST') {
      return json(200, store.confirmAppointment(m[1], userId));
    }

    m = pathname.match(/^\/api\/appointments\/([\w-]+)\/decline$/);
    if (m && method === 'POST') {
      return json(200, { appointment: store.declineAppointment(m[1], userId), locked: false });
    }

    m = pathname.match(/^\/api\/appointments\/([\w-]+)\/complete$/);
    if (m && method === 'POST') {
      return json(200, { appointment: store.completeAppointment(m[1], userId) });
    }

    m = pathname.match(/^\/api\/supplies\/([\w-]+)\/delist$/);
    if (m && method === 'POST') {
      return json(200, { supply: store.delistSupply(m[1], userId) });
    }

    m = pathname.match(/^\/api\/demands\/([\w-]+)\/withdraw$/);
    if (m && method === 'POST') {
      return json(200, { demand: store.withdrawDemand(m[1], userId) });
    }

    if (pathname === '/api/demo/reset' && method === 'POST') {
      store.resetDemoData();
      return json(200, { ok: true, message: '演示数据已恢复到初始状态' });
    }

    throw new HttpError(404, '接口不存在');
  }

  async function serveStatic(req, res, url) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, '不支持的请求方法');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      throw new HttpError(400, '地址格式不正确');
    }
    if (pathname === '/') pathname = '/index.html';
    // 禁止路径穿越：解析后的真实路径必须仍位于 public 内
    const target = path.resolve(publicRoot, `.${pathname}`);
    if (target !== publicRoot && !target.startsWith(publicRoot + path.sep)) throw new HttpError(403, '禁止访问');
    let stat;
    try {
      stat = await fs.promises.stat(target);
    } catch {
      throw new HttpError(404, '页面不存在');
    }
    if (!stat.isFile()) throw new HttpError(404, '页面不存在');
    const ext = path.extname(target).toLowerCase();
    const data = await fs.promises.readFile(target);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': data.length,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    };
    if (pathname === '/sw.js') {
      headers['Cache-Control'] = 'no-cache';
      headers['Service-Worker-Allowed'] = '/';
    } else if (ext === '.png' || ext === '.svg' || ext === '.ico') {
      headers['Cache-Control'] = 'public, max-age=86400';
    } else {
      headers['Cache-Control'] = 'no-cache';
    }
    res.writeHead(200, headers);
    res.end(method === 'HEAD' ? undefined : data);
  }

  /** 上传照片仅对已登录用户开放，随机文件名不可枚举，且带私有缓存头。 */
  async function serveUpload(req, res, url) {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, '不支持的请求方法');
    const token = parseCookies(req)[SESSION_COOKIE];
    const userRow = token ? store.getSessionUser(token) : null;
    if (!userRow) throw new HttpError(401, '请先登录后查看图片');
    const matched = url.pathname.match(/^\/uploads\/(img_[a-f0-9]{24}\.(?:jpg|png|webp))$/);
    if (!matched) throw new HttpError(404, '图片不存在');
    const filename = matched[1];
    const ext = path.extname(filename);
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    let data;
    try {
      data = await fs.promises.readFile(path.join(resolvedUploadDir, filename));
    } catch {
      throw new HttpError(404, '图片不存在或已被清理');
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': data.length,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    });
    res.end(method === 'HEAD' ? undefined : data);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    try {
      if (url.pathname.startsWith('/uploads/')) {
        await serveUpload(req, res, url);
      } else if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
      } else {
        await serveStatic(req, res, url);
      }
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message, ...(error.code ? { code: error.code } : {}) });
      } else {
        console.error('[server] 未处理的异常：', error);
        sendJson(res, 500, { error: '服务器开小差了，请稍后重试' });
      }
    }
  });

  return {
    server,
    store,
    close() {
      return new Promise((resolve) => {
        server.close(() => {
          store.close();
          resolve();
        });
        server.closeAllConnections?.();
      });
    },
  };
}
