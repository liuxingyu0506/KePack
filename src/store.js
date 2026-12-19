/**
 * SQLite 数据访问层（Node 24 内置 node:sqlite，无需安装原生依赖）。
 * - 账号密码只存 scrypt 摘要；会话只存令牌哈希。
 * - 供给、求购、撮合、面交约定、通知均持久化到 data/xyzl.db。
 */
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, sha256, newSessionToken, SESSION_TTL_MS } from './auth.js';
import { HttpError } from './errors.js';
import { SEED_USERS, SEED_SUPPLIES, SEED_DEMANDS, SEED_INTERESTS } from './data.js';
import {
  CATEGORY_META,
  MEET_ZONES,
  LEXICON,
  parseDemand,
  evaluateMatch,
  recommendSlots,
  getUpcomingMonday,
  addDaysYmd,
  WALK_MINUTES,
} from './agent.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar_text TEXT NOT NULL,
  avatar_tone TEXT NOT NULL,
  college TEXT NOT NULL DEFAULT '未填写学院',
  grade TEXT NOT NULL DEFAULT '在校生',
  verified INTEGER NOT NULL DEFAULT 1,
  mask_id TEXT NOT NULL DEFAULT '',
  campus TEXT NOT NULL DEFAULT '中国科学技术大学',
  bio TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0,
  home_location TEXT NOT NULL DEFAULT '宿舍区',
  schedule TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS supplies (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  original_price REAL,
  condition_label TEXT NOT NULL,
  description TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  zones TEXT NOT NULL DEFAULT '[]',
  cover_emoji TEXT NOT NULL DEFAULT '🎁',
  cover_tone TEXT NOT NULL DEFAULT 'mint',
  images TEXT NOT NULL DEFAULT '[]',
  meet_duration_min INTEGER NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS demands (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  raw_text TEXT NOT NULL,
  parsed TEXT NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  demand_id TEXT NOT NULL REFERENCES demands(id) ON DELETE CASCADE,
  supply_id TEXT NOT NULL REFERENCES supplies(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  reasons TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'SUGGESTED',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(demand_id, supply_id)
);
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  proposer_id TEXT NOT NULL,
  candidate TEXT NOT NULL,
  confirmed_by TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT NOT NULL DEFAULT 'home',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS interests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  supply_id TEXT NOT NULL REFERENCES supplies(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  start TEXT NOT NULL,
  end TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, supply_id)
);
CREATE INDEX IF NOT EXISTS idx_matches_buyer ON matches(buyer_id);
CREATE INDEX IF NOT EXISTS idx_matches_seller ON matches(seller_id);
CREATE INDEX IF NOT EXISTS idx_appointments_match ON appointments(match_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_match ON messages(match_id, created_at);
CREATE INDEX IF NOT EXISTS idx_interests_user ON interests(user_id, day, start);
`;

const NOW = () => new Date().toISOString();
const newId = (prefix) => `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
const SCHEDULE_LOCATIONS = Object.keys(WALK_MINUTES);
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * 站内事务留言的隐私过滤：手机号、邮箱、微信号、QQ 号等联系方式不会原样送达对方。
 * 时间地点、教材名称、金额等普通信息不受影响。
 */
export function maskContactInfo(input) {
  let text = String(input || '');
  text = text.replace(/(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d{9}(?!\d)/g, '[联系方式已隐藏]');
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[联系方式已隐藏]');
  text = text.replace(/((?:微信|weixin|wechat|vx|wx|v信|薇信)\s*(?:号)?\s*[:：]?\s*)[A-Za-z][-_A-Za-z0-9]{5,19}/gi, '$1[已隐藏]');
  text = text.replace(/((?:qq|扣扣)\s*(?:号)?\s*[:：]?\s*)\d{5,12}/gi, '$1[已隐藏]');
  text = text.replace(/(?<![\d¥￥.])\d{5,12}(?![\d元块%])/g, '[联系方式已隐藏]');
  return text;
}

/** 规范化并校验用户提交的日程，返回按星期、开始时间排序的新数组。 */
export function normalizeSchedule(input) {
  if (!Array.isArray(input)) throw new HttpError(400, '日程格式不正确');
  if (input.length > 40) throw new HttpError(400, '每周最多保存 40 项安排，请精简后再试');
  const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  const events = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') throw new HttpError(400, '日程中存在无效安排');
    const day = Number(raw.day);
    const title = String(raw.title || '').trim();
    const start = String(raw.start || '');
    const end = String(raw.end || '');
    const location = String(raw.location || '');
    const type = raw.type === 'activity' ? 'activity' : 'course';
    if (!Number.isInteger(day) || day < 0 || day > 4) throw new HttpError(400, '仅支持周一至周五的日程安排');
    if (title.length < 2 || title.length > 24) throw new HttpError(400, `安排名称「${title || '未命名'}」需为 2–24 个字符`);
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) throw new HttpError(400, '时间格式应为 HH:MM');
    if (toMin(start) >= toMin(end)) throw new HttpError(400, `「${title}」的结束时间必须晚于开始时间`);
    if (toMin(end) - toMin(start) < 5) throw new HttpError(400, `「${title}」至少需要 5 分钟`);
    if (!SCHEDULE_LOCATIONS.includes(location)) throw new HttpError(400, `「${title}」的地点不在校内支持列表中`);
    events.push({ day, start, end, title, location, type });
  }
  events.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  for (let i = 1; i < events.length; i += 1) {
    const prev = events[i - 1];
    const cur = events[i];
    if (prev.day === cur.day && cur.start < prev.end) {
      throw new HttpError(400, `周${'一二三四五'[cur.day]}的「${prev.title}」与「${cur.title}」时间重叠，请调整后再保存`);
    }
  }
  return events;
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/** 从文本中抽取词典规范关键词（用于新发布供给的自动标签）。 */
function extractKeywords(text) {
  const lower = String(text || '').toLowerCase();
  return Object.keys(LEXICON).filter((key) =>
    LEXICON[key].some((alias) => lower.includes(alias.toLowerCase())),
  );
}

function guessCover(title, category) {
  const meta = CATEGORY_META[category] || CATEGORY_META.other;
  const rules = [
    [/台灯|小灯|夜灯|护眼灯/, '💡'],
    [/耳机|音箱|音响/, '🎧'],
    [/键盘/, '⌨️'],
    [/鼠标/, '🖱️'],
    [/充电宝/, '🔋'],
    [/平板/, '📱'],
    [/帆布包|托特包|包包/, '👜'],
    [/球拍|羽毛球/, '🏸'],
    [/相机|拍立得/, '📷'],
    [/置物架|收纳/, '🧺'],
    [/高数|数学/, '📘'],
    [/英语|真题|考研/, '📝'],
  ];
  for (const [re, emoji] of rules) if (re.test(title)) return emoji;
  return meta.emoji;
}

export class AppStore {
  constructor({ dbPath, matchDelayMs = 650, uploadDir } = {}) {
    this.dbPath = dbPath;
    this.matchDelayMs = matchDelayMs;
    this.uploadDir = uploadDir || path.resolve('data', 'uploads');
    if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
    this.ensureColumn('supplies', 'images', "TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn('demands', 'images', "TEXT NOT NULL DEFAULT '[]'");
    this.timers = new Set();
    this.closed = false;
    this.seedIfEmpty();
  }

  /** 轻量迁移：让旧版本数据库自动补齐新列。 */
  ensureColumn(table, column, definition) {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!columns.includes(column)) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }

  close() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.closed = true;
    try {
      this.db.close();
    } catch {
      /* already closed */
    }
  }

  /* ----------------------------- 种子与重置 ----------------------------- */

  seedIfEmpty() {
    const userCount = this.db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    if (userCount === 0) this.seedUsers();
    const supplyCount = this.db.prepare('SELECT COUNT(*) AS c FROM supplies').get().c;
    const demandCount = this.db.prepare('SELECT COUNT(*) AS c FROM demands').get().c;
    if (supplyCount === 0 && demandCount === 0) this.seedMarketplace();
  }

  seedUsers() {
    const now = NOW();
    const insert = this.db.prepare(`
      INSERT INTO users (id, username, password_hash, name, avatar_text, avatar_tone, college, grade,
        verified, mask_id, campus, bio, demo, home_location, schedule, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of SEED_USERS) {
      insert.run(
        u.id,
        u.username,
        hashPassword(u.password),
        u.name,
        u.avatarText,
        u.avatarTone,
        u.college,
        u.grade,
        u.verified ? 1 : 0,
        u.maskId,
        u.campus,
        u.bio,
        u.demo ? 1 : 0,
        u.homeLocation || '宿舍区',
        JSON.stringify(u.schedule || []),
        now,
      );
    }
  }

  seedMarketplace() {
    const nowMs = Date.now();
    const weekStart = getUpcomingMonday();
    const insertSupply = this.db.prepare(`
      INSERT INTO supplies (id, owner_id, title, category, price, original_price, condition_label, description,
        tags, zones, cover_emoji, cover_tone, images, meet_duration_min, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)
    `);
    for (const s of SEED_SUPPLIES) {
      const created = new Date(nowMs - (s.minutesAgo || 0) * 60000).toISOString();
      insertSupply.run(
        s.id,
        s.ownerId,
        s.title,
        s.category,
        s.price,
        s.originalPrice ?? null,
        s.conditionLabel,
        s.description,
        JSON.stringify(s.tags || []),
        JSON.stringify(s.zones || []),
        s.coverEmoji,
        s.coverTone,
        JSON.stringify(s.images || []),
        s.meetDurationMin || 15,
        created,
        created,
      );
    }
    const insertDemand = this.db.prepare(`
      INSERT INTO demands (id, owner_id, raw_text, parsed, images, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)
    `);
    for (const d of SEED_DEMANDS) {
      const created = new Date(nowMs - (d.minutesAgo || 0) * 60000).toISOString();
      const parsed = parseDemand(d.rawText, weekStart);
      insertDemand.run(d.id, d.ownerId, d.rawText, JSON.stringify(parsed), JSON.stringify(d.images || []), created, created);
    }
    this.seedInterests();
  }

  /** 为演示账号写入初始的「感兴趣日程」，冷启动即可展示个性化推荐。 */
  seedInterests() {
    const nowMs = Date.now();
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO interests (id, user_id, supply_id, day, start, end, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    for (const item of SEED_INTERESTS) {
      insert.run(item.id, item.userId, item.supplyId, item.day, item.start, item.end, item.note || '', new Date(nowMs - (item.minutesAgo || 0) * 60000).toISOString());
    }
  }

  /** 重置集市业务数据（不动账号、密码与会话）。 */
  resetDemoData() {
    this.db.exec('DELETE FROM interests; DELETE FROM messages; DELETE FROM notifications; DELETE FROM appointments; DELETE FROM matches; DELETE FROM demands; DELETE FROM supplies;');
    // 演示账号的课表也恢复到初始版本，方便反复演示个性化排程。
    for (const seed of SEED_USERS.filter((u) => u.demo)) {
      this.db.prepare('UPDATE users SET schedule = ?, home_location = ? WHERE id = ?').run(
        JSON.stringify(seed.schedule || []),
        seed.homeLocation || '宿舍区',
        seed.id,
      );
    }
    // 清理不再被引用的上传图片，重置后的演示环境保持干净。
    try {
      if (fs.existsSync(this.uploadDir)) {
        for (const name of fs.readdirSync(this.uploadDir)) {
          if (/^img_[a-f0-9]{24}\.(jpg|png|webp)$/.test(name)) fs.rmSync(path.join(this.uploadDir, name), { force: true });
        }
      }
    } catch (error) {
      console.warn('[uploads] 清理演示图片失败：', error.message);
    }
    this.seedMarketplace();
  }

  /* ----------------------------- 账号与会话 ----------------------------- */

  getUserById(id) {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  }

  getUserByUsername(username) {
    return this.db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  }

  publicUser(row, { self = false } = {}) {
    if (!row) return null;
    const base = {
      id: row.id,
      name: row.name,
      avatarText: row.avatar_text,
      avatarTone: row.avatar_tone,
      college: row.college,
      grade: row.grade,
      verified: Boolean(row.verified),
      maskId: row.mask_id,
      campus: row.campus,
      bio: row.bio,
      demo: Boolean(row.demo),
    };
    if (self) {
      base.username = row.username;
      base.schedule = parseJson(row.schedule, []);
      base.homeLocation = row.home_location;
      base.createdAt = row.created_at;
    }
    return base;
  }

  createRegisteredUser({ username, password, name, college }) {
    const id = newId('u');
    const now = NOW();
    const tones = ['amber', 'teal', 'rose', 'blue', 'violet'];
    const tone = tones[Math.floor(Math.random() * tones.length)];
    const maskId = `20${new Date().getFullYear() % 100}****${String(Math.floor(Math.random() * 90 + 10))}`;
    this.db
      .prepare(
        `INSERT INTO users (id, username, password_hash, name, avatar_text, avatar_tone, college, grade,
          verified, mask_id, campus, bio, demo, home_location, schedule, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, '在校生', 1, ?, '中国科学技术大学', '', 0, '宿舍区', '[]', ?)`,
      )
      .run(id, username, hashPassword(password), name, name.slice(0, 1), tone, college || '未填写学院', maskId, now);
    return this.getUserById(id);
  }

  createSession(userId) {
    const token = newSessionToken();
    const now = Date.now();
    this.db
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(sha256(token), userId, now + SESSION_TTL_MS, now);
    // 清理过期会话，避免无限增长
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    return token;
  }

  getSessionUser(token) {
    if (!token) return null;
    const row = this.db
      .prepare(
        `SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
      )
      .get(sha256(token));
    if (!row) return null;
    if (Number(row.expires_at) <= Date.now()) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
      return null;
    }
    return row;
  }

  deleteSession(token) {
    if (!token) return;
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  }

  /* ----------------------------- 个性化日程 ----------------------------- */

  /** 用用户提交的新日程整体替换其个人的忙碌时段（仅本人可改）。 */
  updateSchedule(userId, input) {
    const events = normalizeSchedule(input);
    this.db.prepare('UPDATE users SET schedule = ? WHERE id = ?').run(JSON.stringify(events), userId);
    return this.publicUser(this.getUserById(userId), { self: true });
  }

  /* ----------------------------- 行映射 ----------------------------- */

  mapSupply(row) {
    if (!row) return null;
    return {
      id: row.id,
      ownerId: row.owner_id,
      title: row.title,
      category: row.category,
      price: Number(row.price),
      originalPrice: row.original_price == null ? null : Number(row.original_price),
      conditionLabel: row.condition_label,
      description: row.description,
      tags: parseJson(row.tags, []),
      zones: parseJson(row.zones, []),
      coverEmoji: row.cover_emoji,
      coverTone: row.cover_tone,
      images: parseJson(row.images, []),
      meetDurationMin: row.meet_duration_min,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  mapDemand(row) {
    if (!row) return null;
    return {
      id: row.id,
      ownerId: row.owner_id,
      rawText: row.raw_text,
      parsed: parseJson(row.parsed, {}),
      images: parseJson(row.images, []),
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  mapMatch(row) {
    if (!row) return null;
    return {
      id: row.id,
      demandId: row.demand_id,
      supplyId: row.supply_id,
      buyerId: row.buyer_id,
      sellerId: row.seller_id,
      score: row.score,
      reasons: parseJson(row.reasons, []),
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  mapAppointment(row) {
    if (!row) return null;
    return {
      id: row.id,
      matchId: row.match_id,
      proposerId: row.proposer_id,
      candidate: parseJson(row.candidate, {}),
      confirmedBy: parseJson(row.confirmed_by, []),
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      completedAt: row.completed_at || null,
    };
  }

  mapMessage(row) {
    if (!row) return null;
    return {
      id: row.id,
      matchId: row.match_id,
      senderId: row.sender_id,
      body: row.body,
      readAt: row.read_at || null,
      createdAt: row.created_at,
    };
  }

  mapInterest(row) {
    if (!row) return null;
    return {
      id: row.id,
      userId: row.user_id,
      supplyId: row.supply_id,
      day: row.day,
      start: row.start,
      end: row.end,
      note: row.note || '',
      createdAt: row.created_at,
    };
  }

  getSupply(id) {
    return this.mapSupply(this.db.prepare('SELECT * FROM supplies WHERE id = ?').get(id));
  }

  getDemand(id) {
    return this.mapDemand(this.db.prepare('SELECT * FROM demands WHERE id = ?').get(id));
  }

  getMatch(id) {
    return this.mapMatch(this.db.prepare('SELECT * FROM matches WHERE id = ?').get(id));
  }

  getAppointment(id) {
    return this.mapAppointment(this.db.prepare('SELECT * FROM appointments WHERE id = ?').get(id));
  }

  /* ----------------------------- 通知 ----------------------------- */

  addNotification(userId, { type, title, body, link = 'home' }) {
    this.db
      .prepare(
        'INSERT INTO notifications (id, user_id, type, title, body, link, read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
      )
      .run(newId('n'), userId, type, title, body, link, NOW());
  }

  markNotificationsRead(userId) {
    this.db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(userId);
  }

  /* ----------------------------- 站内事务留言 ----------------------------- */

  /** 仅撮合双方可留言；联系方式在入库前脱敏，避免变相交换微信 / 手机号。 */
  sendMessage(matchId, userId, text) {
    const match = this.getMatch(matchId);
    const otherId = this.requireMatchParticipant(match, userId);
    if (!['SUGGESTED', 'INVITED', 'LOCKED'].includes(match.status)) {
      throw new HttpError(409, '这段事务留言已归档，只能查看历史消息');
    }
    const raw = String(text || '').trim();
    if (raw.length < 1) throw new HttpError(400, '留言内容不能为空');
    if (raw.length > 300) throw new HttpError(400, '单条留言不能超过 300 个字符');
    const body = maskContactInfo(raw);
    const now = NOW();
    const id = newId('msg');
    this.db
      .prepare('INSERT INTO messages (id, match_id, sender_id, body, read_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)')
      .run(id, matchId, userId, body, now);
    const sender = this.getUserById(userId);
    const preview = body.length > 60 ? `${body.slice(0, 60)}…` : body;
    this.addNotification(otherId, {
      type: 'message',
      title: '收到一条事务留言',
      body: `${sender?.name || '对方'}：${preview}`,
      link: `chat:${matchId}`,
    });
    return this.mapMessage(this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
  }

  /** 对方打开会话时，把发给自己的消息标记为已读。 */
  markMessagesRead(matchId, userId) {
    const match = this.getMatch(matchId);
    this.requireMatchParticipant(match, userId);
    const now = NOW();
    const info = this.db
      .prepare('UPDATE messages SET read_at = ? WHERE match_id = ? AND sender_id != ? AND read_at IS NULL')
      .run(now, matchId, userId);
    // 打开会话即视为已查看对应的留言通知，避免右上角红点残留。
    this.db
      .prepare("UPDATE notifications SET read = 1 WHERE user_id = ? AND type = 'message' AND link = ?")
      .run(userId, `chat:${matchId}`);
    return info.changes || 0;
  }

  /* ----------------------------- 感兴趣日程与个性化推荐 ----------------------------- */

  /** 把一件在售闲置加入/更新到本人的兴趣日程（软提醒，不占用 Agent 的硬性空闲时段）。 */
  saveInterest(userId, input) {
    const supplyId = String(input?.supplyId || '');
    const supply = this.getSupply(supplyId);
    if (!supply) throw new HttpError(404, '没有找到这件闲置');
    if (supply.ownerId === userId) throw new HttpError(400, '这是你自己发布的闲置，不需要加入兴趣日程');
    if (supply.status !== 'ACTIVE') throw new HttpError(409, '这件好物已不在售，不能再加入兴趣日程');
    const day = Number(input.day);
    const start = String(input.start || '');
    const end = String(input.end || '');
    const note = String(input.note || '').trim();
    if (!Number.isInteger(day) || day < 0 || day > 4) throw new HttpError(400, '请选择周一至周五中的一天');
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) throw new HttpError(400, '时间格式应为 HH:MM');
    const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
    if (toMin(start) >= toMin(end)) throw new HttpError(400, '结束时间必须晚于开始时间');
    if (toMin(end) - toMin(start) < 5) throw new HttpError(400, '兴趣日程至少需要 5 分钟');
    if (note.length > 60) throw new HttpError(400, '备注不能超过 60 个字符');
    const user = this.getUserById(userId);
    const hard = parseJson(user.schedule, []);
    const clash = hard.find((e) => e.day === day && start < e.end && end > e.start);
    if (clash) throw new HttpError(400, `这个时间与你的「${clash.title}」（${clash.start}–${clash.end}）重叠，请换个空闲时间`);
    const others = this.db.prepare('SELECT * FROM interests WHERE user_id = ? AND supply_id != ?').all(userId, supplyId);
    const otherClash = others.find((i) => i.day === day && start < i.end && end > i.start);
    if (otherClash) {
      const otherSupply = this.getSupply(otherClash.supply_id);
      throw new HttpError(400, `这个时间已有兴趣日程「${otherSupply?.title || '其他好物'}」，请错开时间`);
    }
    const existing = this.db.prepare('SELECT * FROM interests WHERE user_id = ? AND supply_id = ?').get(userId, supplyId);
    if (existing) {
      this.db.prepare('UPDATE interests SET day = ?, start = ?, end = ?, note = ? WHERE id = ?').run(day, start, end, note, existing.id);
      return this.mapInterest(this.db.prepare('SELECT * FROM interests WHERE id = ?').get(existing.id));
    }
    const id = newId('i');
    this.db
      .prepare('INSERT INTO interests (id, user_id, supply_id, day, start, end, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, userId, supplyId, day, start, end, note, NOW());
    return this.mapInterest(this.db.prepare('SELECT * FROM interests WHERE id = ?').get(id));
  }

  deleteInterest(interestId, userId) {
    const row = this.db.prepare('SELECT * FROM interests WHERE id = ?').get(interestId);
    if (!row) throw new HttpError(404, '没有找到这条兴趣日程');
    if (row.user_id !== userId) throw new HttpError(403, '只能移除自己的兴趣日程');
    this.db.prepare('DELETE FROM interests WHERE id = ?').run(interestId);
    return { ok: true, id: interestId };
  }

  /**
   * 可解释的个性化推荐：以用户主动加入日程的闲置为显式兴趣信号，
   * 按「品类偏好 + 标签重合」排序尚未关注的在售好物；没有兴趣信号时按上架时间返回冷启动推荐。
   */
  buildRecommendations(userId, interests, supplies) {
    const byId = new Map(supplies.map((s) => [s.id, s]));
    const interestSupplies = interests.map((i) => byId.get(i.supplyId)).filter(Boolean);
    const categoryCounts = new Map();
    const tagCounts = new Map();
    for (const s of interestSupplies) {
      categoryCounts.set(s.category, (categoryCounts.get(s.category) || 0) + 1);
      for (const tag of new Set(s.tags || [])) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
    const categories = [...categoryCounts.entries()]
      .map(([category, count]) => ({ category, label: CATEGORY_META[category]?.label || '其他好物', count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
    const tags = [...tagCounts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
    const interestedIds = new Set(interests.map((i) => i.supplyId));
    const items = [];
    for (const supply of supplies) {
      if (supply.status !== 'ACTIVE' || supply.ownerId === userId || interestedIds.has(supply.id)) continue;
      const catCount = categoryCounts.get(supply.category) || 0;
      const sharedTags = [...new Set(supply.tags || [])].filter((t) => tagCounts.has(t)).sort((a, b) => tagCounts.get(b) - tagCounts.get(a) || a.localeCompare(b));
      let raw = 0;
      if (catCount) raw += 50 + Math.min(10, (catCount - 1) * 5);
      for (const tag of sharedTags) raw += 16 * tagCounts.get(tag);
      const score = raw > 0 ? Math.min(98, Math.max(60, Math.round(raw))) : 0;
      const reasons = [];
      if (catCount) reasons.push(`因为你关注了「${CATEGORY_META[supply.category]?.label || '其他好物'}」`);
      if (sharedTags.length) reasons.push(`命中你的兴趣标签：${sharedTags.slice(0, 2).map((t) => `#${t}`).join('、')}`);
      items.push({ supplyId: supply.id, score, personalized: raw > 0, reasons });
    }
    items.sort((a, b) => b.score - a.score || (byId.get(b.supplyId)?.createdAt || '').localeCompare(byId.get(a.supplyId)?.createdAt || ''));
    return {
      profile: { hasInterests: interests.length > 0, interestCount: interests.length, categories, topTags: tags.slice(0, 4).map((t) => t.tag) },
      items,
    };
  }

  /* ----------------------------- 集市发布 ----------------------------- */

  /**
   * 校验并保存客户端压缩后的图片（data URL）。只接受真实的 JPEG / PNG / WebP 魔数，
   * 文件名由服务端随机生成，避免伪造类型、路径穿越或可执行内容。
   */
  saveImages(dataUrls) {
    if (dataUrls == null) return [];
    if (!Array.isArray(dataUrls)) throw new HttpError(400, '图片列表格式不正确');
    if (dataUrls.length > 3) throw new HttpError(400, '最多上传 3 张照片，请精选后重试');
    // 先完整校验全部图片，再统一落盘，避免中途失败留下孤儿文件。
    const pendingFiles = [];
    for (const item of dataUrls) {
      if (typeof item !== 'string' || item.length > 4.5 * 1024 * 1024) throw new HttpError(400, '单张图片过大，请重新选择');
      const match = item.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw new HttpError(400, '仅支持 JPG、PNG 或 WebP 图片，请重新选择');
      const mime = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (!buffer.length || buffer.length > 2.5 * 1024 * 1024) throw new HttpError(400, '单张照片压缩后不能超过 2.5MB');
      let detected = '';
      if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) detected = 'jpeg';
      else if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) detected = 'png';
      else if (buffer.length > 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') detected = 'webp';
      if (detected !== mime) throw new HttpError(400, '图片内容与格式不符，已拒绝保存');
      const ext = mime === 'jpeg' ? 'jpg' : mime;
      const filename = `img_${randomUUID().replaceAll('-', '').slice(0, 24)}.${ext}`;
      pendingFiles.push({ filename, buffer });
    }
    fs.mkdirSync(this.uploadDir, { recursive: true });
    const saved = [];
    const written = [];
    try {
      for (const { filename, buffer } of pendingFiles) {
        fs.writeFileSync(path.join(this.uploadDir, filename), buffer, { flag: 'wx' });
        written.push(filename);
        saved.push(`/uploads/${filename}`);
      }
    } catch (error) {
      for (const filename of written) {
        try { fs.rmSync(path.join(this.uploadDir, filename), { force: true }); } catch { /* ignore */ }
      }
      throw error;
    }
    return saved;
  }

  createSupply(userId, input) {
    const meta = CATEGORY_META[input.category];
    const title = String(input.title || '').trim();
    const description = String(input.description || '').trim();
    const conditionLabel = String(input.conditionLabel || '').trim() || '成色良好';
    const zones = Array.isArray(input.zones) ? input.zones.filter((z) => MEET_ZONES.includes(z)) : [];
    const tags = [...new Set(extractKeywords(`${title} ${description} ${conditionLabel}`))];
    const id = newId('s');
    const now = NOW();
    const images = Array.isArray(input.images) ? input.images.filter((x) => typeof x === 'string') : [];
    this.db
      .prepare(
        `INSERT INTO supplies (id, owner_id, title, category, price, original_price, condition_label, description,
          tags, zones, cover_emoji, cover_tone, images, meet_duration_min, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 15, 'ACTIVE', ?, ?)`,
      )
      .run(
        id,
        userId,
        title,
        input.category,
        Number(input.price),
        input.originalPrice != null ? Number(input.originalPrice) : null,
        conditionLabel,
        description,
        JSON.stringify(tags),
        JSON.stringify(zones),
        guessCover(title, input.category),
        meta.tone,
        JSON.stringify(images),
        now,
        now,
      );
    return this.getSupply(id);
  }

  createDemand(userId, rawText, images = []) {
    const id = newId('d');
    const now = NOW();
    const parsed = parseDemand(rawText, getUpcomingMonday());
    this.db
      .prepare(
        `INSERT INTO demands (id, owner_id, raw_text, parsed, images, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      )
      .run(id, userId, rawText, JSON.stringify(parsed), JSON.stringify(images.filter((x) => typeof x === 'string')), now, now);
    return this.getDemand(id);
  }

  /* ----------------------------- 双向异步撮合 ----------------------------- */

  queueMatching(kind, id) {
    if (this.closed) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.closed) return;
      try {
        if (kind === 'supply') this.runMatchingForSupply(id);
        else this.runMatchingForDemand(id);
      } catch (error) {
        console.error('[matching] 异步撮合失败：', error);
      }
    }, this.matchDelayMs);
    this.timers.add(timer);
  }

  insertMatchIfNew(supply, demand, evaluation) {
    const now = NOW();
    const info = this.db
      .prepare(
        `INSERT OR IGNORE INTO matches (id, demand_id, supply_id, buyer_id, seller_id, score, reasons, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'SUGGESTED', ?, ?)`,
      )
      .run(
        newId('m'),
        demand.id,
        supply.id,
        demand.ownerId,
        supply.ownerId,
        evaluation.score,
        JSON.stringify(evaluation.reasons),
        now,
        now,
      );
    return info.changes > 0;
  }

  runMatchingForSupply(supplyId) {
    const supply = this.getSupply(supplyId);
    if (!supply || supply.status !== 'ACTIVE') return 0;
    const owner = this.getUserById(supply.ownerId);
    const demands = this.db.prepare("SELECT * FROM demands WHERE status = 'ACTIVE'").all().map((r) => this.mapDemand(r));
    let created = 0;
    for (const demand of demands) {
      if (demand.ownerId === supply.ownerId) continue;
      const evaluation = evaluateMatch(supply, demand);
      if (!evaluation) continue;
      if (!this.insertMatchIfNew(supply, demand, evaluation)) continue;
      created += 1;
      const buyer = this.getUserById(demand.ownerId);
      this.addNotification(supply.ownerId, {
        type: 'match_supply',
        title: '你的闲置，正好有人需要',
        body: `「${supply.title}」匹配到${buyer?.name || '一位同学'}的求购，匹配度 ${evaluation.score}%。`,
        link: 'matches',
      });
      this.addNotification(demand.ownerId, {
        type: 'match_demand',
        title: '发现一件匹配你求购的好物',
        body: `「${supply.title}」¥${supply.price} 命中你的求购，匹配度 ${evaluation.score}%。`,
        link: 'matches',
      });
    }
    return created;
  }

  runMatchingForDemand(demandId) {
    const demand = this.getDemand(demandId);
    if (!demand || demand.status !== 'ACTIVE') return 0;
    const buyer = this.getUserById(demand.ownerId);
    const supplies = this.db.prepare("SELECT * FROM supplies WHERE status = 'ACTIVE'").all().map((r) => this.mapSupply(r));
    let created = 0;
    for (const supply of supplies) {
      if (supply.ownerId === demand.ownerId) continue;
      const evaluation = evaluateMatch(supply, demand);
      if (!evaluation) continue;
      if (!this.insertMatchIfNew(supply, demand, evaluation)) continue;
      created += 1;
      const seller = this.getUserById(supply.ownerId);
      this.addNotification(demand.ownerId, {
        type: 'match_demand',
        title: '你的求购，匹配到一件好物',
        body: `「${supply.title}」¥${supply.price} · ${seller?.name || '同学'}，匹配度 ${evaluation.score}%。`,
        link: 'matches',
      });
      this.addNotification(supply.ownerId, {
        type: 'match_supply',
        title: '有人正在求购你的闲置',
        body: `${buyer?.name || '一位同学'}的求购与「${supply.title}」高度匹配，匹配度 ${evaluation.score}%。`,
        link: 'matches',
      });
    }
    return created;
  }

  /* ----------------------------- 面交协调与履约 ----------------------------- */

  requireMatchParticipant(match, userId) {
    if (!match) throw new HttpError(404, '没有找到这条撮合记录');
    if (match.buyerId !== userId && match.sellerId !== userId) throw new HttpError(403, '你无权查看或操作这条撮合');
    return match.buyerId === userId ? match.sellerId : match.buyerId;
  }

  planMatch(matchId, userId) {
    const match = this.getMatch(matchId);
    this.requireMatchParticipant(match, userId);
    if (match.status !== 'SUGGESTED') throw new HttpError(409, '当前撮合阶段已变化，请刷新后重试');
    const supply = this.getSupply(match.supplyId);
    const demand = this.getDemand(match.demandId);
    if (!supply || !demand) throw new HttpError(404, '撮合关联的供给或求购不存在');
    const users = {};
    for (const row of this.db.prepare('SELECT * FROM users').all()) {
      users[row.id] = { ...this.publicUser(row, { self: true }), schedule: parseJson(row.schedule, []) };
    }
    const weekStart = getUpcomingMonday();
    const result = recommendSlots({ weekStart, supply, demand, users });
    return {
      matchId,
      weekStart,
      generatedAt: NOW(),
      candidates: result.candidates,
      message: result.candidates.length ? null : result.message,
    };
  }

  createAppointment(matchId, candidateKey, userId) {
    const match = this.getMatch(matchId);
    const otherId = this.requireMatchParticipant(match, userId);
    if (match.status === 'INVITED') throw new HttpError(409, '这条撮合已经发起过面交邀请了，请到日程页查看');
    if (match.status !== 'SUGGESTED') throw new HttpError(409, '当前撮合已完成或已关闭，无法再发起邀请');
    const plan = this.planMatch(matchId, userId);
    const candidate = plan.candidates.find((c) => c.key === candidateKey);
    if (!candidate) throw new HttpError(400, '所选时间已不可用，请让 Agent 重新协调');

    const id = newId('a');
    const now = NOW();
    this.db
      .prepare(
        `INSERT INTO appointments (id, match_id, proposer_id, candidate, confirmed_by, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      )
      .run(id, matchId, userId, JSON.stringify(candidate), JSON.stringify([userId]), now, now);
    this.db.prepare("UPDATE matches SET status = 'INVITED', updated_at = ? WHERE id = ?").run(now, matchId);

    const supply = this.getSupply(match.supplyId);
    const proposer = this.getUserById(userId);
    this.addNotification(otherId, {
      type: 'appointment_invite',
      title: '收到一个面交邀请',
      body: `${proposer?.name || '对方'} 选择了「${supply?.title || '闲置物品'}」的面交时间：${candidate.date.slice(5)} ${candidate.start}–${candidate.end} · ${candidate.locationName}，等你确认。`,
      link: 'schedule',
    });
    return this.getAppointment(id);
  }

  confirmAppointment(appointmentId, userId) {
    const appt = this.getAppointment(appointmentId);
    if (!appt) throw new HttpError(404, '没有找到这个面交约定');
    const match = this.getMatch(appt.matchId);
    this.requireMatchParticipant(match, userId);
    if (appt.status !== 'PENDING') throw new HttpError(409, '这个面交邀请已经处理过了');
    if (appt.confirmedBy.includes(userId)) throw new HttpError(409, '你已确认过这个时间，等待对方确认即可');

    const confirmedBy = [...appt.confirmedBy, userId];
    const now = NOW();
    const otherId = match.buyerId === userId ? match.sellerId : match.buyerId;
    const supply = this.getSupply(match.supplyId);
    const demand = this.getDemand(match.demandId);
    const candidate = appt.candidate;
    const bothConfirmed = confirmedBy.includes(match.buyerId) && confirmedBy.includes(match.sellerId);

    if (!bothConfirmed) {
      this.db
        .prepare('UPDATE appointments SET confirmed_by = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(confirmedBy), now, appointmentId);
      const confirmer = this.getUserById(userId);
      this.addNotification(otherId, {
        type: 'appointment_confirmed',
        title: '对方已确认面交时间',
        body: `${confirmer?.name || '对方'} 确认了 ${candidate.date.slice(5)} ${candidate.start}–${candidate.end} · ${candidate.locationName}，快去查看面交凭证吧。`,
        link: 'schedule',
      });
      return { appointment: this.getAppointment(appointmentId), locked: false };
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare("UPDATE appointments SET confirmed_by = ?, status = 'CONFIRMED', updated_at = ? WHERE id = ?")
        .run(JSON.stringify(confirmedBy), now, appointmentId);
      this.db.prepare("UPDATE matches SET status = 'LOCKED', updated_at = ? WHERE id = ?").run(now, match.id);
      this.db.prepare("UPDATE supplies SET status = 'RESERVED', updated_at = ? WHERE id = ?").run(now, match.supplyId);
      this.db.prepare("UPDATE demands SET status = 'RESERVED', updated_at = ? WHERE id = ?").run(now, match.demandId);

      // 同一物品/同一求购一旦锁定，其余推荐自动关闭，未处理的其他面交邀请一并取消。
      const otherOpen = this.db
        .prepare("SELECT id FROM matches WHERE id != ? AND status IN ('SUGGESTED','INVITED') AND (supply_id = ? OR demand_id = ?)")
        .all(match.id, match.supplyId, match.demandId)
        .map((r) => r.id);
      for (const mid of otherOpen) {
        this.db.prepare("UPDATE matches SET status = 'CLOSED', updated_at = ? WHERE id = ?").run(now, mid);
        this.db
          .prepare("UPDATE appointments SET status = 'CANCELLED', updated_at = ? WHERE match_id = ? AND status = 'PENDING'")
          .run(now, mid);
      }
      const body = `「${supply.title}」已为你们锁定：${candidate.date.slice(5)} ${candidate.start}–${candidate.end} · ${candidate.locationName}，请按时到场。`;
      for (const uid of [match.buyerId, match.sellerId]) {
        this.addNotification(uid, { type: 'appointment_locked', title: '面交时间已锁定', body, link: 'schedule' });
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return { appointment: this.getAppointment(appointmentId), locked: true };
  }

  declineAppointment(appointmentId, userId) {
    const appt = this.getAppointment(appointmentId);
    if (!appt) throw new HttpError(404, '没有找到这个面交约定');
    const match = this.getMatch(appt.matchId);
    const otherId = this.requireMatchParticipant(match, userId);
    if (appt.status !== 'PENDING') throw new HttpError(409, '这个面交邀请已经处理过了');
    if (appt.proposerId === userId) throw new HttpError(403, '发起方不能婉拒自己的邀请，请等待对方确认或婉拒');
    const now = NOW();
    this.db.prepare("UPDATE appointments SET status = 'DECLINED', updated_at = ? WHERE id = ?").run(now, appointmentId);
    this.db.prepare("UPDATE matches SET status = 'SUGGESTED', updated_at = ? WHERE id = ?").run(now, match.id);
    const supply = this.getSupply(match.supplyId);
    const decliner = this.getUserById(userId);
    this.addNotification(otherId, {
      type: 'appointment_declined',
      title: '面交邀请被婉拒了',
      body: `${decliner?.name || '对方'} 觉得这个时间不太合适，「${supply?.title || '该物品'}」已回到撮合中心，可以让 Agent 重新协调其他空档。`,
      link: 'matches',
    });
    return this.getAppointment(appointmentId);
  }

  completeAppointment(appointmentId, userId) {
    const appt = this.getAppointment(appointmentId);
    if (!appt) throw new HttpError(404, '没有找到这个面交约定');
    const match = this.getMatch(appt.matchId);
    const otherId = this.requireMatchParticipant(match, userId);
    if (appt.status !== 'CONFIRMED') throw new HttpError(409, '只有已锁定的面交约定才能确认完成');
    const now = NOW();
    const supply = this.getSupply(match.supplyId);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare("UPDATE appointments SET status = 'COMPLETED', updated_at = ?, completed_at = ? WHERE id = ?")
        .run(now, now, appointmentId);
      this.db.prepare("UPDATE matches SET status = 'COMPLETED', updated_at = ? WHERE id = ?").run(now, match.id);
      this.db.prepare("UPDATE supplies SET status = 'SOLD', updated_at = ? WHERE id = ?").run(now, match.supplyId);
      this.db.prepare("UPDATE demands SET status = 'COMPLETED', updated_at = ? WHERE id = ?").run(now, match.demandId);
      this.addNotification(otherId, {
        type: 'appointment_completed',
        title: '面交完成，好物继续流转',
        body: `「${supply?.title || '闲置物品'}」已完成面交，状态已更新为已售出。感谢你们让好东西不闲置。`,
        link: 'schedule',
      });
      this.addNotification(userId, {
        type: 'appointment_completed',
        title: '本次面交已完成',
        body: `「${supply?.title || '闲置物品'}」已完成面交，可在面交日程中查看历史记录。`,
        link: 'schedule',
      });
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return this.getAppointment(appointmentId);
  }

  delistSupply(supplyId, userId) {
    const supply = this.getSupply(supplyId);
    if (!supply) throw new HttpError(404, '没有找到这件闲置');
    if (supply.ownerId !== userId) throw new HttpError(403, '只能下架自己发布的闲置');
    if (supply.status !== 'ACTIVE') throw new HttpError(409, '只有在售中的闲置可以下架');
    const now = NOW();
    this.db.prepare("UPDATE supplies SET status = 'DELISTED', updated_at = ? WHERE id = ?").run(now, supplyId);
    this.db
      .prepare("UPDATE matches SET status = 'CLOSED', updated_at = ? WHERE supply_id = ? AND status = 'SUGGESTED'")
      .run(now, supplyId);
    return this.getSupply(supplyId);
  }

  withdrawDemand(demandId, userId) {
    const demand = this.getDemand(demandId);
    if (!demand) throw new HttpError(404, '没有找到这条求购');
    if (demand.ownerId !== userId) throw new HttpError(403, '只能撤回自己发布的求购');
    if (demand.status !== 'ACTIVE') throw new HttpError(409, '只有在求购中的需求可以撤回');
    const now = NOW();
    this.db.prepare("UPDATE demands SET status = 'DELISTED', updated_at = ? WHERE id = ?").run(now, demandId);
    this.db
      .prepare("UPDATE matches SET status = 'CLOSED', updated_at = ? WHERE demand_id = ? AND status = 'SUGGESTED'")
      .run(now, demandId);
    return this.getDemand(demandId);
  }

  /* ----------------------------- 前端状态聚合 ----------------------------- */

  getState(userId) {
    const row = this.getUserById(userId);
    if (!row) throw new HttpError(401, '会话对应的账号不存在，请重新登录');
    const users = this.db.prepare('SELECT * FROM users ORDER BY created_at ASC, id ASC').all().map((r) => this.publicUser(r));
    const supplies = this.db.prepare('SELECT * FROM supplies ORDER BY created_at DESC').all().map((r) => this.mapSupply(r));
    const demands = this.db.prepare('SELECT * FROM demands ORDER BY created_at DESC').all().map((r) => this.mapDemand(r));
    const matches = this.db
      .prepare('SELECT * FROM matches WHERE buyer_id = ? OR seller_id = ? ORDER BY created_at DESC')
      .all(userId, userId)
      .map((r) => this.mapMatch(r));
    const appointments = this.db
      .prepare(
        `SELECT a.* FROM appointments a JOIN matches m ON m.id = a.match_id
         WHERE m.buyer_id = ? OR m.seller_id = ? ORDER BY a.created_at DESC`,
      )
      .all(userId, userId)
      .map((r) => this.mapAppointment(r));
    const notifications = this.db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(userId)
      .map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        read: Boolean(n.read),
        createdAt: n.created_at,
      }));
    const messages = this.db
      .prepare(
        `SELECT msg.* FROM messages msg
         JOIN matches m ON m.id = msg.match_id
         WHERE m.buyer_id = ? OR m.seller_id = ?
         ORDER BY msg.created_at ASC, msg.id ASC`,
      )
      .all(userId, userId)
      .map((row) => this.mapMessage(row));
    const interests = this.db
      .prepare('SELECT * FROM interests WHERE user_id = ? ORDER BY day ASC, start ASC, created_at ASC')
      .all(userId)
      .map((row) => this.mapInterest(row));
    const recommendations = this.buildRecommendations(userId, interests, supplies);
    const weekStart = getUpcomingMonday();
    const weekDays = Array.from({ length: 5 }, (_, i) => addDaysYmd(weekStart, i));
    return {
      currentUser: this.publicUser(row, { self: true }),
      users,
      supplies,
      demands,
      matches,
      appointments,
      notifications,
      messages,
      interests,
      recommendations,
      weekStart,
      weekDays,
      serverNow: NOW(),
    };
  }
}
