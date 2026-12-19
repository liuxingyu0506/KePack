import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function startApp() {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xyzl-test-uploads-'));
  const app = createApp({ dbPath: ':memory:', publicDir: path.join(root, 'public'), matchDelayMs: 25, uploadDir });
  const originalClose = app.close.bind(app);
  app.close = async () => {
    await originalClose();
    try { fs.rmSync(uploadDir, { recursive: true, force: true }); } catch { /* ignore */ }
  };
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;
  return { app, base };
}

async function request(base, method, pathname, { cookie, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(base + pathname, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, setCookie: res.headers.get('set-cookie'), headers: res.headers };
}

async function login(base, username, password = 'Xyzl@2026') {
  const res = await request(base, 'POST', '/api/auth/login', { body: { username, password } });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  const cookie = res.setCookie.split(';')[0];
  return { cookie, user: res.data.user, rawCookie: res.setCookie };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('未登录不能访问任何业务数据，账号密码经哈希保存且错误密码被拒绝', async () => {
  const { app, base } = await startApp();
  try {
    for (const [method, pathname] of [
      ['GET', '/api/state'],
      ['POST', '/api/demands'],
      ['POST', '/api/supplies'],
      ['POST', '/api/matches/anything/plan'],
      ['POST', '/api/appointments'],
      ['GET', '/api/auth/me'],
    ]) {
      const res = await request(base, method, pathname, { body: method === 'POST' ? {} : undefined });
      assert.equal(res.status, 401, `${method} ${pathname} should require login`);
    }

    // 数据库中不得出现明文密码，必须为 scrypt 加盐摘要
    const stored = app.store.getUserByUsername('xiaoman');
    assert.ok(stored.password_hash.startsWith('scrypt$'));
    assert.ok(!stored.password_hash.includes('Xyzl@2026'));

    const wrong = await request(base, 'POST', '/api/auth/login', { body: { username: 'xiaoman', password: 'WrongPass123' } });
    assert.equal(wrong.status, 401);
    assert.match(wrong.data.error, /账号或密码不正确/);
    assert.equal(wrong.setCookie, null);

    const ghost = await request(base, 'POST', '/api/auth/login', { body: { username: 'nobody', password: 'WrongPass123' } });
    assert.equal(ghost.status, 401);
    assert.equal(ghost.setCookie, null);

    const missing = await request(base, 'POST', '/api/auth/login', { body: { username: 'xiaoman', password: '' } });
    assert.equal(missing.status, 400);

    const ok = await login(base, 'xiaoman');
    assert.equal(ok.user.name, '林小满');
    assert.ok(ok.rawCookie.includes('HttpOnly'));
    assert.ok(ok.rawCookie.includes('SameSite=Lax'));
    assert.match(ok.cookie, /^xyzl_session=/);
    assert.equal(ok.user.password_hash, undefined);

    const me = await request(base, 'GET', '/api/auth/me', { cookie: ok.cookie });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.username, 'xiaoman');
    const state = await request(base, 'GET', '/api/state', { cookie: ok.cookie });
    assert.equal(state.status, 200);
    assert.equal(state.data.currentUser.id, 'u1');
    assert.equal(state.data.supplies.length, 6);

    // 退出后旧 Cookie 立即失效
    const out = await request(base, 'POST', '/api/auth/logout', { cookie: ok.cookie });
    assert.equal(out.status, 200);
    assert.match(out.setCookie, /Max-Age=0/);
    const after = await request(base, 'GET', '/api/state', { cookie: ok.cookie });
    assert.equal(after.status, 401);
  } finally {
    await app.close();
  }
});

test('注册新账号写入数据库，可用新密码登录，重复账号被拒绝', async () => {
  const { app, base } = await startApp();
  try {
    const reg = await request(base, 'POST', '/api/auth/register', {
      body: { username: 'new_user', password: 'Campus2026!', name: '新同学', college: '法学院' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.username, 'new_user');
    const row = app.store.getUserByUsername('new_user');
    assert.ok(row.password_hash.startsWith('scrypt$'));
    assert.notEqual(row.password_hash, 'Campus2026!');
    const dup = await request(base, 'POST', '/api/auth/register', {
      body: { username: 'NEW_USER', password: 'Campus2026!', name: '重复同学' },
    });
    assert.equal(dup.status, 409);
    const weak = await request(base, 'POST', '/api/auth/register', {
      body: { username: 'weak_user', password: 'abcdefgh', name: '弱密码' },
    });
    assert.equal(weak.status, 400);
    const loginNew = await login(base, 'new_user', 'Campus2026!');
    assert.equal(loginNew.user.name, '新同学');
    assert.equal(loginNew.user.college, '法学院');
    const wrongNew = await request(base, 'POST', '/api/auth/login', { body: { username: 'new_user', password: 'Xyzl@2026' } });
    assert.equal(wrongNew.status, 401);
  } finally {
    await app.close();
  }
});

test('主流程：林小满发布模糊求购 → 自动匹配陈屿的高数教材 → Agent 推荐顺路方案 → 双方确认 → 完成面交', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const before = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(before.data.matches.length, 0);

    const rawText = '求高数上册，最好有笔记，预算 20 以内，周一能拿。';
    const created = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText } });
    assert.equal(created.status, 201);
    assert.equal(created.data.matching, 'queued');
    const d = created.data.demand;
    assert.equal(d.parsed.category, 'textbook');
    assert.equal(d.parsed.budgetMax, 20);
    assert.equal(d.parsed.deadlineDay, 0);
    assert.ok(d.parsed.keywords.includes('高数'));
    assert.ok(d.parsed.keywords.includes('上册'));

    await wait(110);
    const s1State = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(s1State.data.matches.length, 1);
    const match = s1State.data.matches[0];
    assert.equal(match.supplyId, 's1');
    assert.equal(match.demandId, d.id);
    assert.equal(match.buyerId, 'u1');
    assert.equal(match.sellerId, 'u2');
    assert.equal(match.status, 'SUGGESTED');
    assert.equal(match.score, 98);
    assert.ok(match.reasons.some((r) => r.includes('高数')));
    assert.ok(s1State.data.notifications.length >= 1);
    const s2State = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(s2State.data.matches.length, 1, '撮合结果对双方都可见');

    // 非参与人不能偷看/操作
    const u4 = await login(base, 'zhouye');
    const forbidden = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u4.cookie });
    assert.equal(forbidden.status, 403);

    const plan = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u1.cookie });
    assert.equal(plan.status, 200);
    assert.equal(plan.data.candidates.length, 3);
    const top = plan.data.candidates[0];
    assert.equal(top.start, '11:45');
    assert.equal(top.end, '12:00');
    assert.equal(top.locationName, '一食堂门口');
    assert.equal(top.score, 87);
    assert.deepEqual(top.walkMinutes, { u1: 3, u2: 3 });
    assert.equal(top.remindTime, '11:30');
    assert.ok(top.reasons.some((r) => r.includes('用餐高峰')));
    // 候选时间不落在双方课程内
    for (const c of plan.data.candidates) {
      for (const uid of ['u1', 'u2']) {
        const schedule = app.store.getUserById(uid).schedule;
        for (const ev of JSON.parse(schedule).filter((e) => e.day === c.dayIndex)) {
          const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
          assert.ok(c.startMinutes >= toMin(ev.end) || c.endMinutes <= toMin(ev.start), `${c.start}-${c.end} conflicts with ${uid} ${ev.title}`);
        }
      }
    }

    const badCandidate = await request(base, 'POST', '/api/appointments', { cookie: u1.cookie, body: { matchId: match.id, candidateKey: 'fake' } });
    assert.equal(badCandidate.status, 400);

    const invite = await request(base, 'POST', '/api/appointments', { cookie: u1.cookie, body: { matchId: match.id, candidateKey: top.key } });
    assert.equal(invite.status, 201);
    const appt = invite.data.appointment;
    assert.equal(appt.status, 'PENDING');
    assert.deepEqual(appt.confirmedBy, ['u1']);

    // 发起人不能再次确认或婉拒自己的邀请；非参与人不能确认
    const again = await request(base, 'POST', `/api/appointments/${appt.id}/confirm`, { cookie: u1.cookie });
    assert.equal(again.status, 409);
    const selfDecline = await request(base, 'POST', `/api/appointments/${appt.id}/decline`, { cookie: u1.cookie });
    assert.equal(selfDecline.status, 403);
    const outsiderConfirm = await request(base, 'POST', `/api/appointments/${appt.id}/confirm`, { cookie: u4.cookie });
    assert.equal(outsiderConfirm.status, 403);

    // 另一方确认前，物品仍然在售
    const midway = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(midway.data.supplies.find((s) => s.id === 's1').status, 'ACTIVE');
    assert.equal(midway.data.matches[0].status, 'INVITED');
    assert.equal(midway.data.appointments.length, 1);
    assert.equal(midway.data.appointments[0].confirmedBy.includes('u2'), false);

    const confirmed = await request(base, 'POST', `/api/appointments/${appt.id}/confirm`, { cookie: u2.cookie });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.data.locked, true);
    assert.equal(confirmed.data.appointment.status, 'CONFIRMED');
    assert.deepEqual(confirmed.data.appointment.confirmedBy.sort(), ['u1', 'u2']);

    const lockedState = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    const s1 = lockedState.data.supplies.find((s) => s.id === 's1');
    assert.equal(s1.status, 'RESERVED');
    assert.equal(lockedState.data.demands.find((x) => x.id === d.id).status, 'RESERVED');
    assert.equal(lockedState.data.matches.find((m) => m.id === match.id).status, 'LOCKED');

    // 锁定后新发布的相似求购不能把已预订的教材再次撮合出去
    const another = await request(base, 'POST', '/api/demands', { cookie: u4.cookie, body: { rawText: '求同济高数上册，预算 25，周一能拿。' } });
    assert.equal(another.status, 201);
    await wait(110);
    const u4State = await request(base, 'GET', '/api/state', { cookie: u4.cookie });
    assert.ok(!u4State.data.matches.some((m) => m.supplyId === 's1'), '已预订的教材不应再参与撮合');

    const done = await request(base, 'POST', `/api/appointments/${appt.id}/complete`, { cookie: u2.cookie });
    assert.equal(done.status, 200);
    assert.equal(done.data.appointment.status, 'COMPLETED');
    const final = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(final.data.supplies.find((s) => s.id === 's1').status, 'SOLD');
    assert.equal(final.data.demands.find((x) => x.id === d.id).status, 'COMPLETED');
    assert.equal(final.data.matches.find((m) => m.id === match.id).status, 'COMPLETED');
  } finally {
    await app.close();
  }
});

