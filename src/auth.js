/**
 * 账号密码认证：scrypt 加盐哈希 + 随机会话令牌（数据库只保存令牌哈希）。
 * 浏览器端仅持有 HttpOnly Cookie，前端脚本无法读取会话令牌。
 */
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export const SESSION_COOKIE = 'xyzl_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** 生成 `scrypt$盐$哈希` 格式的密码摘要。 */
export function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = scryptSync(String(password), salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/** 常量时间比较，防止时序侧信道。任何格式异常均返回 false。 */
export function verifyPassword(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    if (!salt.length || expected.length !== SCRYPT_KEYLEN) return false;
    const actual = scryptSync(String(password), salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** 用于“账号不存在”时也执行一次同等开销的哈希，降低账号枚举风险。 */
const DUMMY_HASH = hashPassword('not-a-real-password#2026');
export function burnPasswordCheck(password) {
  verifyPassword(password, DUMMY_HASH);
  return false;
}

export function newSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(raw);
    } catch {
      out[key] = raw;
    }
  }
  return out;
}

export function buildSessionCookie(token, { clear = false, secure = false } = {}) {
  const pieces = [
    `${SESSION_COOKIE}=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (secure) pieces.push('Secure');
  return pieces.join('; ');
}

/** 用户名允许字母、数字、下划线，长度 3~20。 */
export function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

export function validateUsername(username) {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

/** 密码至少 8 位，且同时包含字母与数字；允许常见特殊字符。 */
export function validatePasswordStrength(password) {
  const value = String(password || '');
  if (value.length < 8 || value.length > 72) return '密码长度需为 8–72 位';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return '密码需同时包含字母和数字';
  return null;
}
