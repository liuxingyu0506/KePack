/**
 * 无第三方依赖的浏览器冒烟测试（通过 Edge DevTools Protocol 驱动真实 Chromium）。
 * 用法：先 npm start，再另开终端 node scripts/ui-smoke.mjs
 * 可通过 EDGE_PATH 指定 Chromium 内核浏览器路径。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const APP = process.env.APP_URL || 'http://localhost:4173';
const PORT = 9400 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'xyzl-ui-'));
const browser = spawn(EDGE, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--remote-allow-origins=*',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let seq = 0;
const pending = new Map();
const pageErrors = [];
let passed = 0;

async function connect() {
  let target;
  for (let i = 0; i < 80; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* browser starting */ }
    await sleep(150);
  }
  if (!target) throw new Error('无法连接浏览器调试端口');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'unknown exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      pageErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('DOM.enable');
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

async function viewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
}

async function goto(url, wait = 1700) {
  await send('Page.navigate', { url });
  await sleep(wait);
}

async function shot(name, full = false) {
  let params = { format: 'png', fromSurface: true };
  if (full) {
    const h = await evaluate('Math.min(document.documentElement.scrollHeight, 2600)');
    params = { ...params, captureBeyondViewport: true, clip: { x: 0, y: 0, width: await evaluate('document.documentElement.clientWidth'), height: h, scale: 1 } };
  }
  const { data } = await send('Page.captureScreenshot', params);
  fs.writeFileSync(path.join(shots, name), Buffer.from(data, 'base64'));
}

async function waitFor(expression, timeout = 8000, label = expression) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch { /* navigation in progress */ }
    await sleep(120);
  }
  throw new Error(`等待超时：${label}`);
}

function ok(condition, label) {
  if (!condition) throw new Error(`断言失败：${label}`);
  passed += 1;
  console.log(`  ✓ ${label}`);
}

async function typeLogin(username, password) {
  await evaluate(`(() => {
    const set = (sel, value) => { const el = document.querySelector(sel); el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('#authUsername', ${JSON.stringify(username)});
    set('#authPassword', ${JSON.stringify(password)});
    document.querySelector('#authForm').requestSubmit();
    return true;
  })()`);
}

async function setFiles(selector, relativePaths) {
  const { root: doc } = await send('DOM.getDocument', { depth: 1 });
  const { nodeId } = await send('DOM.querySelector', { nodeId: doc.nodeId, selector });
  if (!nodeId) throw new Error(`找不到文件输入框：${selector}`);
  await send('DOM.setFileInputFiles', { files: relativePaths.map((p) => path.join(root, p)), nodeId });
}

const PHOTO_COVER = 'docs/demo-photos/gaoshu-cover.png';
const PHOTO_NOTES = 'docs/demo-photos/gaoshu-notes.png';
const PHOTO_LAMP = 'docs/demo-photos/lamp-desk.png';
const PHOTO_LAMP_DETAIL = 'docs/demo-photos/lamp-detail.png';

async function fillScheduleEvent(title, start, end, location) {
  await evaluate(`(() => {
    const set = (sel, value, type = 'input') => { const el = document.querySelector(sel); el.value = value; el.dispatchEvent(new Event(type, { bubbles: true })); };
    set('#schedTitle', ${JSON.stringify(title)});
    set('#schedStart', ${JSON.stringify(start)});
    set('#schedEnd', ${JSON.stringify(end)});
    set('#schedLocation', ${JSON.stringify(location)}, 'change');
    document.querySelector('#scheduleEventForm').requestSubmit();
    return true;
  })()`);
  await sleep(160);
}

async function fillChatInput(text) {
  await evaluate(`(() => {
    const el = document.querySelector('#chatInput');
    el.value = ${JSON.stringify(text)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value.length;
  })()`);
}

async function logoutDesktop() {
  await evaluate("document.querySelector('.side-logout').click()");
  await waitFor("!!document.querySelector('#authForm')", 5000, '回到登录页');
}