test('反向撮合：林小满发布护眼台灯，货主动找到陈屿的求购；婉拒后可以重新协调', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const created = await request(base, 'POST', '/api/supplies', {
      cookie: u1.cookie,
      body: {
        title: '护眼宿舍台灯 三档调光',
        category: 'dorm',
        price: 19,
        conditionLabel: '九成新 · 功能完好',
        description: '宿舍用护眼台灯，三档调光，充插两用。',
        zones: ['图书馆', '一食堂', '二教', '一教', '信息楼'],
      },
    });
    assert.equal(created.status, 201);
    const supply = created.data.supply;
    assert.ok(supply.tags.includes('台灯'));
    assert.equal(supply.coverEmoji, '💡');

    await wait(110);
    const u1State = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    const match = u1State.data.matches.find((m) => m.supplyId === supply.id);
    assert.ok(match, '发布供给应自动匹配到已有求购');
    assert.equal(match.demandId, 'd1');
    assert.equal(match.buyerId, 'u2');
    assert.equal(match.sellerId, 'u1');
    assert.ok(match.score >= 85);

    const plan = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u1.cookie });
    assert.equal(plan.status, 200);
    assert.ok(plan.data.candidates.length >= 1);
    assert.ok(plan.data.candidates.every((c) => ['图书馆', '二教'].includes(c.zone)), '候选地点需在双方可接受区域内');

    const invite = await request(base, 'POST', '/api/appointments', { cookie: u1.cookie, body: { matchId: match.id, candidateKey: plan.data.candidates[0].key } });
    assert.equal(invite.status, 201);
    const appt = invite.data.appointment;

    const declined = await request(base, 'POST', `/api/appointments/${appt.id}/decline`, { cookie: u2.cookie });
    assert.equal(declined.status, 200);
    assert.equal(declined.data.appointment.status, 'DECLINED');
    const state = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(state.data.matches.find((m) => m.id === match.id).status, 'SUGGESTED', '婉拒后回到待协调，可重新发起');
    assert.equal(state.data.supplies.find((s) => s.id === supply.id).status, 'ACTIVE');

    const replan = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u1.cookie });
    assert.equal(replan.status, 200);
    const invite2 = await request(base, 'POST', '/api/appointments', { cookie: u1.cookie, body: { matchId: match.id, candidateKey: replan.data.candidates[0].key } });
    assert.equal(invite2.status, 201);
    const confirm = await request(base, 'POST', `/api/appointments/${invite2.data.appointment.id}/confirm`, { cookie: u2.cookie });
    assert.equal(confirm.data.locked, true);
    const after = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(after.data.supplies.find((s) => s.id === supply.id).status, 'RESERVED');
    assert.equal(after.data.demands.find((x) => x.id === 'd1').status, 'RESERVED');
  } finally {
    await app.close();
  }
});

test('参数校验、下架撤回与演示数据重置', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const badDemand = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: ' ' } });
    assert.equal(badDemand.status, 400);
    const badSupply = await request(base, 'POST', '/api/supplies', { cookie: u1.cookie, body: { title: 'x', category: 'dorm', price: -1, zones: [] } });
    assert.equal(badSupply.status, 400);
    const badCat = await request(base, 'POST', '/api/supplies', { cookie: u1.cookie, body: { title: '测试物品', category: 'unknown', price: 5, zones: ['图书馆'] } });
    assert.equal(badCat.status, 400);

    // 下架自己的闲置；不能下架别人的
    const notMine = await request(base, 'POST', '/api/supplies/s6/delist', { cookie: u1.cookie });
    assert.equal(notMine.status, 403);
    const delist = await request(base, 'POST', '/api/supplies/s1/delist', { cookie: u2.cookie });
    assert.equal(delist.status, 200);
    assert.equal(delist.data.supply.status, 'DELISTED');

    // 撤回自己的求购
    const notMineDemand = await request(base, 'POST', '/api/demands/d1/withdraw', { cookie: u1.cookie });
    assert.equal(notMineDemand.status, 403);
    const withdraw = await request(base, 'POST', '/api/demands/d1/withdraw', { cookie: u2.cookie });
    assert.equal(withdraw.status, 200);
    assert.equal(withdraw.data.demand.status, 'DELISTED');

    // 清空通知
    await request(base, 'POST', '/api/notifications/read', { cookie: u1.cookie });

    // 重置演示数据后恢复初始供给与求购，账号会话仍有效
    const reset = await request(base, 'POST', '/api/demo/reset', { cookie: u1.cookie });
    assert.equal(reset.status, 200);
    const state = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(state.data.supplies.length, 6);
    assert.equal(state.data.supplies.find((s) => s.id === 's1').status, 'ACTIVE');
    assert.equal(state.data.demands.length, 3);
    assert.equal(state.data.matches.length, 0);
    assert.equal(state.data.appointments.length, 0);
  } finally {
    await app.close();
  }
});