async function main() {
  await connect();
  await viewport(1440, 1000, false);
  console.log('桌面端 · 登录与认证');

  // 清空可能残留的 Cookie，确保从访客开始
  await send('Network.clearBrowserCookies');
  await goto(`${APP}/`);
  ok(await evaluate("!!document.querySelector('#authForm') && !!document.querySelector('.auth-story')"), '未登录时只展示登录页');
  ok((await evaluate("document.querySelector('#authFeedback').textContent.trim()")) === '', '首次访问不出现误导性的会话过期提示');
  ok((await evaluate("getComputedStyle(document.querySelector('.auth-card')).opacity")) === '1', '登录卡片完成入场动画');
  await shot('01-login-desktop.png');

  // 错误密码：必须停留在登录页
  await typeLogin('xiaoman', 'totally-wrong-123');
  await sleep(650);
  ok(await evaluate("!!document.querySelector('#authForm') && !document.querySelector('.app-shell')"), '错误密码不能进入应用');
  ok((await evaluate("document.querySelector('#authFeedback').textContent")).includes('账号或密码不正确'), '错误密码显示明确提示');
  ok((await evaluate("document.querySelector('#authPassword').value")) === '', '登录失败后清空密码输入');
  await shot('02-login-error.png');
  console.log('桌面端 · 登录与认证通过');

  // 演示账号一键填入，再真实提交
  await evaluate("document.querySelector('[data-fill-user=xiaoman]').click()");
  ok((await evaluate("document.querySelector('#authUsername').value")) === 'xiaoman', '点击演示账号只填入，不自动登录');
  ok((await evaluate("document.querySelector('#authPassword').value")) === 'Xyzl@2026', '演示密码填入输入框');
  await evaluate("document.querySelector('#authForm').requestSubmit()");
  await waitFor("!!document.querySelector('.app-shell') && !!document.querySelector('.hero')", 8000, '进入工作台');
  // 让重复运行也从干净的演示数据开始（保留账号与会话）
  await evaluate("fetch('/api/demo/reset', { method: 'POST' }).then(r => r.json())");
  await goto(`${APP}/`, 1800);
  await waitFor("!!document.querySelector('.app-shell') && !!document.querySelector('.hero')", 8000, '重置后重新进入工作台');
  await sleep(900);
  ok((await evaluate("document.querySelector('.hero h1').innerText")).includes('校园事务'), '登录后进入 AI 校园事务工作台');
  ok((await evaluate("document.querySelector('.brand-copy strong').textContent")) === '科小包', '品牌正确');
  ok(await evaluate("!!document.querySelector('.sidebar') && getComputedStyle(document.querySelector('.sidebar')).display !== 'none'"), '电脑端显示侧边事务工作台导航');
  ok(await evaluate("(() => { const m = document.querySelector('link[rel=manifest]'); return m && m.href.endsWith('/manifest.webmanifest'); })()"), '页面声明 PWA manifest');
  await evaluate("navigator.serviceWorker.ready.then(r => !!r.active)");
  ok(await evaluate("navigator.serviceWorker.ready.then(r => !!r.active)"), 'Service Worker 已激活（离线壳可用）');
  const manifest = await evaluate("fetch('/manifest.webmanifest').then(r => r.json())");
  ok(manifest.display === 'standalone' && manifest.name.includes('AI 校园事务管理'), 'Manifest 为独立窗口应用并声明正确名称');
  ok(await evaluate("caches.keys().then(keys => keys.some(k => k.includes('xyzl-')))"), '应用外壳已写入缓存');
  ok(await evaluate("document.querySelector('.brand-mark').innerHTML.toLowerCase().includes('#004098')"), '界面使用参照校徽重绘的科大蓝红水印标识');
  ok((await evaluate('document.body.innerText')).includes('中国科学技术大学'), '工作台文案标明中国科学技术大学');
  const overflowDesktop = await evaluate('document.documentElement.scrollWidth - window.innerWidth');
  ok(overflowDesktop <= 0, `桌面端无横向溢出（${overflowDesktop}px）`);
  await shot('03-workbench-home.png');
  // 种子兴趣：林小满已把考研英语真题加入兴趣日程，首页直接体现可解释的个性化推荐
  ok((await evaluate("document.querySelector('.rec-profile')?.innerText || ''")).includes('教材资料'), '首页展示由兴趣日程生成的兴趣画像');
  ok((await evaluate("document.querySelector('.good-card.is-recommended .rec-ribbon')?.innerText || ''")).includes('教材资料'), '首页按兴趣优先推荐并展示可解释理由');
  ok((await evaluate("document.querySelector('.good-card.is-recommended')?.dataset.supplyId || ''")) === 's1', '种子兴趣把匹配的教材好物排到推荐首位');
  console.log('桌面端 · 兴趣画像与推荐展示通过');
  // 从首页卡片把另一件好物加入兴趣日程
  await evaluate("document.querySelector('.good-card[data-supply-id=\"s2\"] [data-interest-supply]').click()");
  await waitFor("!!document.querySelector('.modal-interest')", 3500, '兴趣日程弹窗');
  await sleep(480);
  ok((await evaluate("document.querySelector('.interest-item-copy').innerText")).includes('富士拍立得'), '兴趣日程弹窗展示心动好物卡片');
  ok((await evaluate("document.querySelector('.interest-day.is-active').dataset.interestDay")) === '1', '默认建议避开已有安排的空闲时段（周二晚）');
  await shot('03a-interest-modal-desktop.png');
  await evaluate("document.querySelector('[data-interest-day=\"3\"]').click()");
  await sleep(420);
  ok((await evaluate("document.querySelector('.interest-day.is-active').dataset.interestDay")) === '3', '可在弹窗内切换兴趣日程的星期');
  await evaluate("(() => { const el = document.querySelector('#interestNote'); el.value = '下课后去看看奶油白实拍，问问还剩多少相纸'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
  await evaluate("document.querySelector('#saveInterestBtn').click()");
  await waitFor("!document.querySelector('.modal-interest') && document.querySelectorAll('.rec-chip-cat').length >= 2", 5000, '保存兴趣日程并刷新兴趣画像');
  await sleep(800);
  const interestProfileText = await evaluate("document.querySelector('.rec-profile').innerText");
  ok(interestProfileText.includes('数码电子') && interestProfileText.includes('2 个兴趣日程'), '加入拍立得兴趣后画像实时扩展为教材资料 + 数码电子');
  ok((await evaluate("document.body.innerText")).includes('已加入你的兴趣日程'), '保存后给出加入成功的反馈');
  await shot('03b-home-personalized-desktop.png');
  await evaluate("window.scrollTo(0, 640)");
  await sleep(600);
  await shot('03b2-personalized-recommendations-desktop.png');
  await evaluate("window.scrollTo(0, 0)");
  await sleep(350);
  await evaluate("document.querySelector('.rec-schedule-link').click()");
  await waitFor("!!document.querySelector('.timetable-card')", 3500, '进入面交日程查看兴趣安排');
  await sleep(500);
  await evaluate("document.querySelector('[data-day=\"3\"]').click()");
  await sleep(500);
  const ttInterestText = await evaluate("document.querySelector('.tt-interest')?.innerText || ''");
  ok(ttInterestText.includes('感兴趣') && ttInterestText.includes('富士拍立得') && ttInterestText.includes('相纸'), '兴趣好物与备注出现在周四的「我的校园节奏」');
  ok((await evaluate("document.querySelector('.tt-legend').innerText")).includes('感兴趣'), '课表图例区分兴趣日程');
  await shot('03c-interest-in-timetable-desktop.png');
  await evaluate("document.querySelector('.side-link[data-nav=home]').click()");
  await waitFor("!!document.querySelector('.hero')", 4000, '返回工作台继续演示');
  await sleep(450);
  console.log('桌面端 · 工作台首页通过');

  // 集市
  await evaluate("document.querySelector('.side-link[data-nav=market]').click()");
  await sleep(700);
  ok((await evaluate("document.querySelectorAll('.good-card').length")) >= 4, '集市展示种子在售好物');
  await shot('04-market.png');
  await evaluate("document.querySelector('[data-market-tab=demand]').click()");
  await sleep(500);
  ok((await evaluate("document.querySelectorAll('.demand-card').length")) >= 3, '同学求购列表展示并带有 Agent 需求理解');
  ok((await evaluate("document.querySelector('.demand-card .parsed-box').innerText")).includes('台灯'), '求购展示结构化关键词');
  await shot('05-demand-list.png');

  // 发布求购
  await evaluate("document.querySelector('[data-open-publish=demand]').click()");
  await waitFor("!!document.querySelector('#demandRaw')", 3000, '发布求购弹窗');
  await sleep(350);
  await shot('06-publish-modal.png');
  await evaluate("document.querySelector('[data-demand-sample=gaoshu]').click()");
  ok((await evaluate("document.querySelector('#demandRaw').value")).includes('求高数上册'), '示例求购一键填入');
  // 在真实文件选择框中选两张参考图，由浏览器本地压缩并上传
  await setFiles('#photoInput', [PHOTO_COVER, PHOTO_NOTES]);
  await waitFor("document.querySelectorAll('.photo-thumb').length === 2 && !!document.querySelector('#photoInput') && !document.querySelector('.photo-add.is-busy')", 15000, '求购参考图本地压缩与预览');
  const photoPreviewState = await evaluate("({ n: document.querySelectorAll('.photo-thumb img').length, allJpeg: [...document.querySelectorAll('.photo-thumb img')].every(img => img.src.startsWith('data:image/jpeg;base64,')), counter: document.querySelector('.photo-counter').innerText })");
  ok(photoPreviewState.n === 2 && photoPreviewState.allJpeg, '两张参考图在浏览器端转码为 JPEG 并即时预览');
  ok(photoPreviewState.counter.includes('2/3'), '图片计数显示 2/3');
  await sleep(520);
  await shot('06b-publish-with-photos-desktop.png');
  await evaluate("document.querySelector('#publishForm').requestSubmit()");
  await waitFor("!!document.querySelector('.analyzing-card')", 3500, '异步撮合动画');
  await sleep(180);
  await shot('07-matching-in-progress.png');
  await waitFor("!document.querySelector('.analyzing-card') && document.querySelectorAll('.match-card').length === 1", 10000, '出现撮合结果');
  await sleep(650);
  const matchText = await evaluate("document.querySelector('.match-card').innerText");
  ok(matchText.includes('同济《高等数学》上册') && matchText.includes('98'), '求购自动命中陈屿的高数教材');
  ok(matchText.includes('需求关键词命中'), '撮合理由可解释');
  ok(matchText.includes('2 张参考图'), '撮合卡片展示求购附带的参考图数量');
  await shot('08-match-result.png');
  console.log('桌面端 · 发布与双向撮合通过');

  // 带图求购在集市与灯箱中的展示
  await evaluate("document.querySelector('.side-link[data-nav=market]').click()");
  await sleep(650);
  await evaluate("document.querySelector('[data-market-tab=demand]').click()");
  await sleep(650);
  ok((await evaluate("document.querySelectorAll('.demand-card .demand-photo img').length")) === 2, '同学求购列表展示已上传的两张参考图');
  await shot('08b-demand-photos-desktop.png');
  await evaluate("document.querySelector('.demand-photo').click()");
  await waitFor("!!document.querySelector('.modal-lightbox .lightbox-img')", 3000, '参考图灯箱');
  ok((await evaluate("document.querySelector('.modal-lightbox .lightbox-img').getAttribute('src')")).startsWith('/uploads/img_'), '点击参考图可放大查看受保护的上传原图');
  await sleep(420);
  await shot('08c-photo-lightbox-desktop.png');
  await evaluate("document.querySelector('.modal-lightbox [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-lightbox')", 3000, '关闭灯箱');
  await evaluate("document.querySelector('.side-link[data-nav=matches]').click()");
  await waitFor("!!document.querySelector('[data-plan-match]')", 4000, '回到撮合中心');
  await sleep(550);

  // Agent 协调
  await evaluate("document.querySelector('[data-plan-match]').click()");
  await waitFor("!!document.querySelector('.agent-loading')", 2500, 'Agent 思考中');
  await sleep(420);
  await shot('09-agent-thinking.png');
  await waitFor("document.querySelectorAll('.candidate').length === 3", 6000, 'Agent 返回 3 个候选方案');
  await sleep(550);
  const candText = await evaluate("document.querySelector('.candidate.is-selected').innerText");
  ok(candText.includes('11:45') && candText.includes('一食堂门口'), '首选方案为 11:45–12:00 一食堂门口');
  ok(candText.includes('用餐高峰'), '推荐理由考虑用餐偏好');
  await shot('10-agent-recommendations.png');
  await evaluate("document.querySelector('[data-invite]').click()");
  await waitFor("!!document.querySelector('.appt-waiting')", 6500, '进入日程并等待对方确认');
  await sleep(650);
  ok((await evaluate("document.querySelector('.appt-waiting').innerText")).includes('等待对方确认'), '发起方确认后处于等待对方确认状态');
  await shot('11-schedule-waiting.png');
  console.log('桌面端 · Agent 推荐与发起邀请通过');

  // 切换账号陈屿
  await logoutDesktop();
  await sleep(500);
  await evaluate("document.querySelector('[data-fill-user=chenyu]').click()");
  await evaluate("document.querySelector('#authForm').requestSubmit()");
  await waitFor("!!document.querySelector('.app-shell') && document.querySelector('.side-user-copy strong').textContent === '陈屿'", 8000, '陈屿登录');
  await sleep(800);
  ok((await evaluate("document.querySelector('.hero-pill').innerText")).includes('AI 事务管家'), '陈屿进入自己的工作台');
  await evaluate("document.querySelector('.side-link[data-nav=schedule]').click()");
  await waitFor("!!document.querySelector('.appt-needs-action')", 4000, '陈屿看到待确认邀请');
  await sleep(600);
  const inviteText = await evaluate("document.querySelector('.appt-needs-action').innerText");
  ok(inviteText.includes('待你确认') || inviteText.includes('等待你确认'), '陈屿看到待确认状态');
  ok(inviteText.includes('林小满') && inviteText.includes('同济《高等数学》上册'), '邀请展示发起人与物品');
  await shot('12-schedule-needs-action.png');
  await evaluate("document.querySelector('[data-confirm-appt]').click()");
  await waitFor("!!document.querySelector('.ticket')", 5000, '生成面交凭证');
  await sleep(800);
  const ticketText = await evaluate("document.querySelector('.ticket').innerText");
  ok(ticketText.includes('已锁定') && ticketText.includes('11:45') && ticketText.includes('一食堂门口'), '双方确认后生成面交凭证');
  ok(ticketText.includes('陈屿') && ticketText.includes('林小满'), '凭证展示双方脱敏身份');
  await shot('13-ticket-desktop.png');

  // 完成面交
  await evaluate("document.querySelector('[data-complete-appt]').click()");
  await waitFor("!!document.querySelector('.modal-confirm')", 2500, '完成面交确认弹窗');
  await sleep(250);
  await shot('14-complete-confirm.png');
  await evaluate("document.querySelector('#confirmModalSubmit').click()");
  await waitFor("!!document.querySelector('.appt-done')", 5000, '面交归档');
  await sleep(650);
  ok((await evaluate("document.querySelector('.appt-history-section').innerText")).includes('已完成'), '完成后归档到历史约定');
  await shot('15-completed-desktop.png');
  await evaluate("document.querySelector('.side-link[data-nav=market]').click()");
  await sleep(600);
  ok((await evaluate("document.body.innerText")).includes('已售出'), '完成后物品状态更新为已售出');
  await shot('16-market-after-sold.png');
  console.log('桌面端 · 双方确认、面交凭证与完成归档通过');

  /* ===================== 新增：个性化日程 + 实拍闲置 + 脱敏事务留言 ===================== */
  console.log('桌面端 · 个性化日程编辑与 Agent 重排');
  await evaluate("fetch('/api/demo/reset', { method: 'POST' }).then(r => r.json())");
  await goto(`${APP}/`, 1900);
  await waitFor("!!document.querySelector('.app-shell') && !!document.querySelector('.hero')", 8000, '重置后回到陈屿工作台');
  ok((await evaluate("document.querySelector('.side-user-copy strong').textContent")) === '陈屿', '重置保留登录态，当前仍为陈屿');
  await evaluate("document.querySelector('.side-link[data-nav=schedule]').click()");
  await waitFor("!!document.querySelector('[data-edit-schedule]')", 4000, '日程页出现编辑入口');
  await sleep(450);
  await evaluate("document.querySelector('[data-edit-schedule]').click()");
  await waitFor("!!document.querySelector('.modal-schedule') && !!document.querySelector('#schedTitle')", 3500, '打开日程编辑器');
  await sleep(450);
  ok((await evaluate("document.querySelectorAll('.se-row').length")) >= 4, '日程编辑器按天列出当前忙碌安排');
  await shot('30-schedule-editor-desktop.png');
  // 与已有课程重叠：必须被拦截并提示
  await fillScheduleEvent('冲突测试', '08:30', '09:00', '一教');
  ok((await evaluate("document.querySelector('#scheduleError').innerText")).includes('重叠'), '与已有课程重叠的安排会被拒绝并说明冲突对象');
  ok(!(await evaluate("document.querySelector('.se-list').innerText")).includes('冲突测试'), '冲突安排不会进入草稿列表');
  await shot('31-schedule-editor-overlap.png');
  // 添加有效的个人安排：周一 11:45–13:00 艺术楼外拍
  await fillScheduleEvent('校媒外拍', '11:45', '13:00', '艺术楼');
  ok((await evaluate("document.querySelector('.se-list').innerText")).includes('校媒外拍'), '有效的忙碌安排即时加入当日晚程');
  ok((await evaluate("document.querySelector('#scheduleError').innerText.trim()")) === '', '加入有效安排后错误提示清除');
  await sleep(450);
  await shot('32-schedule-editor-added.png');
  await evaluate("document.querySelector('#saveScheduleBtn').click()");
  await waitFor("!document.querySelector('.modal-schedule') && !!document.querySelector('.tt-list') && document.querySelector('.tt-list').innerText.includes('校媒外拍')", 5000, '保存日程并刷新校园节奏');
  await sleep(650);
  ok((await evaluate("document.querySelector('.toast')?.innerText || ''")).includes('日程已更新'), '保存后提示 Agent 将按最新空档推荐');
  await shot('33-schedule-updated-desktop.png');
  console.log('桌面端 · 日程编辑通过');

  console.log('桌面端 · 带实拍图发布闲置与求购参考图展示');
  await logoutDesktop();
  await sleep(400);
  await evaluate("document.querySelector('[data-fill-user=xiaoman]').click()");
  await evaluate("document.querySelector('#authForm').requestSubmit()");
  await waitFor("!!document.querySelector('.app-shell') && document.querySelector('.side-user-copy strong').textContent === '林小满'", 8000, '林小满重新登录');
  await sleep(700);
  await evaluate("document.querySelector('.sidebar-publish').click()");
  await waitFor("!!document.querySelector('#supplyTitle') && !!document.querySelector('#photoInput')", 3500, '闲置发布弹窗');
  await evaluate("document.querySelector('[data-supply-sample=lamp]').click()");
  await sleep(300);
  ok((await evaluate("document.querySelector('#supplyTitle').value")).includes('护眼宿舍台灯'), '示例闲置信息已填入');
  await setFiles('#photoInput', [PHOTO_LAMP, PHOTO_LAMP_DETAIL]);
  await waitFor("document.querySelectorAll('.photo-thumb').length === 2 && !document.querySelector('.photo-add.is-busy')", 15000, '闲置实拍图处理');
  ok((await evaluate("document.querySelector('.photo-cover-tag')?.innerText || ''")) === '封面', '第一张实拍图标为封面');
  await sleep(550);
  await shot('34-publish-supply-photos-desktop.png');
  await evaluate("document.querySelector('#publishForm').requestSubmit()");
  await waitFor("!!document.querySelector('.analyzing-card')", 3500, '闲置发布后的反向撮合动画');
  await waitFor("!document.querySelector('.analyzing-card') && document.querySelectorAll('.match-card').length === 1", 10000, '闲置自动匹配到台灯求购');
  await sleep(800);
  const lampMatchText = await evaluate("document.querySelector('.match-card').innerText");
  ok(lampMatchText.includes('护眼宿舍台灯') && lampMatchText.includes('陈屿'), '带图闲置自动匹配到陈屿的台灯求购');
  await shot('35-supply-match-desktop.png');
  await evaluate("document.querySelector('.side-link[data-nav=market]').click()");
  await sleep(900);
  ok((await evaluate("document.querySelector('.good-card .good-photo')?.getAttribute('src') || ''")).startsWith('/uploads/img_'), '集市卡片以真实上传的实拍图作为封面');
  await shot('36-market-photo-supply-desktop.png');
  await evaluate("document.querySelector('.good-card').click()");
  await waitFor("!!document.querySelector('.modal-detail .detail-main-photo')", 3500, '带图闲置详情');
  const firstPhoto = await evaluate("document.querySelector('.detail-main-photo').getAttribute('src')");
  ok((await evaluate("document.querySelectorAll('.detail-thumb').length")) === 2, '详情相册展示两张实拍缩略图');
  await sleep(500);
  await shot('37-supply-gallery-desktop.png');
  await evaluate("document.querySelector('[data-detail-photo=\"1\"]').click()");
  await waitFor("document.querySelector('.detail-main-photo')?.getAttribute('src') !== " + JSON.stringify(firstPhoto), 3000, '切换到第二张实拍图');
  ok((await evaluate("document.querySelector('.detail-photo-counter').innerText")).includes('2 / 2'), '相册计数随切换更新为 2 / 2');
  await sleep(380);
  await shot('37b-supply-gallery-second-desktop.png');
  await evaluate("document.querySelector('.modal-detail [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-detail')", 3000, '关闭闲置详情');
  console.log('桌面端 · 图片发布与相册展示通过');

  console.log('桌面端 · 日程变更后的 Agent 重排与脱敏事务留言');
  await evaluate("document.querySelector('.side-link[data-nav=home]').click()");
  await waitFor("!!document.querySelector('[data-demo-start]')", 4000, '回到首页');
  await sleep(450);
  await evaluate("document.querySelector('[data-demo-start]').click()");
  await waitFor("!!document.querySelector('#demandRaw') && document.querySelector('#demandRaw').value.includes('求高数上册')", 3500, '示例求购预填');
  await evaluate("document.querySelector('#publishForm').requestSubmit()");
  await waitFor("!document.querySelector('.analyzing-card') && [...document.querySelectorAll('.match-card')].some(c => c.innerText.includes('高等数学'))", 10000, '陈屿日程变更后的撮合结果');
  await sleep(500);
  await evaluate("[...document.querySelectorAll('.match-card')].find(c => c.innerText.includes('高等数学')).querySelector('[data-plan-match]').click()");
  await waitFor("document.querySelectorAll('.candidate').length >= 1", 6500, '按陈屿新日程重排候选');
  await sleep(600);
  const replannedText = await evaluate("document.querySelector('.candidate.is-selected .cand-when').innerText");
  const replannedStart = parseInt(replannedText.replace(/\s+/g, '').match(/(\d{2}:\d{2})/)?.[1] || '0', 10);
  ok(!replannedText.includes('11:45') && replannedStart >= 13, `新增外拍后首选不再冲突：${replannedText.replace(/\s+/g, ' ').trim()}`);
  await shot('38-agent-replanned-desktop.png');
  await evaluate("document.querySelector('.modal-agent [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-agent') && !!document.querySelector('.match-card')", 3500, '关闭 Agent 回到撮合中心');
  await sleep(350);
  await evaluate("[...document.querySelectorAll('.match-card')].find(c => c.innerText.includes('高等数学')).querySelector('[data-open-chat]').click()");
  await waitFor("!!document.querySelector('.modal-chat') && !!document.querySelector('#chatInput')", 4000, '打开事务留言');
  await sleep(550);
  ok((await evaluate("document.querySelector('.chat-privacy').innerText")).includes('联系方式会被自动隐藏'), '留言界面声明脱敏隐私规则');
  await shot('39-chat-empty-desktop.png');
  const rawMessage = '你好，这本书我想加微信 wx: abcdef123456 聊，手机13812345678，QQ 123456789，周四前能面交吗？';
  await fillChatInput(rawMessage);
  await evaluate("document.querySelector('#chatForm').requestSubmit()");
  await waitFor("!!document.querySelector('.modal-chat .chat-row.is-mine')", 5000, '我的留言发送成功');
  await sleep(800);
  const sentBubble = await evaluate("document.querySelector('.modal-chat .chat-row.is-mine .chat-bubble').innerText");
  for (const secret of ['abcdef123456', '13812345678', '123456789']) ok(!sentBubble.includes(secret), `留言气泡不回显原始联系方式 ${secret}`);
  ok(sentBubble.includes('[已隐藏]') && sentBubble.includes('[联系方式已隐藏]') && sentBubble.includes('周四前能面交吗'), '联系方式被脱敏而正常沟通内容保留');
  ok((await evaluate("document.querySelector('.chat-row.is-mine .chat-meta').innerText")).includes('已送达'), '发送方看到送达状态');
  await shot('40-chat-sent-masked-desktop.png');
  await evaluate("document.querySelector('.modal-chat [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-chat')", 3500, '关闭留言弹窗');
  await logoutDesktop();
  await sleep(500);
  await evaluate("document.querySelector('[data-fill-user=chenyu]').click()");
  await evaluate("document.querySelector('#authForm').requestSubmit()");
  await waitFor("!!document.querySelector('.app-shell') && document.querySelector('.side-user-copy strong').textContent === '陈屿'", 8000, '陈屿登录查看留言');
  await sleep(850);
  ok((await evaluate("document.querySelector('#bellBtn .bell-badge')?.innerText || ''")) !== '', '陈屿收到未读消息通知角标');
  await evaluate("document.querySelector('#bellBtn').click()");
  await waitFor("!!document.querySelector('.bell-panel')", 3000, '通知面板');
  await sleep(350);
  ok((await evaluate("document.querySelector('.bell-panel').innerText")).includes('收到一条事务留言'), '通知面板展示留言提醒');
  await shot('41-message-notification-desktop.png');
  await evaluate("[...document.querySelectorAll('.bell-item')].find(b => b.innerText.includes('收到一条事务留言')).click()");
  await waitFor("!!document.querySelector('.modal-chat .chat-row:not(.is-mine)')", 5000, '从通知直达留言会话');
  await sleep(650);
  ok((await evaluate("document.querySelector('.modal-chat .chat-row:not(.is-mine) .chat-bubble').innerText")).includes('[联系方式已隐藏]'), '接收方看到脱敏后的留言');
  await shot('42-chat-received-desktop.png');
  await evaluate("document.querySelectorAll('[data-quick-reply]')[1].click()");
  ok((await evaluate("document.querySelector('#chatInput').value")).includes('方便的'), '快捷回复填入输入框而不直接发送');
  await evaluate("document.querySelector('#chatForm').requestSubmit()");
  await waitFor("!!document.querySelector('.modal-chat .chat-row.is-mine')", 5000, '陈屿发送回复');
  await sleep(500);
  ok((await evaluate("document.querySelector('.modal-chat .chat-row.is-mine .chat-bubble').innerText")).includes('方便的'), '回复以己方气泡展示');
  await shot('43-chat-reply-desktop.png');
  await evaluate("document.querySelector('.modal-chat [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-chat')", 3500, '结束桌面端留言验证');
  console.log('桌面端 · 重排与事务留言通过');

  // 移动端优先验证：全新访客会话
  console.log('移动端 · 390×844 视口');
  await evaluate("fetch('/api/demo/reset', { method: 'POST' }).then(r => r.json())");
  await send('Network.clearBrowserCookies');
  await viewport(390, 844, true);
  await goto(`${APP}/`, 1900);
  ok(await evaluate("!!document.querySelector('#authForm') && !!document.querySelector('.auth-mobile-brand')"), '移动端登录页展示专属品牌头部');
  ok((await evaluate("getComputedStyle(document.querySelector('.auth-story')).display")) === 'none', '移动端隐藏桌面营销长栏');
  ok((await evaluate('document.documentElement.scrollWidth - window.innerWidth')) <= 0, '移动端登录页无横向溢出');
  await shot('20-login-mobile.png');
  await evaluate("document.querySelector('[data-fill-user=xiaoman]').click()");
  await evaluate("document.querySelector('#authForm').requestSubmit()");
  await waitFor("!!document.querySelector('.app-shell')", 8000, '移动端登录');
  await sleep(1000);
  ok((await evaluate("getComputedStyle(document.querySelector('.sidebar')).display")) === 'none', '移动端隐藏桌面侧边栏');
  ok((await evaluate("getComputedStyle(document.querySelector('.bottom-nav')).display")) === 'flex', '移动端展示底部导航');
  ok((await evaluate('document.documentElement.scrollWidth - window.innerWidth')) <= 0, '移动端工作台无横向溢出');
  ok((await evaluate("document.querySelector('.rec-profile')?.innerText || ''")).includes('教材资料') && (await evaluate("document.querySelector('.good-card.is-recommended .rec-ribbon')?.innerText || ''")).includes('教材资料'), '移动端首页同样展示兴趣画像与个性化推荐理由');
  await shot('21-workbench-mobile.png');
  await shot('21b-workbench-mobile-full.png', true);

  await evaluate("document.querySelector('.bottom-link[data-nav=market]').click()");
  await sleep(750);
  ok((await evaluate('document.documentElement.scrollWidth - window.innerWidth')) <= 0, '移动端集市无横向溢出');
  const cols = await evaluate("getComputedStyle(document.querySelector('.goods-grid')).gridTemplateColumns.split(' ').length");
  ok(cols === 2, `移动端集市为双列卡片流（${cols} 列）`);
  await shot('22-market-mobile.png');

  // 移动端发布流程（真实接口）
  await evaluate("document.querySelector('.page-head [data-open-publish=demand]').click()");
  await waitFor("!!document.querySelector('#demandRaw')", 3500, '移动端发布弹窗');
  await sleep(500);
  const modalOverflow = await evaluate("(() => { const m = document.querySelector('.modal'); return m.scrollWidth - m.clientWidth; })()");
  ok(modalOverflow <= 0, '移动端发布弹窗无横向溢出');
  await shot('23-publish-mobile.png');
  await evaluate("document.querySelector('[data-demand-sample=gaoshu]').click()");
  await setFiles('#photoInput', [PHOTO_COVER, PHOTO_NOTES]);
  await waitFor("document.querySelectorAll('.photo-thumb').length === 2 && !document.querySelector('.photo-add.is-busy')", 15000, '移动端参考图压缩预览');
  ok((await evaluate("(() => { const m = document.querySelector('.modal'); return m.scrollWidth - m.clientWidth; })()")) <= 0, '移动端带图发布弹窗无横向溢出');
  await sleep(520);
  await shot('23b-publish-with-photos-mobile.png');
  await evaluate("document.querySelector('#publishForm').requestSubmit()");
  await waitFor("!!document.querySelector('.analyzing-card')", 3500, '移动端撮合动画');
  await shot('24-matching-mobile.png');
  await waitFor("!document.querySelector('.analyzing-card') && document.querySelectorAll('.match-card').length === 1", 10000, '移动端撮合结果');
  await sleep(700);
  ok((await evaluate('document.documentElement.scrollWidth - window.innerWidth')) <= 0, '移动端撮合结果无横向溢出');
  await shot('25-match-result-mobile.png');
  await shot('25b-match-result-mobile-full.png', true);
  await evaluate("document.querySelector('[data-plan-match]').click()");
  await waitFor("document.querySelectorAll('.candidate').length === 3", 6500, '移动端 Agent 候选');
  await sleep(650);
  const mOverflow = await evaluate("(() => { const m = document.querySelector('.modal'); return { x: m.scrollWidth - m.clientWidth, doc: document.documentElement.scrollWidth - window.innerWidth }; })()");
  ok(mOverflow.x <= 0 && mOverflow.doc <= 0, '移动端 Agent 弹窗无横向溢出');
  await shot('26-agent-mobile.png');
  await evaluate("document.querySelector('[data-invite]').click()");
  await waitFor("!!document.querySelector('.appt-waiting')", 6500, '移动端面交日程');
  await sleep(850);
  ok((await evaluate('document.documentElement.scrollWidth - window.innerWidth')) <= 0, '移动端面交日程无横向溢出');
  await shot('27-schedule-mobile.png');
  await shot('27b-schedule-mobile-full.png', true);
  // 移动端事务留言：固定输入区、气泡与发送
  await evaluate("document.querySelector('.appt-waiting [data-open-chat]').click()");
  await waitFor("!!document.querySelector('.modal-chat') && !!document.querySelector('#chatInput')", 4000, '移动端打开事务留言');
  await sleep(650);
  ok((await evaluate("(() => { const m = document.querySelector('.modal-chat'); return m.scrollWidth - m.clientWidth; })()")) <= 0, '移动端留言弹窗无横向溢出');
  await shot('50-chat-mobile.png');
  await evaluate("document.querySelectorAll('[data-quick-reply]')[0].click()");
  ok((await evaluate("document.querySelector('#chatInput').value")).includes('想问问'), '移动端快捷回复填入输入框');
  await evaluate("document.querySelector('#chatForm').requestSubmit()");
  await waitFor("!!document.querySelector('.modal-chat .chat-row.is-mine')", 5000, '移动端留言发送成功');
  await sleep(600);
  ok((await evaluate("document.querySelector('.chat-row.is-mine .chat-bubble').innerText")).includes('想问问'), '移动端己方留言气泡正常显示');
  await shot('51-chat-mobile-sent.png');
  await evaluate("document.querySelector('.modal-chat [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-chat')", 3500, '关闭移动端留言');
  await sleep(400);
  // 移动端日程编辑器
  await evaluate("document.querySelector('[data-edit-schedule]').click()");
  await waitFor("!!document.querySelector('.modal-schedule') && !!document.querySelector('#schedTitle')", 3500, '移动端打开日程编辑器');
  await sleep(550);
  ok((await evaluate("(() => { const m = document.querySelector('.modal-schedule'); return m.scrollWidth - m.clientWidth; })()")) <= 0, '移动端日程编辑器无横向溢出');
  ok((await evaluate("getComputedStyle(document.querySelector('.se-form')).gridTemplateColumns.split(' ').length")) === 2, '移动端日程表单为双列移动布局');
  await shot('52-schedule-editor-mobile.png');
  await evaluate("document.querySelector('.modal-schedule [data-close-modal]').click()");
  await waitFor("!document.querySelector('.modal-schedule')", 3500, '关闭移动端日程编辑器');
  await sleep(350);
  await evaluate("document.querySelector('.bottom-link[data-nav=home]').click()");
  await sleep(800);
  const mobileGuide = await evaluate("document.querySelector('.demo-guide').innerText");
  ok(mobileGuide.includes('待办提醒') || mobileGuide.includes('演示向导'), '移动端首页提供下一步向导');
  await shot('28-home-with-pending-mobile.png');

  // PWA 离线壳：断网后仍能从缓存打开应用（登录与实时数据仍必须联网）
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  try {
    await goto(`${APP}/?offline-check=1`, 2300);
    ok(await evaluate("!!document.querySelector('#authForm') || !!document.querySelector('.app-shell')"), '断网时可从 Service Worker 缓存打开应用外壳');
  } finally {
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }

  if (pageErrors.length) {
    console.error('浏览器运行期错误：', pageErrors);
    throw new Error(`页面产生 ${pageErrors.length} 个运行期错误`);
  }
  ok(true, '浏览器控制台全程无未捕获异常');
  console.log(`\n全部通过：${passed} 项检查。截图已保存至 docs/screenshots/`);
}

try {
  await main();
} catch (error) {
  console.error('\n✗ UI 冒烟测试失败：', error.message);
  if (pageErrors.length) console.error('页面错误：', pageErrors);
  try { await shot('_failure.png'); } catch { /* ignore */ }
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  browser.kill();
  await sleep(350);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
}