test('个性化日程：用户可增删自己的忙碌安排，Agent 立刻按新空档重排，重置后恢复示例课表', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const initial = (await request(base, 'GET', '/api/state', { cookie: u1.cookie })).data.currentUser.schedule;
    assert.equal(initial.length, 18);

    // 非数组、时间倒置、与已有课程重叠、地点不合法都必须被拒绝
    const bad1 = await request(base, 'PUT', '/api/me/schedule', { cookie: u1.cookie, body: { events: 'oops' } });
    assert.equal(bad1.status, 400);
    const bad2 = await request(base, 'PUT', '/api/me/schedule', {
      cookie: u1.cookie,
      body: { events: [{ day: 0, start: '15:00', end: '14:00', title: '时间倒置', location: '一教', type: 'activity' }] },
    });
    assert.equal(bad2.status, 400);
    const overlap = await request(base, 'PUT', '/api/me/schedule', {
      cookie: u1.cookie,
      body: { events: [...initial.map(({ day, start, end, title, location, type }) => ({ day, start, end, title, location, type })), { day: 0, start: '09:00', end: '10:30', title: '重叠安排', location: '图书馆', type: 'activity' }] },
    });
    assert.equal(overlap.status, 400);
    assert.match(overlap.data.error, /重叠/);
    const badLocation = await request(base, 'PUT', '/api/me/schedule', {
      cookie: u1.cookie,
      body: { events: [{ day: 1, start: '19:00', end: '20:00', title: '校外活动', location: '校外网吧', type: 'activity' }] },
    });
    assert.equal(badLocation.status, 400);
    const noAuth = await request(base, 'PUT', '/api/me/schedule', { body: { events: [] } });
    assert.equal(noAuth.status, 401);

    // 原计划的首选是周一 11:45–12:00；新增 11:45–13:00 外拍后不应再推荐该时段
    const updatedEvents = [
      ...initial.map(({ day, start, end, title, location, type }) => ({ day, start, end, title, location, type })),
      { day: 0, start: '11:45', end: '13:00', title: '校媒外拍', location: '艺术楼', type: 'activity' },
    ];
    const saved = await request(base, 'PUT', '/api/me/schedule', { cookie: u1.cookie, body: { events: updatedEvents } });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.user.schedule.length, 19);
    assert.ok(saved.data.user.schedule.some((e) => e.title === '校媒外拍'));

    const state = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(state.data.currentUser.schedule.length, 19);

    const d = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: '求高数上册，最好有笔记，预算 20 以内，周一能拿。' } });
    await wait(110);
    const match = (await request(base, 'GET', '/api/state', { cookie: u1.cookie })).data.matches.find((m) => m.demandId === d.data.demand.id);
    const plan = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u1.cookie });
    assert.equal(plan.status, 200);
    assert.ok(plan.data.candidates.length >= 1);
    assert.ok(plan.data.candidates.every((c) => !(c.dayIndex === 0 && c.startMinutes < 13 * 60 + 0 && c.endMinutes > 11 * 60 + 45)), '更新后的忙碌时段不得被推荐');
    assert.ok(plan.data.candidates[0].startMinutes >= 13 * 60, '首选方案应移到 13:00 之后');
    assert.ok(plan.data.candidates[0].reasons.some((r) => r.includes('用餐高峰')) || plan.data.candidates[0].start >= '13:05');

    // 重置演示数据：恢复示例课表，同时保留账号与登录会话
    const reset = await request(base, 'POST', '/api/demo/reset', { cookie: u1.cookie });
    assert.equal(reset.status, 200);
    const after = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(after.data.currentUser.schedule.length, 18);
    assert.ok(!after.data.currentUser.schedule.some((e) => e.title === '校媒外拍'));

    // 新注册用户的日程是空的，也可自行添加；他人不能修改我的日程
    const reg = await request(base, 'POST', '/api/auth/register', { body: { username: 'schedule_user', password: 'Campus2026!', name: '日程同学' } });
    assert.equal(reg.status, 201);
    const cookie = reg.setCookie.split(';')[0];
    const emptyState = await request(base, 'GET', '/api/state', { cookie });
    assert.deepEqual(emptyState.data.currentUser.schedule, []);
    const add = await request(base, 'PUT', '/api/me/schedule', {
      cookie,
      body: { events: [{ day: 2, start: '09:00', end: '11:00', title: '图书馆自习', location: '图书馆', type: 'activity' }] },
    });
    assert.equal(add.status, 200);
    assert.equal(add.data.user.schedule[0].title, '图书馆自习');
    const otherUser = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(otherUser.data.currentUser.schedule.length, 18, '别人的日程不会被我修改');
  } finally {
    await app.close();
  }
});

test('事务留言：仅撮合双方可沟通，联系方式自动脱敏，已读状态同步，归档后只读', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const u4 = await login(base, 'zhouye');
    const d = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: '求高数上册，最好有笔记，预算 20 以内，周一能拿。' } });
    await wait(110);
    const match = (await request(base, 'GET', '/api/state', { cookie: u1.cookie })).data.matches.find((m) => m.demandId === d.data.demand.id);
    assert.ok(match);

    const forbidden = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u4.cookie, body: { text: '我不是参与者' } });
    assert.equal(forbidden.status, 403);
    const noAuth = await request(base, 'POST', `/api/matches/${match.id}/messages`, { body: { text: '未登录' } });
    assert.equal(noAuth.status, 401);

    const raw = '你好，这本书我想加微信 wx: abcdef123456 聊，手机13812345678，QQ 123456789，邮箱 me@example.com，周四前能面交吗？';
    const sent = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u1.cookie, body: { text: raw } });
    assert.equal(sent.status, 201);
    const masked = sent.data.message.body;
    for (const secret of ['abcdef123456', '13812345678', '123456789', 'me@example.com']) {
      assert.ok(!masked.includes(secret), `留言中不应原样出现 ${secret}`);
    }
    assert.ok(masked.includes('[已隐藏]') && masked.includes('[联系方式已隐藏]'));
    assert.ok(masked.includes('周四前能面交吗'));

    const u2State = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(u2State.data.messages.length, 1);
    assert.equal(u2State.data.messages[0].senderId, 'u1');
    assert.equal(u2State.data.messages[0].readAt, null);
    const notice = u2State.data.notifications.find((n) => n.type === 'message');
    assert.ok(notice);
    assert.equal(notice.link, `chat:${match.id}`);
    assert.ok(!notice.body.includes('13812345678'));

    // 发送者自己打开会话不会把发给对方的消息标为已读；接收者打开后才标记已读
    const selfRead = await request(base, 'POST', `/api/matches/${match.id}/messages/read`, { cookie: u1.cookie });
    assert.equal(selfRead.status, 200);
    assert.equal(selfRead.data.updated, 0);
    let u1View = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(u1View.data.messages[0].readAt, null);

    const u2Read = await request(base, 'POST', `/api/matches/${match.id}/messages/read`, { cookie: u2.cookie });
    assert.equal(u2Read.data.updated, 1);
    u1View = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.ok(u1View.data.messages[0].readAt, '发送方能看到对方已读');

    const reply = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u2.cookie, body: { text: '可以的，11:45 一食堂门口见，我会带笔记。' } });
    assert.equal(reply.status, 201);
    assert.equal(reply.data.message.senderId, 'u2');
    const empty = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u1.cookie, body: { text: '   ' } });
    assert.equal(empty.status, 400);
    const tooLong = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u1.cookie, body: { text: '啊'.repeat(301) } });
    assert.equal(tooLong.status, 400);

    // 非参与人不能标记已读
    const outsiderRead = await request(base, 'POST', `/api/matches/${match.id}/messages/read`, { cookie: u4.cookie });
    assert.equal(outsiderRead.status, 403);

    // 完成面交后归档只读
    const plan = await request(base, 'POST', `/api/matches/${match.id}/plan`, { cookie: u1.cookie });
    const invite = await request(base, 'POST', '/api/appointments', { cookie: u1.cookie, body: { matchId: match.id, candidateKey: plan.data.candidates[0].key } });
    await request(base, 'POST', `/api/appointments/${invite.data.appointment.id}/confirm`, { cookie: u2.cookie });
    await request(base, 'POST', `/api/appointments/${invite.data.appointment.id}/complete`, { cookie: u1.cookie });
    const archived = await request(base, 'POST', `/api/matches/${match.id}/messages`, { cookie: u1.cookie, body: { text: '完成后还能发吗' } });
    assert.equal(archived.status, 409);
    const history = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(history.data.messages.length, 2, '归档后仍可查看历史留言');

    // 重置后留言与通知一并清空
    await request(base, 'POST', '/api/demo/reset', { cookie: u1.cookie });
    const clean = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(clean.data.messages.length, 0);
    assert.equal(clean.data.matches.length, 0);
  } finally {
    await app.close();
  }
});

test('照片上传：求购与闲置都可带最多 3 张图，服务端校验真实类型、需登录查看、重置时清理', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const pngDataUrl = `data:image/png;base64,${png}`;
    const pngBytes = Buffer.from(png, 'base64');

    // 发布求购可附带参考照片
    const demandRes = await request(base, 'POST', '/api/demands', {
      cookie: u1.cookie,
      body: { rawText: '求一本高数上册，预算 20，周一能拿，图片是我想要的版本封面。', images: [pngDataUrl, pngDataUrl] },
    });
    assert.equal(demandRes.status, 201);
    assert.equal(demandRes.data.demand.images.length, 2);
    for (const url of demandRes.data.demand.images) assert.match(url, /^\/uploads\/img_[a-f0-9]{24}\.png$/);
    assert.notEqual(demandRes.data.demand.images[0], demandRes.data.demand.images[1], '每张照片使用独立随机文件名');

    // 发布闲置同样可带照片
    const supplyRes = await request(base, 'POST', '/api/supplies', {
      cookie: u2.cookie,
      body: { title: '带实拍图的宿舍台灯', category: 'dorm', price: 22, conditionLabel: '九成新', description: '实拍如图，三档调光。', zones: ['图书馆', '二教'], images: [pngDataUrl] },
    });
    assert.equal(supplyRes.status, 201);
    assert.equal(supplyRes.data.supply.images.length, 1);
    const state = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(state.data.demands.find((d) => d.id === demandRes.data.demand.id).images.length, 2);
    assert.equal(state.data.supplies.find((s) => s.id === supplyRes.data.supply.id).images.length, 1);

    // 图片需要登录后才能获取，且内容正确
    const imageUrl = demandRes.data.demand.images[0];
    const noAuthImage = await fetch(base + imageUrl);
    assert.equal(noAuthImage.status, 401);
    const withAuth = await fetch(base + imageUrl, { headers: { Cookie: u2.cookie } });
    assert.equal(withAuth.status, 200);
    assert.equal(withAuth.headers.get('content-type'), 'image/png');
    assert.match(withAuth.headers.get('cache-control'), /private/);
    assert.deepEqual(Buffer.from(await withAuth.arrayBuffer()), pngBytes);
    const missing = await fetch(`${base}/uploads/img_${'0'.repeat(24)}.png`, { headers: { Cookie: u1.cookie } });
    assert.equal(missing.status, 404);
    const traversal = await fetch(`${base}/uploads/..%2f..%2fpackage.json`, { headers: { Cookie: u1.cookie } });
    assert.equal(traversal.status, 404);

    const before = fs.readdirSync(app.store.uploadDir).length;
    // 伪造 MIME、SVG、超过 3 张、非数组均拒绝
    const fake = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: '求购测试图片类型', images: [`data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`] } });
    assert.equal(fake.status, 400);
    const svg = await request(base, 'POST', '/api/supplies', { cookie: u1.cookie, body: { title: 'SVG 测试物品', category: 'other', price: 1, zones: ['图书馆'], images: ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='] } });
    assert.equal(svg.status, 400);
    const four = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: '求购测试四张图片', images: [pngDataUrl, pngDataUrl, pngDataUrl, pngDataUrl] } });
    assert.equal(four.status, 400);
    const notArray = await request(base, 'POST', '/api/demands', { cookie: u1.cookie, body: { rawText: '求购测试非数组图片', images: pngDataUrl } });
    assert.equal(notArray.status, 400);
    const noAuthPost = await request(base, 'POST', '/api/demands', { body: { rawText: '未登录带图求购', images: [pngDataUrl] } });
    assert.equal(noAuthPost.status, 401);
    assert.equal(fs.readdirSync(app.store.uploadDir).length, before, '被拒绝的请求不应留下孤儿文件');

    // 重置演示数据同时清理上传文件
    const reset = await request(base, 'POST', '/api/demo/reset', { cookie: u1.cookie });
    assert.equal(reset.status, 200);
    assert.equal(fs.readdirSync(app.store.uploadDir).length, 0);
    const clean = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.ok(clean.data.supplies.every((s) => Array.isArray(s.images) && s.images.length === 0));
  } finally {
    await app.close();
  }
});

test('兴趣日程与个性化推荐：收藏在售好物进入日程、驱动可解释推荐，可更新/删除并受冲突校验', async () => {
  const { app, base } = await startApp();
  try {
    const u1 = await login(base, 'xiaoman');
    const u2 = await login(base, 'chenyu');
    const u3 = await login(base, 'sutang');
    const u4 = await login(base, 'zhouye');

    // 种子：林小满已把考研英语真题加入周三晚兴趣日程
    let s1 = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(s1.data.interests.length, 1);
    assert.equal(s1.data.interests[0].supplyId, 's3');
    assert.equal(s1.data.interests[0].day, 2);
    assert.equal(s1.data.recommendations.profile.hasInterests, true);
    assert.deepEqual(s1.data.recommendations.profile.categories.map((c) => c.category), ['textbook']);
    assert.ok(s1.data.recommendations.profile.topTags.includes('教材'));
    const topForU1 = s1.data.recommendations.items[0];
    assert.equal(topForU1.supplyId, 's1');
    assert.equal(topForU1.personalized, true);
    assert.equal(topForU1.score, 66);
    assert.ok(topForU1.reasons[0].includes('教材资料'));
    assert.ok(topForU1.reasons.some((r) => r.includes('#教材')));
    assert.ok(!s1.data.recommendations.items.some((i) => i.supplyId === 's3'), '已感兴趣的好物不重复出现在发现列表');
    const generic = s1.data.recommendations.items.find((i) => i.supplyId === 's2');
    assert.equal(generic.personalized, false);
    assert.equal(generic.score, 0);
    assert.deepEqual(generic.reasons, []);

    // 陈屿尚未添加兴趣：冷启动推荐不含自己的闲置，全部为通用推荐
    let s2 = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(s2.data.interests.length, 0);
    assert.equal(s2.data.recommendations.profile.hasInterests, false);
    assert.deepEqual(s2.data.recommendations.items.map((i) => i.supplyId), ['s2', 's3', 's4', 's5', 's6']);
    assert.ok(s2.data.recommendations.items.every((i) => i.personalized === false));

    // 校验：自己的闲置、与硬性日程重叠、时间倒置、备注过长都拒绝
    const own = await request(base, 'POST', '/api/interests', { cookie: u2.cookie, body: { supplyId: 's1', day: 3, start: '19:00', end: '19:30' } });
    assert.equal(own.status, 400);
    assert.match(own.data.error, /自己发布/);
    const clashHard = await request(base, 'POST', '/api/interests', { cookie: u2.cookie, body: { supplyId: 's3', day: 1, start: '19:00', end: '19:30' } });
    assert.equal(clashHard.status, 400);
    assert.match(clashHard.data.error, /实验室组会/);
    const badTime = await request(base, 'POST', '/api/interests', { cookie: u2.cookie, body: { supplyId: 's3', day: 3, start: '20:00', end: '20:00' } });
    assert.equal(badTime.status, 400);
    const longNote = await request(base, 'POST', '/api/interests', { cookie: u2.cookie, body: { supplyId: 's3', day: 3, start: '19:00', end: '19:30', note: '字'.repeat(61) } });
    assert.equal(longNote.status, 400);
    const noAuth = await request(base, 'POST', '/api/interests', { body: { supplyId: 's3', day: 3, start: '19:00', end: '19:30' } });
    assert.equal(noAuth.status, 401);

    // 苏棠把高数教材资料加入周四晚兴趣日程
    const added = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's3', day: 3, start: '19:00', end: '19:30', note: '先看看真题成色，合适就收' } });
    assert.equal(added.status, 201);
    const iid = added.data.interest.id;
    assert.match(iid, /^i_/);
    assert.equal(added.data.interest.userId, 'u3');
    let s3state = await request(base, 'GET', '/api/state', { cookie: u3.cookie });
    assert.equal(s3state.data.interests.length, 1);
    assert.equal(s3state.data.interests[0].note, '先看看真题成色，合适就收');
    assert.equal(s3state.data.recommendations.profile.hasInterests, true);
    const topForU3 = s3state.data.recommendations.items[0];
    assert.equal(topForU3.supplyId, 's1');
    assert.equal(topForU3.personalized, true);
    assert.ok(topForU3.reasons.some((r) => r.includes('教材资料')));
    assert.ok(topForU3.reasons.some((r) => r.includes('#教材')));
    assert.ok(!s3state.data.recommendations.items.some((i) => i.supplyId === 's3'));
    assert.ok(!s3state.data.recommendations.items.some((i) => i.supplyId === 's2' || i.supplyId === 's5'), '不推荐自己发布的闲置');

    // 同一件闲置再次提交为更新而不是重复；修改时间后生效
    const updated = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's3', day: 4, start: '20:00', end: '20:30', note: '周五晚再看' } });
    assert.equal(updated.status, 201);
    assert.equal(updated.data.interest.id, iid);
    s3state = await request(base, 'GET', '/api/state', { cookie: u3.cookie });
    assert.equal(s3state.data.interests.length, 1);
    assert.equal(s3state.data.interests[0].day, 4);
    assert.equal(s3state.data.interests[0].start, '20:00');

    // 多个兴趣日程之间也不能重叠
    const addedDorm = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's4', day: 0, start: '19:00', end: '19:30' } });
    assert.equal(addedDorm.status, 201);
    const clashInterest = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's6', day: 0, start: '19:15', end: '19:45' } });
    assert.equal(clashInterest.status, 400);
    assert.match(clashInterest.data.error, /兴趣日程/);
    const clashOther = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's6', day: 4, start: '20:15', end: '20:45' } });
    assert.equal(clashOther.status, 400);

    // 兴趣日程为软提醒：仍按硬性课程/个人安排计算可用时段，兴趣提醒不会写入硬性课表
    s3state = await request(base, 'GET', '/api/state', { cookie: u3.cookie });
    assert.equal(s3state.data.interests.length, 2);
    assert.equal(s3state.data.currentUser.schedule.length, 13, '兴趣日程不会写入硬性课表');
    assert.ok(s3state.data.recommendations.profile.categories.some((c) => c.category === 'dorm'));
    assert.ok(!s3state.data.recommendations.items.some((i) => i.supplyId === 's4'));

    // 权限：别人的兴趣日程不能删；本人可删；不存在的返回 404
    const forbidden = await request(base, 'DELETE', `/api/interests/${iid}`, { cookie: u1.cookie });
    assert.equal(forbidden.status, 403);
    const removed = await request(base, 'DELETE', `/api/interests/${iid}`, { cookie: u3.cookie });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.ok, true);
    const again = await request(base, 'DELETE', `/api/interests/${iid}`, { cookie: u3.cookie });
    assert.equal(again.status, 404);

    // 不存在的闲置、已下架/已售出的闲置不能新增兴趣日程
    const missingSupply = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 'nope', day: 0, start: '19:00', end: '19:30' } });
    assert.equal(missingSupply.status, 404);
    const delist = await request(base, 'POST', '/api/supplies/s6/delist', { cookie: u4.cookie });
    assert.equal(delist.status, 200);
    const inactive = await request(base, 'POST', '/api/interests', { cookie: u3.cookie, body: { supplyId: 's6', day: 0, start: '19:00', end: '19:30' } });
    assert.equal(inactive.status, 409);

    // 重置演示数据恢复唯一种子兴趣日程，清掉新增项
    const reset = await request(base, 'POST', '/api/demo/reset', { cookie: u2.cookie });
    assert.equal(reset.status, 200);
    s2 = await request(base, 'GET', '/api/state', { cookie: u2.cookie });
    assert.equal(s2.data.interests.length, 0);
    s3state = await request(base, 'GET', '/api/state', { cookie: u3.cookie });
    assert.equal(s3state.data.interests.length, 0);
    s1 = await request(base, 'GET', '/api/state', { cookie: u1.cookie });
    assert.equal(s1.data.interests.length, 1);
    assert.equal(s1.data.interests[0].id, 'i1');
    const u4State = await request(base, 'GET', '/api/state', { cookie: u4.cookie });
    assert.equal(u4State.data.interests.length, 0);
  } finally {
    await app.close();
  }
});

test('PWA 静态资源可访问且声明了 manifest / service worker', async () => {
  const { app, base } = await startApp();
  try {
    const html = await request(base, 'GET', '/');
    assert.equal(html.status, 200);
    assert.match(html.data, /rel="manifest"/);
    assert.match(html.data, /theme-color/);
    const manifestRes = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    assert.match(manifestRes.headers.get('content-type'), /application\/manifest\+json/);
    const manifest = await manifestRes.json();
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.short_name, '科小包');
    assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
    const swRes = await fetch(`${base}/sw.js`);
    assert.equal(swRes.status, 200);
    assert.match(swRes.headers.get('content-type'), /javascript/);
    assert.match(await swRes.text(), /caches\.open/);
    const icon = await fetch(`${base}/icons/icon-192.png`);
    assert.equal(icon.status, 200);
    assert.equal(icon.headers.get('content-type'), 'image/png');
    const traversal = await fetch(`${base}/..%2fpackage.json`);
    assert.ok([403, 404].includes(traversal.status));
  } finally {
    await app.close();
  }
});
