/* ==========================================================================
   科小包 · PWA 前端（原生 ES Modules，无构建步骤、无外部 CDN 依赖）
   认证：仅当服务端核对账号密码成功并写入 HttpOnly 会话 Cookie 后进入应用。
   ========================================================================== */

const MEET_ZONES = ['图书馆', '一食堂', '二教', '一教', '信息楼'];
const SCHEDULE_LOCATIONS = ['一教', '二教', '图书馆', '一食堂', '信息楼', '艺术楼', '体育馆', '宿舍区'];
const QUICK_REPLIES = ['你好，想问问这件好物的具体情况～', '方便的，我可以按时到～', '我会提前几分钟到，到了在这里告诉你。', '好的，谢谢你！'];
const CATEGORY_META = {
  textbook: { label: '教材资料', emoji: '📚' },
  digital: { label: '数码电子', emoji: '🎧' },
  dorm: { label: '宿舍好物', emoji: '🪴' },
  sports: { label: '运动户外', emoji: '🏸' },
  other: { label: '其他好物', emoji: '🎁' },
};
const SAMPLES = {
  gaoshu: '求高数上册，最好有笔记，预算 20 以内，周一能拿。',
  xiandai: '想收一本《线性代数》同济版，预算 18 左右，周三前图书馆面交。',
  lamp: {
    title: '护眼宿舍台灯 三档调光',
    category: 'dorm',
    price: '19',
    conditionLabel: '九成新 · 功能完好',
    description: '宿舍用护眼台灯，三档调光，充插两用，期末复习好搭子。',
  },
};
const NAV_ITEMS = [
  { id: 'home', label: '工作台', icon: 'home', title: '事务工作台' },
  { id: 'market', label: '校园集市', icon: 'store', title: '校园集市' },
  { id: 'matches', label: '撮合中心', icon: 'shuffle', title: '撮合中心' },
  { id: 'schedule', label: '面交日程', icon: 'calendar', title: '面交日程' },
];
const VIEW_TITLES = Object.fromEntries(NAV_ITEMS.map((n) => [n.id, n.title]));

/* ----------------------------- 图标 ----------------------------- */

const ICONS = {
  home: '<path d="M3.5 10.8 12 3.8l8.5 7"/><path d="M5.5 9.4V20.2h4.3v-5.7h4.4v5.7h4.3V9.4"/>',
  store: '<path d="M4.2 8.1h15.6l1 11.7a1.2 1.2 0 0 1-1.2 1.3H4.4a1.2 1.2 0 0 1-1.2-1.3L4.2 8.1Z"/><path d="M8.2 8V6.3a3.8 3.8 0 0 1 7.6 0V8"/>',
  shuffle: '<path d="M3.5 7.2h13.8m0 0-3.4-3.4m3.4 3.4-3.4 3.4"/><path d="M20.5 16.8H6.7m0 0 3.4-3.4m-3.4 3.4 3.4 3.4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17.3h2"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.3 7-2.3 7h16.6S18 15 18 9Z"/><path d="M9.8 19.5a2.4 2.4 0 0 0 4.4 0"/>',
  logout: '<path d="M9.5 20H5.4A1.9 1.9 0 0 1 3.5 18V6a1.9 1.9 0 0 1 1.9-2h4.1"/><path d="M15.5 16.5 20 12l-4.5-4.5M20 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16.3 16.3 4.2 4.2"/>',
  sparkles: '<path d="M11 3.5 12.8 8 17.5 9.7 12.8 11.4 11 16l-1.8-4.6L4.5 9.7 9.2 8 11 3.5Z"/><path d="m18.5 14 .9 2.3 2.1.8-2.1.9-.9 2.2-.9-2.2-2.1-.9 2.1-.8.9-2.3Z"/><path d="m5.2 16.3.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6.6-1.5Z"/>',
  pin: '<path d="M19 10.2c0 5-7 10.8-7 10.8s-7-5.8-7-10.8a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10.1" r="2.6"/>',
  clock: '<circle cx="12" cy="12" r="8.7"/><path d="M12 7.4V12l3.1 1.9"/>',
  check: '<path d="m5 12.6 4.5 4.5L19 6.8"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.8"/><path d="m8.3 12.1 2.6 2.6 4.8-5.2"/>',
  shield: '<path d="M12 3 4.8 5.8v5.5c0 4.4 3 7.8 7.2 9.7 4.2-1.9 7.2-5.3 7.2-9.7V5.8L12 3Z"/><path d="m8.8 12 2.2 2.2 4.3-4.6"/>',
  arrowRight: '<path d="M4.5 12h15m0 0-5.7-5.7M19.5 12l-5.7 5.7"/>',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevronRight: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.3M12 7.7v.2"/>',
  user: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.5 20c.7-3.7 3.6-5.7 7.5-5.7s6.8 2 7.5 5.7"/>',
  lock: '<rect x="4.5" y="10.2" width="15" height="10.3" rx="2.6"/><path d="M8 10.2V7.8a4 4 0 0 1 8 0v2.4M12 14.3v2.4"/>',
  eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3.5 3.5 20.5 20.5"/><path d="M9.9 5.9A9.7 9.7 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a16.8 16.8 0 0 1-3 3.7M6.2 7.3A16.5 16.5 0 0 0 2.5 12S6 18.2 12 18.2a9.6 9.6 0 0 0 3.5-.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  download: '<path d="M12 3.8v11.4m0 0-4.3-4.3m4.3 4.3 4.3-4.3M4.2 20.2h15.6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.7-3M4 5.5V11h5.5"/><path d="M4 13a8 8 0 0 0 14.7 3M20 18.5V13h-5.5"/>',
  bag: '<path d="M5.5 8.2h13l1.1 11.2a1.3 1.3 0 0 1-1.3 1.4H5.7a1.3 1.3 0 0 1-1.3-1.4L5.5 8.2Z"/><path d="M8.8 9V6.8a3.2 3.2 0 0 1 6.4 0V9"/>',
  message: '<path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.4A8 8 0 1 1 20.5 11.5Z"/>',
  leaf: '<path d="M20 4C11.5 4 5 8.2 5 15.2c0 2 .8 3.7 1.8 4.8C10 15.2 13.2 12.2 17.8 10c-4 2.8-7.7 6-10.2 10 1 .4 2 .6 3.3.6C18 20.6 20 11 20 4Z"/>',
  alert: '<path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 9.5v5M12 17.2v.2"/>',
  wifiOff: '<path d="M3 3l18 18M8.5 15.2a5 5 0 0 1 7 0M5.3 11.7a10.4 10.4 0 0 1 3.2-2.1M14.2 9.7a10.3 10.3 0 0 1 4.5 2M2 8.4A15 15 0 0 1 6.8 5.5M12.3 4.8a15 15 0 0 1 9.7 3.6M12 19v.2"/>',
  send: '<path d="M21 3.5 10.3 14.2M21 3.5l-6.7 17.2-4-7.5-7.5-4L21 3.5Z"/>',
  edit: '<path d="M4 20h4l11-11-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.9 12.5h9.2L17.5 7M10 11v5M14 11v5"/>',
  camera: '<path d="M4 8.4h3l1.5-2.6h7L17 8.4h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.4a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.8" r="3.6"/>',
  heart: '<path d="M12 20.3S4.3 15.6 4.3 9.8A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.7 2.6c0 5.8-7.7 10.5-7.7 10.5Z"/>',
  light: '<path d="M9 18.2h6M10 21h4"/><path d="M8.2 14.8a6.2 6.2 0 1 1 7.6 0c-.7.6-1 1.3-1 2.2H9.2c0-.9-.3-1.6-1-2.2Z"/>',
  tag: '<path d="M20.2 13.2 13.4 20a1.8 1.8 0 0 1-2.6 0L3.5 12.7V4h8.7l8 8a.9.9 0 0 1 0 1.2Z"/><circle cx="8" cy="8.5" r="1.4"/>',
  wallet: '<path d="M4 7.2V6a2 2 0 0 1 2-2h11.2v3.2"/><rect x="3.5" y="7.2" width="17" height="12.6" rx="2.4"/><path d="M16.4 13.5h1.6"/>',
};

function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function brandMark(size = 40) {
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="bm${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1463CC"/><stop offset=".48" stop-color="#004098"/><stop offset="1" stop-color="#00245C"/></linearGradient>
      <linearGradient id="flame${size}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8B96"/><stop offset="1" stop-color="#E0243A"/></linearGradient>
    </defs>
    <rect width="64" height="64" rx="17" fill="url(#bm${size})"/>
    <circle cx="13" cy="9" r="24" fill="#FFFFFF" opacity=".075"/>
    <g fill="none" stroke="#B4D3FF" stroke-width="1.15" opacity=".55">
      <ellipse cx="32" cy="15.5" rx="8.1" ry="11"/>
      <ellipse cx="32" cy="15.5" rx="8.1" ry="11" transform="rotate(72 32 30)"/>
      <ellipse cx="32" cy="15.5" rx="8.1" ry="11" transform="rotate(144 32 30)"/>
      <ellipse cx="32" cy="15.5" rx="8.1" ry="11" transform="rotate(216 32 30)"/>
      <ellipse cx="32" cy="15.5" rx="8.1" ry="11" transform="rotate(288 32 30)"/>
    </g>
    <g>
      <path d="M32 46.2C34.2 44 35.1 41.4 34.7 38.6C34.3 36.4 33.1 34.7 32 33.6C30.9 34.7 29.7 36.4 29.3 38.6C28.9 41.4 29.8 44 32 46.2Z" fill="url(#flame${size})"/>
      <path d="M26.5 28.5C23.4 30.4 22 33.4 21.5 37.4L27.1 34.6Z" fill="#FF6372"/>
      <path d="M37.5 28.5C40.6 30.4 42 33.4 42.5 37.4L36.9 34.6Z" fill="#FF6372"/>
      <path d="M32 11.6C37.8 16 39.5 22.5 38 30.2L36.1 36H27.9L26 30.2C24.5 22.5 26.2 16 32 11.6Z" fill="#FFFDF6"/>
      <circle cx="32" cy="23.2" r="2.7" fill="#0A3F8D"/>
      <circle cx="32" cy="23.2" r="1.25" fill="#8FC4FF"/>
      <path d="M12 45.6C18.8 43.9 25.5 45 32 48.1C38.5 45 45.2 43.9 52 45.6V51.8C45.2 50.2 38.6 51.3 32 54.4C25.4 51.3 18.8 50.2 12 51.8Z" fill="#F4F8FF"/>
      <path d="M32 48.1V54.4" stroke="#0A3F8D" stroke-width="1" opacity=".4"/>
    </g>
  </svg>`;
}

/* ----------------------------- 状态与工具 ----------------------------- */

const state = {
  booted: false,
  user: null,
  data: null,
  authMode: 'login',
  authError: '',
  authNotice: '',
  authBusy: false,
  view: 'home',
  marketTab: 'supply',
  marketCategory: 'all',
  marketSearch: '',
  scheduleDay: null,
  modal: null,
  publishDraft: null,
  analyzing: null,
  bellOpen: false,
  toast: null,
  installPrompt: null,
  offline: !navigator.onLine,
  pendingAction: null,
  chatPollTimer: null,
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function ymdToDate(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  return new Date(y, m - 1, d);
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatYmdLabel(ymd, { withWeekday = true } = {}) {
  const d = ymdToDate(ymd);
  return `${d.getMonth() + 1}月${d.getDate()}日${withWeekday ? ` · ${WEEKDAYS[d.getDay()]}` : ''}`;
}

function weekdayOf(ymd) {
  return WEEKDAYS[ymdToDate(ymd).getDay()];
}

function relativeTime(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, Date.now() - t);
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  return formatYmdLabel(iso.slice(0, 10), { withWeekday: false });
}

function formatClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function stopChatPolling() {
  if (state.chatPollTimer) {
    clearInterval(state.chatPollTimer);
    state.chatPollTimer = null;
  }
}

function userMap() {
  return Object.fromEntries((state.data?.users || []).map((u) => [u.id, u]));
}

function avatar(user, size = 'md') {
  if (!user) return '';
  return `<span class="avatar avatar-${size} tone-${esc(user.avatarTone || 'teal')}" aria-hidden="true">${esc(user.avatarText || user.name?.slice(0, 1) || '同')}</span>`;
}

function verifiedTag(user, text = '本校已核验') {
  if (!user) return '';
  return `<span class="verified-badge" title="账号密码已验证；校园身份标识已脱敏">${icon('shield')}${esc(text)}</span>`;
}

function categoryLabel(id) {
  return CATEGORY_META[id]?.label || '其他好物';
}

function statusPill(kind, text) {
  return `<span class="status-pill status-${kind}"><span class="status-dot"></span>${esc(text)}</span>`;
}

function showToast(message, tone = 'success') {
  const id = Date.now() + Math.random();
  state.toast = { id, message, tone };
  renderToast();
  setTimeout(() => {
    if (state.toast?.id === id) {
      state.toast = null;
      renderToast();
    }
  }, 3400);
}

function renderToast() {
  const root = $('#toastRoot');
  if (!root) return;
  if (!state.toast) {
    root.innerHTML = '';
    return;
  }
  const toneIcon = state.toast.tone === 'success' ? 'checkCircle' : state.toast.tone === 'warn' ? 'alert' : 'info';
  root.innerHTML = `<div class="toast toast-${state.toast.tone}" role="status">${icon(toneIcon)}<span>${esc(state.toast.message)}</span></div>`;
}

function handleAuthFailure(message = '登录状态已失效，请重新登录') {
  stopChatPolling();
  state.user = null;
  state.data = null;
  state.modal = null;
  state.analyzing = null;
  state.bellOpen = false;
  state.authMode = 'login';
  state.authBusy = false;
  state.authNotice = message;
  state.authError = '';
  render();
}

async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error('网络连接失败，请确认服务已启动、网络正常后重试');
    error.offline = true;
    throw error;
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error = new Error(payload?.error || `请求失败（${response.status}）`);
    error.status = response.status;
    error.code = payload?.code;
    const isCredentialAttempt = path === '/api/auth/login' || path === '/api/auth/register';
    if (response.status === 401 && !isCredentialAttempt && path !== '/api/auth/me') {
      handleAuthFailure('登录状态已失效，请重新登录');
    }
    throw error;
  }
  return payload;
}

async function refreshState() {
  const data = await api('/api/state');
  state.data = data;
  state.user = data.currentUser;
  return data;
}

/* ==========================================================================
   登录 / 注册页
   ========================================================================== */

function renderAuthStoryPreview() {
  return `
    <div class="auth-preview" aria-hidden="true">
      <div class="auth-preview-head">
        <span class="ai-orb">${icon('sparkles')}</span>
        <div><strong>AI 事务管家 · 面交协调</strong><small>刚刚为你们找到 3 个顺路方案</small></div>
      </div>
      <div class="auth-preview-body">
        <div class="auth-preview-row">
          <span class="ap-time">11:40</span>
          <span class="ap-dot ap-dot-mint"></span>
          <div><strong>下课啦</strong><small>林小满 · 一教　→　陈屿 · 二教</small></div>
        </div>
        <div class="auth-preview-highlight">
          <div class="aph-top"><span>${icon('sparkles')} 最优推荐</span><b>87 分</b></div>
          <div class="aph-main"><strong>11:45 – 12:00</strong><span>${icon('pin')} 一食堂门口</span></div>
          <div class="aph-chips"><span>双方步行约 3 分钟</span><span>赶在用餐高峰前</span></div>
        </div>
        <div class="auth-preview-row ap-row-muted">
          <span class="ap-time">12:00</span>
          <span class="ap-dot ap-dot-amber"></span>
          <div><strong>从容去吃午饭</strong><small>不耽误下午的课，也不耽误吃饭</small></div>
        </div>
      </div>
    </div>`;
}

function renderLogin() {
  const isRegister = state.authMode === 'register';
  const canInstall = Boolean(state.installPrompt);
  return `
  <div class="auth-page">
    <section class="auth-story" aria-label="科小包产品介绍">
      <div class="auth-story-glow glow-a"></div>
      <div class="auth-story-glow glow-b"></div>
      <div class="auth-story-grid"></div>
      <header class="auth-brand">
        ${brandMark(44)}
        <div><strong>科小包</strong><span>USTC · CAMPUS AFFAIRS</span></div>
      </header>
      <div class="auth-story-content">
        <div class="auth-kicker">${icon('sparkles')} 中国科学技术大学 · AI 校园事务管理 PWA</div>
        <h1>校园事务，<br/><em>交给 AI 打理。</em></h1>
        <p class="auth-story-lead">为科大学子打造的 AI 校园事务 PWA。从带图发布求购、撮合闲置，到协调面交、把心动好物加入兴趣日程，<br/>一个可安装的应用，用越来越懂你的推荐把校园琐事打理得井井有条。</p>
        <ul class="auth-feature-list">
          <li><span class="af-icon">${icon('shuffle')}</span><div><strong>双向智能撮合 · 求购与闲置</strong><small>发布即匹配，售出即下架，每一次合适都被主动送达。</small></div></li>
          <li><span class="af-icon af-amber">${icon('sparkles')}</span><div><strong>AI 事务管家 · 个性化面交日程</strong><small>读懂课表空档、校内动线与用餐偏好，只推荐真的顺路的时间。</small></div></li>
          <li><span class="af-icon af-cream">${icon('shield')}</span><div><strong>脱敏核验 · 安心纯本校</strong><small>只展示“已核验”徽章与脱敏编号，不公开学号与完整课表。</small></div></li>
        </ul>
        ${renderAuthStoryPreview()}
      </div>
      <footer class="auth-story-foot"><span>© 2026 科小包 · USTC</span><span>中国科学技术大学 · 红专并进，理实交融</span></footer>
    </section>

    <section class="auth-panel">
      <div class="auth-card">
        <div class="auth-mobile-brand">${brandMark(40)}<div><strong>科小包</strong><span>中国科学技术大学 · AI 校园事务</span></div></div>
        <div class="auth-card-eyebrow">${isRegister ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</div>
        <h2>${isRegister ? '创建你的校园账号' : '登录你的校园账号'}</h2>
        <p class="auth-lead">${isRegister ? '注册后即可带图发布求购与闲置，开启顺路面交。' : '输入账号和密码，核对通过后进入你的科大校园事务工作台。'}</p>

        <form id="authForm" class="auth-form" novalidate autocomplete="on">
          <label class="field">
            <span class="field-label">${isRegister ? '登录账号' : '账号'}</span>
            <div class="input-shell">${icon('user')}<input id="authUsername" name="username" type="text" inputmode="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${isRegister ? '3–20 位字母、数字或下划线' : '请输入账号'}" value="${esc(state.loginUsername || '')}" maxlength="40" required /></div>
          </label>
          ${
            isRegister
              ? `<div class="field-row">
                  <label class="field"><span class="field-label">怎么称呼你</span><div class="input-shell">${icon('sparkles')}<input name="name" type="text" autocomplete="nickname" placeholder="2–12 个字符的昵称" maxlength="12" required /></div></label>
                  <label class="field"><span class="field-label">学院 <small>选填</small></span><div class="input-shell">${icon('leaf')}<input name="college" type="text" placeholder="如：计算机学院" maxlength="20" /></div></label>
                </div>`
              : ''
          }
          <label class="field">
            <span class="field-label">密码</span>
            <div class="input-shell">${icon('lock')}<input id="authPassword" name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" placeholder="${isRegister ? '至少 8 位，需含字母和数字' : '请输入密码'}" maxlength="72" required /><button type="button" class="input-eye" id="togglePassword" aria-label="显示或隐藏密码">${icon('eye')}</button></div>
          </label>
          ${
            isRegister
              ? `<label class="field"><span class="field-label">确认密码</span><div class="input-shell">${icon('lock')}<input id="authConfirm" name="confirm" type="password" autocomplete="new-password" placeholder="请再次输入密码" maxlength="72" required /></div></label>`
              : ''
          }
          <div id="authFeedback" class="auth-feedback ${state.authError ? 'is-error' : state.authNotice ? 'is-notice' : ''}" role="alert" aria-live="assertive">${state.authError ? `${icon('alert')}<span>${esc(state.authError)}</span>` : state.authNotice ? `${icon('info')}<span>${esc(state.authNotice)}</span>` : ''}</div>
          <button type="submit" class="btn btn-auth" id="authSubmit">${isRegister ? '注册并进入科小包' : '验证并登录'}${icon('arrowRight')}</button>
        </form>

        ${
          isRegister
            ? ''
            : `<div class="demo-box">
                <div class="demo-head"><span class="demo-tag">演示账号</span><span class="demo-pass">统一密码 <code>Xyzl@2026</code></span></div>
                <div class="demo-grid">
                  <button type="button" class="demo-account" data-fill-user="xiaoman" data-fill-pass="Xyzl@2026">
                    ${avatar({ avatarText: '满', avatarTone: 'amber', name: '林小满' }, 'sm')}
                    <span class="demo-who"><strong>林小满</strong><small>xiaoman · 淘宝淘书</small></span>
                    <span class="demo-fill">填入${icon('arrowRight')}</span>
                  </button>
                  <button type="button" class="demo-account" data-fill-user="chenyu" data-fill-pass="Xyzl@2026">
                    ${avatar({ avatarText: '屿', avatarTone: 'teal', name: '陈屿' }, 'sm')}
                    <span class="demo-who"><strong>陈屿</strong><small>chenyu · 出闲置</small></span>
                    <span class="demo-fill">填入${icon('arrowRight')}</span>
                  </button>
                </div>
                <p class="demo-hint">${icon('lock')} 账号密码经加盐哈希后保存在数据库，由服务端核对；演示账号不会自动登录。</p>
              </div>`
        }

        <div class="auth-switch">
          ${isRegister ? `已有账号？<button type="button" data-auth-switch="login">返回登录</button>` : `还没有账号？<button type="button" data-auth-switch="register">注册新账号</button>`}
        </div>
        <button type="button" class="auth-install ${canInstall ? '' : 'is-hidden'}" id="loginInstall">${icon('download')} 安装「科小包」到桌面，像 App 一样使用</button>
      </div>
      <p class="auth-footnote">${icon('shield')} 仅账号密码核对成功后可访问平台数据 · 会话采用 HttpOnly Cookie 保护</p>
    </section>
  </div>`;
}

function setAuthFeedback(message, tone = 'error') {
  const el = $('#authFeedback');
  if (!el) return;
  el.className = `auth-feedback ${tone === 'error' ? 'is-error' : tone === 'notice' ? 'is-notice' : ''}`;
  if (!message) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `${icon(tone === 'error' ? 'alert' : 'info')}<span>${esc(message)}</span>`;
}

function applyQueryAction() {
  const params = new URLSearchParams(window.location.search);
  const action = params.get('action');
  if (!action) return;
  history.replaceState(null, '', window.location.pathname);
  if (action === 'publish-demand') openPublish('demand');
  else if (action === 'schedule') {
    state.view = 'schedule';
    render();
  }
}

function bindLogin() {
  const form = $('#authForm');
  if (!form) return;
  const isRegister = state.authMode === 'register';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.authBusy) return;
    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim();
    const password = String(fd.get('password') || '');
    state.loginUsername = username;
    if (!username || !password) {
      state.authError = '请输入账号和密码';
      state.authNotice = '';
      setAuthFeedback(state.authError, 'error');
      return;
    }
    if (isRegister) {
      const name = String(fd.get('name') || '').trim();
      const college = String(fd.get('college') || '').trim();
      const confirm = String(fd.get('confirm') || '');
      if (name.length < 2 || name.length > 12) return setAuthFeedback('昵称需为 2–12 个字符', 'error');
      if (password !== confirm) return setAuthFeedback('两次输入的密码不一致，请重新确认', 'error');
      state.authBusy = true;
      const button = $('#authSubmit');
      button.disabled = true;
      button.innerHTML = '正在创建账号…';
      try {
        await api('/api/auth/register', { method: 'POST', body: { username, password, name, college } });
        state.authBusy = false;
        state.authMode = 'login';
        state.authNotice = '';
        state.loginUsername = '';
        await refreshState();
        state.view = 'home';
        render();
        showToast(`账号创建成功，欢迎你，${state.user.name}`);
        applyQueryAction();
      } catch (error) {
        state.authBusy = false;
        button.disabled = false;
        setAuthFeedback(error.message, 'error');
      }
      return;
    }
    state.authBusy = true;
    const button = $('#authSubmit');
    button.disabled = true;
    button.innerHTML = '正在核对账号与密码…';
    state.authError = '';
    state.authNotice = '';
    try {
      await api('/api/auth/login', { method: 'POST', body: { username, password } });
      state.authBusy = false;
      state.loginUsername = '';
      await refreshState();
      state.view = 'home';
      state.authMode = 'login';
      render();
      showToast(`欢迎回来，${state.user.name}`);
      applyQueryAction();
    } catch (error) {
      state.authBusy = false;
      button.disabled = false;
      button.innerHTML = `验证并登录${icon('arrowRight')}`;
      setAuthFeedback(error.message, 'error');
      const passwordInput = $('#authPassword');
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.focus();
      }
    }
  });

  $('#togglePassword')?.addEventListener('click', (event) => {
    const input = $('#authPassword');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    event.currentTarget.innerHTML = icon(show ? 'eyeOff' : 'eye');
  });

  $$('[data-fill-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const username = $('#authUsername');
      const password = $('#authPassword');
      if (!username || !password) return;
      username.value = btn.dataset.fillUser;
      password.value = btn.dataset.fillPass;
      state.loginUsername = btn.dataset.fillUser;
      setAuthFeedback('演示账号已填入，点击「验证并登录」由服务端核对密码。', 'notice');
      password.focus();
      $$('.demo-account').forEach((b) => b.classList.toggle('is-picked', b === btn));
    });
  });

  $$('[data-auth-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.authMode = btn.dataset.authSwitch;
      state.authError = '';
      state.authNotice = '';
      state.authBusy = false;
      render();
    });
  });

  $('#loginInstall')?.addEventListener('click', promptInstall);
}

/* ==========================================================================
   已登录 App 外壳
   ========================================================================== */

function renderShell() {
  const user = state.user;
  const activeNav = NAV_ITEMS.find((n) => n.id === state.view) || NAV_ITEMS[0];
  return `
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" data-nav="home" aria-label="科小包首页">
        ${brandMark(42)}
        <div class="brand-copy"><strong>科小包</strong><span>USTC · 让每次流转都顺路</span></div>
      </a>
      <button type="button" class="sidebar-publish" data-open-publish="supply">${icon('plus')}<span>发布闲置 / 求购</span></button>
      <nav class="side-nav" aria-label="主导航">
        <div class="side-nav-label">我的校园</div>
        ${NAV_ITEMS.map((item) => {
          const badge = navBadge(item.id);
          return `<button type="button" class="side-link ${state.view === item.id ? 'is-active' : ''}" data-nav="${item.id}">
            ${icon(item.icon)}<span>${item.label}</span>${badge ? `<em>${badge}</em>` : ''}
          </button>`;
        }).join('')}
      </nav>
      <div class="sidebar-spacer"></div>
      <div class="side-agent">
        <div class="side-agent-top"><span class="side-agent-orb">${icon('sparkles')}</span><span class="side-agent-pulse">AI 在线</span></div>
        <strong>AI 事务管家</strong>
        <p>把求购、闲置与面交排进你的校园节奏，只推荐真的顺路的时间。</p>
        <div class="side-agent-track"><span></span><i></i><i></i><i></i></div>
      </div>
      <div class="side-user">
        ${avatar(user, 'md')}
        <div class="side-user-copy"><strong>${esc(user.name)}</strong><span>${icon('shield')} 本校已核验 · 已脱敏</span></div>
        <button type="button" class="icon-btn side-logout" data-logout title="退出登录 / 切换账号" aria-label="退出登录或切换账号">${icon('logout')}</button>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar-left">
          <button type="button" class="topbar-mobile-brand" data-nav="home" aria-label="返回首页">${brandMark(34)}<strong>科小包</strong></button>
          <div class="topbar-title"><span class="topbar-dot"></span><span>${esc(activeNav.title)}</span><small>中国科学技术大学 · 演示环境</small></div>
        </div>
        <div class="topbar-actions">
          ${state.offline ? `<span class="offline-chip">${icon('wifiOff')} 离线模式</span>` : ''}
          <button type="button" class="install-btn ${state.installPrompt ? '' : 'is-hidden'}" id="installBtn">${icon('download')}<span>安装应用</span></button>
          <div class="bell-wrap">
            <button type="button" class="top-icon-btn" id="bellBtn" aria-label="通知" aria-expanded="${state.bellOpen}">${icon('bell')}${unreadCount() ? `<span class="bell-badge">${unreadCount() > 9 ? '9+' : unreadCount()}</span>` : ''}</button>
            ${state.bellOpen ? renderBellPanel() : ''}
          </div>
          <div class="topbar-me">${avatar(user, 'sm')}<span><strong>${esc(user.name)}</strong><small>@${esc(user.username)}</small></span></div>
          <button type="button" class="icon-btn top-logout" data-logout title="退出登录 / 切换账号" aria-label="退出登录或切换账号">${icon('logout')}</button>
        </div>
      </header>
      <main class="content view-${state.view}">
        ${renderView()}
      </main>
    </div>

    <nav class="bottom-nav" aria-label="底部导航">
      ${NAV_ITEMS.map((item) => {
        const badge = navBadge(item.id);
        return `<button type="button" class="bottom-link ${state.view === item.id ? 'is-active' : ''}" data-nav="${item.id}">${icon(item.icon)}<span>${item.label}</span>${badge ? `<em>${badge}</em>` : ''}</button>`;
      }).join('')}
    </nav>
    <div id="modalRoot">${renderModal()}</div>
    <div id="toastRoot"></div>
  </div>`;
}

function unreadCount() {
  return (state.data?.notifications || []).filter((n) => !n.read).length;
}

function pendingConfirmCount() {
  if (!state.data) return 0;
  const me = state.user.id;
  return state.data.appointments.filter((a) => a.status === 'PENDING' && !a.confirmedBy.includes(me)).length;
}

function navBadge(view) {
  if (view === 'matches') {
    const n = (state.data?.matches || []).filter((m) => m.status === 'SUGGESTED').length;
    return n || '';
  }
  if (view === 'schedule') return pendingConfirmCount() || '';
  return '';
}

function renderBellPanel() {
  const items = state.data.notifications;
  return `
  <div class="bell-panel" role="dialog" aria-label="通知列表">
    <div class="bell-head"><strong>消息通知</strong><span>${items.length ? '最近消息' : ''}</span></div>
    <div class="bell-list">
      ${items.length ? items.map((n) => {
        const tone = n.type.includes('appointment') ? 'amber' : n.type.includes('match') ? 'green' : 'blue';
        const ic = n.type === 'message' ? 'message' : n.type.includes('completed') ? 'checkCircle' : n.type.includes('invite') || n.type.includes('confirmed') || n.type.includes('locked') ? 'calendar' : 'sparkles';
        return `<button type="button" class="bell-item ${n.read ? '' : 'is-unread'}" data-notif-link="${esc(n.link)}">
          <span class="bell-ico tone-${tone}">${icon(ic)}</span>
          <span class="bell-copy"><strong>${esc(n.title)}</strong><small>${esc(n.body)}</small><time>${esc(relativeTime(n.createdAt))}</time></span>
        </button>`;
      }).join('') : `<div class="bell-empty">${icon('bell')}<span>暂时没有消息<br/>新的撮合与面交邀请会出现在这里</span></div>`}
    </div>
  </div>`;
}

function renderView() {
  switch (state.view) {
    case 'market':
      return renderMarket();
    case 'matches':
      return renderMatches();
    case 'schedule':
      return renderScheduleView();
    default:
      return renderHome();
  }
}

function renderOfflineBanner() {
  return state.offline ? `<div class="offline-banner">${icon('wifiOff')} 当前处于离线状态，可以浏览已缓存的应用外壳；登录与实时数据需要联网。</div>` : '';
}

/* ==========================================================================
   首页
   ========================================================================== */

function renderProductCard(supply, { compact = false, recommendation = null } = {}) {
  const users = userMap();
  const seller = users[supply.ownerId];
  const mine = supply.ownerId === state.user.id;
  const statusMeta = {
    ACTIVE: null,
    RESERVED: ['status-sky', '已预订 · 待面交'],
    SOLD: ['status-muted', '已售出'],
    DELISTED: ['status-muted', '已下架'],
  };
  const st = statusMeta[supply.status];
  const photos = Array.isArray(supply.images) ? supply.images : [];
  const planned = isInterested(supply.id);
  const personalized = Boolean(recommendation?.personalized && recommendation.reasons?.length);
  return `
  <article class="good-card ${compact ? 'good-card-compact' : ''} ${supply.status !== 'ACTIVE' ? 'is-inactive' : ''} ${personalized ? 'is-recommended' : ''}" data-supply-id="${esc(supply.id)}" tabindex="0" role="button" aria-label="查看 ${esc(supply.title)}">
    <div class="good-cover ${photos.length ? 'has-photo' : `tone-${esc(supply.coverTone)}`}">
      ${
        photos.length
          ? `<img class="good-photo" src="${esc(photos[0])}" alt="${esc(supply.title)} 实拍照片" loading="lazy" draggable="false" />`
          : `<span class="cover-orb orb-one"></span><span class="cover-orb orb-two"></span><span class="cover-emoji" role="img" aria-hidden="true">${esc(supply.coverEmoji)}</span>`
      }
      <span class="cover-condition">${esc(supply.conditionLabel)}</span>
      ${st ? `<span class="cover-status ${st[0]}">${esc(st[1])}</span>` : mine ? '<span class="cover-mine">我的发布</span>' : ''}
      ${photos.length ? `<span class="cover-photo-count">${icon('camera')}${photos.length > 1 ? `${photos.length} 张` : '实拍'}</span>` : ''}
      ${!mine && supply.status === 'ACTIVE' ? `<button type="button" class="interest-pill ${planned ? 'is-active' : ''}" data-interest-supply="${esc(supply.id)}" aria-pressed="${planned}" aria-label="${planned ? '编辑兴趣日程' : '把'} ${esc(supply.title)} ${planned ? '' : '加入我的日程'}">${icon('heart')}<span>${planned ? '已加入日程' : '感兴趣'}</span></button>` : ''}
    </div>
    <div class="good-body">
      ${personalized ? `<div class="rec-ribbon" title="${esc(recommendation.reasons.join('；'))}">${icon('sparkles')}<span>${esc(recommendation.reasons[0])}</span><em>AI 推荐</em></div>` : ''}
      <div class="good-price-row"><span class="good-price"><i>¥</i>${esc(formatPrice(supply.price))}</span>${supply.originalPrice ? `<span class="good-original">¥${esc(formatPrice(supply.originalPrice))}</span>` : ''}<span class="good-category">${esc(categoryLabel(supply.category))}</span></div>
      <h3 class="good-title">${esc(supply.title)}</h3>
      <p class="good-desc">${esc(supply.description)}</p>
      <div class="good-tags">${(supply.tags || []).slice(0, 3).map((t) => `<span># ${esc(t)}</span>`).join('')}</div>
      <div class="good-foot">
        <div class="good-seller">${avatar(seller, 'xs')}<span>${esc(seller?.name || '同学')}</span>${seller?.verified ? `<i class="mini-verified" title="本校已核验">${icon('shield')}</i>` : ''}</div>
        <div class="good-zone">${icon('pin')}${esc((supply.zones || []).slice(0, 2).join(' / ') || '面议')}</div>
      </div>
    </div>
  </article>`;
}

function formatPrice(n) {
  const value = Number(n);
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function isInterested(supplyId) {
  return (state.data?.interests || []).some((item) => item.supplyId === supplyId);
}

function thumbClass(supply) {
  return `${Array.isArray(supply?.images) && supply.images.length ? 'has-photo' : `tone-${supply?.coverTone || 'mint'}`}`;
}

function thumbInner(supply) {
  if (Array.isArray(supply?.images) && supply.images.length) {
    return `<img class="thumb-photo" src="${esc(supply.images[0])}" alt="" loading="lazy" draggable="false" />`;
  }
  return esc(supply?.coverEmoji || '🎁');
}

function pendingInviteForMe() {
  const me = state.user.id;
  return state.data.appointments.find((a) => a.status === 'PENDING' && !a.confirmedBy.includes(me));
}

function renderDemoGuide() {
  const invite = pendingInviteForMe();
  if (invite) {
    const me = state.user.id;
    const match = state.data.matches.find((m) => m.id === invite.matchId);
    const otherId = match?.buyerId === me ? match?.sellerId : match?.buyerId;
    const other = userMap()[otherId];
    return `
    <div class="demo-guide demo-guide-action">
      <span class="guide-badge">${icon('bell')} 待办提醒</span>
      <div class="guide-copy"><strong>${esc(other?.name || '对方')} 向你发起了面交邀请</strong><span>${esc(formatYmdLabel(invite.candidate.date))} ${esc(invite.candidate.start)}–${esc(invite.candidate.end)} · ${esc(invite.candidate.locationName)}，确认后即锁定物品。</span></div>
      <button type="button" class="btn btn-dark btn-sm" data-go-schedule>去确认时间${icon('arrowRight')}</button>
    </div>`;
  }
  const isXiaoman = state.user.username === 'xiaoman';
  if (isXiaoman) {
    return `
    <div class="demo-guide">
      <span class="guide-badge">${icon('sparkles')} 演示向导</span>
      <div class="guide-steps">
        <span><b>1</b> 发布一条示例求购</span>${icon('chevronRight')}
        <span><b>2</b> 查看双向撮合结果</span>${icon('chevronRight')}
        <span><b>3</b> 让 Agent 协调面交</span>${icon('chevronRight')}
        <span><b>4</b> 切换陈屿确认</span>
      </div>
      <div class="guide-actions">
        <button type="button" class="btn btn-dark btn-sm" data-demo-start>${icon('sparkles')} 用示例体验</button>
        <button type="button" class="guide-reset" data-reset-demo title="恢复到初始演示数据">${icon('refresh')} 重置数据</button>
      </div>
    </div>`;
  }
  return `
  <div class="demo-guide">
    <span class="guide-badge">${icon('light')} 小提示</span>
    <div class="guide-copy"><strong>用两个账号体验完整面交闭环</strong><span>在林小满的账号发布求购并让 Agent 协调；退出后用陈屿的账号登录，在「面交日程」里确认邀请。</span></div>
    <div class="guide-actions"><button type="button" class="btn btn-dark btn-sm" data-nav="market">${icon('store')} 逛逛集市</button><button type="button" class="guide-reset" data-reset-demo>${icon('refresh')} 重置数据</button></div>
  </div>`;
}

function renderHome() {
  const { supplies, demands, users, appointments } = state.data;
  const me = state.user;
  const activeSupplies = supplies.filter((s) => s.status === 'ACTIVE');
  const activeDemands = demands.filter((d) => d.status === 'ACTIVE');
  const recommendation = state.data.recommendations || { profile: { hasInterests: false, interestCount: 0, categories: [], topTags: [] }, items: [] };
  const profile = recommendation.profile;
  const recommend = recommendation.items
    .map((item) => ({ supply: supplies.find((s) => s.id === item.supplyId), recommendation: item }))
    .filter((entry) => entry.supply && entry.supply.status === 'ACTIVE')
    .slice(0, 4);
  if (!recommend.length) {
    [...activeSupplies.filter((s) => s.ownerId !== me.id), ...activeSupplies.filter((s) => s.ownerId === me.id)]
      .slice(0, 4)
      .forEach((s) => recommend.push({ supply: s, recommendation: null }));
  }
  const myConfirmed = appointments.filter((a) => a.status === 'CONFIRMED').length;
  return `
  ${renderOfflineBanner()}
  <section class="hero">
    <div class="hero-mesh"></div>
    <div class="hero-copy">
      <div class="hero-pill">${icon('sparkles')} AI 事务管家已在线 <span class="hero-pill-sep"></span> 懂课表，更懂顺路</div>
      <h1>校园事务，<br/><span>交给 AI 打理。</span></h1>
      <p class="hero-lead">从发布求购、出闲置，到双向撮合、协调面交，再到放进你的日程——AI 事务管家把琐碎的校园流转打理得刚刚好。</p>
      <div class="hero-actions">
        <button type="button" class="btn btn-amber btn-lg" data-open-publish="demand">${icon('sparkles')} 发布求购</button>
        <button type="button" class="btn btn-ghost-light btn-lg" data-open-publish="supply">${icon('plus')} 出闲置</button>
        <button type="button" class="hero-link" data-nav="market">逛逛集市${icon('arrowRight')}</button>
      </div>
      <div class="hero-trust">
        <span>${icon('shield')} 脱敏校园核验</span><span>${icon('shuffle')} 双向异步撮合</span><span>${icon('calendar')} 面交履约可追踪</span>
      </div>
    </div>
    <div class="hero-visual" aria-hidden="true">
      <div class="hero-orbit orbit-one"></div><div class="hero-orbit orbit-two"></div>
      <div class="float-chip chip-verified">${icon('shield')} 本校已核验</div>
      <div class="float-chip chip-route">${icon('pin')} 下课顺路 · 步行 3 min</div>
      <div class="agent-preview">
        <div class="agent-preview-head">
          <span class="ai-orb">${icon('sparkles')}</span>
          <div><strong>AI 事务管家 · 面交协调</strong><small>刚刚为你们找到 3 个方案</small></div>
          <span class="preview-badge">最优推荐</span>
        </div>
        <div class="preview-title-row">
          <div class="preview-thumb">📘</div>
          <div><strong>同济《高等数学》上册</strong><span>林小满 × 陈屿 · 面交时长 15 分钟</span></div>
          <div class="preview-score"><b>87</b><small>匹配分</small></div>
        </div>
        <div class="preview-timeline">
          <div class="pt-row"><span class="pt-time">11:40</span><span class="pt-dot mint"></span><div><strong>下课啦</strong><small>林小满 · 一教　→　陈屿 · 二教</small></div></div>
          <div class="pt-line"></div>
          <div class="pt-highlight">
            <div class="pt-h-top"><span>${icon('sparkles')} Agent 推荐方案</span><em>刚好顺路</em></div>
            <div class="pt-h-main"><strong>11:45 – 12:00</strong><span>${icon('pin')} 一食堂门口</span></div>
            <div class="pt-h-meta"><span>${icon('check')} 双方步行约 3 分钟</span><span>${icon('check')} 赶在用餐高峰前</span></div>
            <div class="pt-h-people"><span class="avatar-stack">${avatar(users.u1, 'xs')}${avatar(users.u2, 'xs')}</span><span>两人已确认 · 11:30 顺路提醒</span></div>
          </div>
          <div class="pt-line"></div>
          <div class="pt-row pt-row-last"><span class="pt-time">12:00</span><span class="pt-dot amber"></span><div><strong>从容去吃午饭</strong><small>不耽误下午的课，也不耽误吃饭</small></div></div>
        </div>
      </div>
    </div>
    <div class="hero-stats">
      <div><strong>${activeSupplies.length}</strong><span>件好物正在流转</span></div>
      <i></i>
      <div><strong>${activeDemands.length}</strong><span>条求购等待回应</span></div>
      <i></i>
      <div><strong>${myConfirmed || '—'}</strong><span>${myConfirmed ? '场面交已锁定' : '你的待确认面交'}</span></div>
    </div>
  </section>

  ${renderDemoGuide()}

  <section class="home-section">
    <div class="section-head">
      <div><span class="section-eyebrow">${profile.hasInterests ? 'PICKS FOR YOU · 懂你的推荐' : 'CAMPUS PICKS'}</span><h2>${profile.hasInterests ? '为你挑选的校园好物' : '校园里正在流转的好物'}</h2><p>${profile.hasInterests ? '根据你感兴趣的内容优先排序；点卡片左下角「感兴趣」加入日程，推荐还会继续变准。' : '来自本校已核验同学的闲置。点左下角「感兴趣」加入你的个性化日程，推荐会越来越懂你。'}</p></div>
      <button type="button" class="text-link" data-nav="market">查看全部 ${activeSupplies.length} 件${icon('arrowRight')}</button>
    </div>
    ${
      profile.hasInterests
        ? `<div class="rec-profile">
            <span class="rec-profile-orb">${icon('sparkles')}</span>
            <div class="rec-profile-copy"><strong>你的兴趣画像</strong><span>已加入 ${profile.interestCount} 个兴趣日程 · 按「品类偏好 + 标签重合」为你排序推荐</span></div>
            <div class="rec-chips">${profile.categories.map((c) => `<span class="rec-chip rec-chip-cat">${icon('heart')}${esc(c.label)}</span>`).join('')}${profile.topTags.map((t) => `<span class="rec-chip"># ${esc(t)}</span>`).join('')}</div>
            <button type="button" class="btn btn-soft btn-sm rec-schedule-link" data-nav="schedule">${icon('calendar')} 查看我的兴趣日程</button>
          </div>`
        : ''
    }
    <div class="goods-grid">
      ${recommend.map(({ supply, recommendation: rec }) => renderProductCard(supply, { recommendation: rec })).join('')}
    </div>
  </section>

  <section class="home-lower">
    <div class="home-demand-panel">
      <div class="section-head section-head-sm"><div><span class="section-eyebrow">SEEKING</span><h2>同学们正在找</h2></div><button type="button" class="text-link" data-nav="market" data-market-to="demand">全部求购${icon('arrowRight')}</button></div>
      <div class="demand-mini-list">
        ${activeDemands.slice(0, 3).map((d) => {
          const owner = users.find((u) => u.id === d.ownerId);
          return `<button type="button" class="demand-mini" data-nav="market" data-market-to="demand">
            <span class="quote-mark">“</span>
            <div class="demand-mini-copy"><p>${esc(d.rawText)}</p><div><span>${esc(owner?.name || '同学')} · ${esc(owner?.college || '在校生')}</span><span class="demand-budget">${d.parsed?.budgetMax ? `预算 ¥${d.parsed.budgetMax} 以内` : '预算面议'}</span></div></div>
            ${icon('arrowUpRight')}
          </button>`;
        }).join('')}
      </div>
    </div>
    <div class="home-agent-note">
      <div class="han-orb">${icon('sparkles')}</div>
      <span class="section-eyebrow">AI MEET AGENT</span>
      <h2>不是找一个“都有空”的时间，<br/>而是找一段<em>刚好顺路</em>的间隙。</h2>
      <p>它懂你 11:40 下课从一教出来，也懂对方在二教；会算上步行时间，会记得你想赶在 12:00 用餐高峰前见面，还会在 11:30 提醒你收拾东西出发。</p>
      <div class="han-points"><span>${icon('check')} 共同空闲窗口</span><span>${icon('check')} 教学楼步行耗时</span><span>${icon('check')} 避开用餐高峰</span><span>${icon('check')} 不耽误下一节课</span></div>
      <button type="button" class="btn btn-dark" data-nav="matches">${icon('shuffle')} 去撮合中心看看</button>
    </div>
  </section>`;
}

/* ==========================================================================
   校园集市
   ========================================================================== */

function visibleSupplies({ publicOnly = false } = {}) {
  const me = state.user.id;
  return state.data.supplies.filter((s) => s.status === 'ACTIVE' || (!publicOnly && s.ownerId === me));
}

function visibleDemands({ publicOnly = false } = {}) {
  const me = state.user.id;
  return state.data.demands.filter((d) => d.status === 'ACTIVE' || (!publicOnly && d.ownerId === me));
}

function renderSupplyStatus(supply) {
  if (supply.status === 'RESERVED') return statusPill('sky', '已预订 · 待面交');
  if (supply.status === 'SOLD') return statusPill('muted', '已售出 · 已完成');
  if (supply.status === 'DELISTED') return statusPill('muted', '已下架');
  return statusPill('green', '在售中');
}

function renderDemandStatus(demand) {
  if (demand.status === 'RESERVED') return statusPill('sky', '已匹配 · 待面交');
  if (demand.status === 'COMPLETED') return statusPill('muted', '求购已完成');
  if (demand.status === 'DELISTED') return statusPill('muted', '已撤回');
  return statusPill('green', '求购中');
}

function filteredMarket() {
  const q = state.marketSearch.trim().toLowerCase();
  const cat = state.marketCategory;
  if (state.marketTab === 'supply') {
    const list = visibleSupplies().filter((s) => {
      if (cat !== 'all' && s.category !== cat) return false;
      if (!q) return true;
      return [s.title, s.description, s.conditionLabel, ...(s.tags || [])].join(' ').toLowerCase().includes(q);
    });
    return list;
  }
  const list = visibleDemands().filter((d) => {
    if (cat !== 'all' && d.parsed?.category !== cat) return false;
    if (!q) return true;
    return [d.rawText, ...(d.parsed?.keywords || []), d.parsed?.categoryLabel || ''].join(' ').toLowerCase().includes(q);
  });
  return list;
}

function renderMarketResults() {
  const list = filteredMarket();
  const users = userMap();
  const me = state.user.id;
  if (!list.length) {
    return `<div class="empty-state empty-market">
      <div class="empty-art">${icon('search')}</div>
      <h3>${state.marketSearch || state.marketCategory !== 'all' ? '没有找到符合条件的内容' : '这里还很安静'}</h3>
      <p>${state.marketSearch || state.marketCategory !== 'all' ? '换个关键词或分类试试，也可以直接发布一条求购，让供给主动来找你。' : '发布第一条求购或闲置，让 Agent 帮你找到对的人。'}</p>
      <div class="empty-actions"><button type="button" class="btn btn-dark btn-sm" data-open-publish="demand">${icon('sparkles')} 发布求购</button><button type="button" class="btn btn-soft btn-sm" data-open-publish="supply">${icon('plus')} 出闲置</button></div>
    </div>`;
  }
  if (state.marketTab === 'supply') {
    return `<div class="goods-grid">${list.map((s) => renderProductCard(s)).join('')}</div>`;
  }
  return `<div class="demand-grid">${list.map((d) => {
    const owner = users[d.ownerId];
    const p = d.parsed || {};
    const mine = d.ownerId === me;
    return `<article class="demand-card ${mine ? 'is-mine' : ''} ${d.status !== 'ACTIVE' ? 'is-inactive' : ''}">
      <div class="demand-card-top"><div class="demand-owner">${avatar(owner, 'md')}<div><strong>${esc(owner?.name || '同学')}<i class="mini-verified">${icon('shield')}</i></strong><span>${esc(owner?.college || '在校生')} · ${esc(owner?.grade || '')}</span></div></div>${renderDemandStatus(d)}</div>
      <div class="demand-quote">${icon('message')}<p>${esc(d.rawText)}</p></div>
      ${
        (d.images || []).length
          ? `<div class="demand-photos count-${d.images.length}">${d.images.map((url, i) => `<button type="button" class="demand-photo" data-lightbox-src="${esc(url)}" data-lightbox-alt="${esc(owner?.name || '同学')}的求购参考图 ${i + 1}" aria-label="放大查看求购参考图 ${i + 1}"><img src="${esc(url)}" alt="求购参考图 ${i + 1}" loading="lazy" draggable="false" /></button>`).join('')}</div>`
          : ''
      }
      <div class="parsed-box">
        <div class="parsed-title"><span>${icon('sparkles')} Agent 需求理解</span><small>${esc(p.categoryLabel || categoryLabel(p.category))}</small></div>
        <div class="parsed-chips">
          ${(p.keywords || []).map((k) => `<span class="kw-chip"># ${esc(k)}</span>`).join('')}
          ${p.budgetMax ? `<span class="kw-chip kw-amber">预算 ≤ ¥${esc(formatPrice(p.budgetMax))}</span>` : ''}
          ${p.deadlineLabel ? `<span class="kw-chip kw-blue">${esc(p.deadlineLabel)}</span>` : ''}
          ${(p.preferredZones || []).length ? p.preferredZones.map((z) => `<span class="kw-chip kw-green">${icon('pin')}${esc(z)}</span>`).join('') : '<span class="kw-chip kw-green">面交区域灵活</span>'}
        </div>
      </div>
      <div class="demand-card-foot"><span>${relativeTime(d.createdAt)}发布</span>${mine && d.status === 'ACTIVE' ? `<button type="button" class="link-danger" data-withdraw-demand="${esc(d.id)}">撤回求购</button>` : mine ? '<span class="mine-label">我的求购</span>' : `<button type="button" class="link-soft" data-open-publish="supply">我有类似闲置 ${icon('arrowRight')}</button>`}</div>
    </article>`;
  }).join('')}</div>`;
}

function renderMarket() {
  const categories = [['all', '全部'], ['textbook', '教材资料'], ['digital', '数码电子'], ['dorm', '宿舍好物'], ['sports', '运动户外'], ['other', '其他好物']];
  const activeSupplyCount = state.data.supplies.filter((s) => s.status === 'ACTIVE').length;
  const activeDemandCount = state.data.demands.filter((d) => d.status === 'ACTIVE').length;
  return `
  ${renderOfflineBanner()}
  <div class="page-head">
    <div><span class="section-eyebrow">CAMPUS MARKET</span><h1>校园集市</h1><p>好物不闲置，让它在校园里继续发光。每一笔流转，都有清晰的归属与状态。</p></div>
    <div class="page-head-actions"><button type="button" class="btn btn-amber" data-open-publish="demand">${icon('sparkles')} 发布求购</button><button type="button" class="btn btn-dark" data-open-publish="supply">${icon('plus')} 出闲置</button></div>
  </div>
  <div class="market-toolbar">
    <div class="segmented" role="tablist" aria-label="集市分类切换">
      <button type="button" role="tab" aria-selected="${state.marketTab === 'supply'}" class="${state.marketTab === 'supply' ? 'is-active' : ''}" data-market-tab="supply">${icon('bag')} 在售好物<em>${activeSupplyCount}</em></button>
      <button type="button" role="tab" aria-selected="${state.marketTab === 'demand'}" class="${state.marketTab === 'demand' ? 'is-active' : ''}" data-market-tab="demand">${icon('message')} 同学求购<em>${activeDemandCount}</em></button>
    </div>
    <div class="market-search"><span>${icon('search')}</span><input id="marketSearch" type="search" placeholder="${state.marketTab === 'supply' ? '搜索教材、数码、宿舍好物…' : '搜索大家正在求购什么…'}" value="${esc(state.marketSearch)}" autocomplete="off" aria-label="搜索集市" /><button type="button" id="clearSearch" class="search-clear ${state.marketSearch ? '' : 'is-hidden'}" aria-label="清空搜索">${icon('x')}</button></div>
  </div>
  <div class="category-row" role="group" aria-label="按分类筛选">
    ${categories.map(([id, label]) => `<button type="button" class="cat-chip ${state.marketCategory === id ? 'is-active' : ''}" data-category="${id}">${id === 'all' ? '' : `<span>${CATEGORY_META[id].emoji}</span>`}${label}</button>`).join('')}
  </div>
  <div id="marketResults">${renderMarketResults()}</div>`;
}

function bindSupplyCardOpen(root = document) {
  $$('[data-supply-id]', root).forEach((card) => {
    const open = () => openSupplyDetail(card.dataset.supplyId);
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });
}

function bindInterestButtons(root = document) {
  $$('[data-interest-supply]', root).forEach((btn) => btn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    openInterestModal(btn.dataset.interestSupply);
  }));
}

function openLightbox(src, alt) {
  if (typeof src !== 'string' || !src.startsWith('/uploads/')) return;
  state.modal = { type: 'lightbox', src, alt: alt || '照片预览' };
  updateModal();
}

function bindPhotoLightbox(root = document) {
  $$('[data-lightbox-src]', root).forEach((btn) => btn.addEventListener('click', () => openLightbox(btn.dataset.lightboxSrc, btn.dataset.lightboxAlt)));
}

async function doWithdrawDemand(id, btn) {
  if (btn) btn.disabled = true;
  try {
    await api(`/api/demands/${id}/withdraw`, { method: 'POST' });
    await refreshState();
    render();
    showToast('求购已撤回，相关推荐已同步关闭', 'info');
  } catch (error) {
    if (btn) btn.disabled = false;
  }
}

async function doDelistSupply(id, btn) {
  if (btn) btn.disabled = true;
  try {
    await api(`/api/supplies/${id}/delist`, { method: 'POST' });
    state.modal = null;
    await refreshState();
    render();
    showToast('闲置已下架，不再参与匹配', 'info');
  } catch (error) {
    if (btn) btn.disabled = false;
  }
}

function bindMarket() {
  bindSupplyCardOpen();
  bindPhotoLightbox();
  bindInterestButtons();
  $$('[data-market-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.marketTab = btn.dataset.marketTab;
      state.marketCategory = 'all';
      state.marketSearch = '';
      render();
    });
  });
  $$('[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.marketCategory = btn.dataset.category;
      render();
    });
  });
  const input = $('#marketSearch');
  input?.addEventListener('input', () => {
    state.marketSearch = input.value;
    $('#marketResults').innerHTML = renderMarketResults();
    $('#clearSearch')?.classList.toggle('is-hidden', !input.value);
    bindSupplyCardOpen($('#marketResults'));
    bindPublishTriggers($('#marketResults'));
    bindWithdrawButtons($('#marketResults'));
    bindPhotoLightbox($('#marketResults'));
    bindInterestButtons($('#marketResults'));
  });
  $('#clearSearch')?.addEventListener('click', () => {
    state.marketSearch = '';
    render();
    $('#marketSearch')?.focus();
  });
  bindWithdrawButtons();
}

function bindWithdrawButtons(root = document) {
  $$('[data-withdraw-demand]', root).forEach((btn) => {
    btn.addEventListener('click', () => doWithdrawDemand(btn.dataset.withdrawDemand, btn));
  });
}

function bindPublishTriggers(root = document) {
  $$('[data-open-publish]', root).forEach((btn) => btn.addEventListener('click', () => openPublish(btn.dataset.openPublish || 'supply')));
}

/* ==========================================================================
   撮合中心
   ========================================================================== */

function findAppointmentForMatch(matchId) {
  return state.data.appointments.find((a) => a.matchId === matchId) || null;
}

function messagesForMatch(matchId) {
  return (state.data?.messages || [])
    .filter((m) => m.matchId === matchId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

function unreadMessages(matchId) {
  const me = state.user.id;
  return messagesForMatch(matchId).filter((m) => m.senderId !== me && !m.readAt).length;
}

function chatAvailable(match) {
  if (!match) return false;
  if (['SUGGESTED', 'INVITED', 'LOCKED'].includes(match.status)) return true;
  return match.status === 'COMPLETED' && messagesForMatch(match.id).length > 0;
}

function chatActionButton(match, extraClass = '') {
  if (!chatAvailable(match)) return '';
  const unread = unreadMessages(match.id);
  return `<button type="button" class="btn btn-soft btn-chat-msg ${extraClass}" data-open-chat="${esc(match.id)}">${icon('message')} 事务留言${unread ? `<em>${unread}</em>` : ''}</button>`;
}

function matchStatusView(match) {
  const me = state.user.id;
  const appt = findAppointmentForMatch(match.id);
  if (match.status === 'SUGGESTED') return { kind: 'amber', label: '待协调面交', action: 'agent' };
  if (match.status === 'INVITED' && appt) {
    if (appt.status === 'PENDING') {
      return appt.confirmedBy.includes(me)
        ? { kind: 'sky', label: '已发起邀请 · 等待对方确认', action: 'waiting' }
        : { kind: 'amber', label: '对方已发起邀请 · 待你确认', action: 'confirm' };
    }
    return { kind: 'sky', label: '面交邀请处理中', action: 'schedule' };
  }
  if (match.status === 'LOCKED') return { kind: 'green', label: '面交已锁定', action: 'schedule' };
  if (match.status === 'COMPLETED') return { kind: 'muted', label: '面交已完成', action: 'schedule' };
  return { kind: 'muted', label: '推荐已关闭', action: '' };
}

function renderAnalyzingCard() {
  const a = state.analyzing;
  if (!a) return '';
  const isDemand = a.kind === 'demand';
  return `
  <div class="analyzing-card">
    <div class="analyzing-radar"><span class="radar-ring r1"></span><span class="radar-ring r2"></span><span class="radar-core">${icon('sparkles')}</span></div>
    <div class="analyzing-copy">
      <span class="section-eyebrow">BIDIRECTIONAL MATCHING</span>
      <h3>${isDemand ? '正在为你的求购，寻找刚刚好的供给…' : '正在为你的闲置，寻找正在等待它的同学…'}</h3>
      <p class="analyzing-sub">「${esc(a.preview)}」</p>
      <div class="analyzing-steps">
        ${(isDemand ? ['理解求购关键词', '检索在售好物', '计算预算与区域匹配度'] : ['解析闲置特征', '扫描同学求购', '计算关键词与预算匹配度']).map((step, i) => `<span style="--delay:${i * 0.38}s">${icon('check')}${step}</span>`).join('')}
      </div>
    </div>
    <div class="analyzing-bars"><i></i><i></i><i></i><i></i><i></i></div>
  </div>`;
}

function renderMatchCard(match) {
  const { supplies, demands, users } = state.data;
  const me = state.user.id;
  const supply = supplies.find((s) => s.id === match.supplyId);
  const demand = demands.find((d) => d.id === match.demandId);
  const seller = users.find((u) => u.id === match.sellerId);
  const buyer = users.find((u) => u.id === match.buyerId);
  if (!supply || !demand) return '';
  const view = matchStatusView(match);
  const p = demand.parsed || {};
  const other = match.buyerId === me ? seller : buyer;
  let actions = '';
  if (view.action === 'agent') {
    actions = `<button type="button" class="btn btn-dark btn-glow" data-plan-match="${esc(match.id)}">${icon('sparkles')} 让 Agent 协调面交</button>`;
  } else if (view.action === 'confirm') {
    actions = `<button type="button" class="btn btn-amber" data-go-schedule>${icon('calendar')} 去确认面交时间</button>`;
  } else if (view.action === 'schedule' || view.action === 'waiting') {
    actions = `<button type="button" class="btn btn-soft" data-go-schedule>${icon('calendar')} ${view.action === 'waiting' ? '查看约定进度' : '查看面交凭证'}</button>`;
  }
  actions += chatActionButton(match);
  return `
  <article class="match-card" data-match-id="${esc(match.id)}">
    <div class="match-top">
      <div class="match-top-left">${statusPill(view.kind, view.label)}<span class="match-time">${icon('clock')}${relativeTime(match.createdAt)}撮合</span></div>
      <div class="match-score"><span class="score-ring" style="--score:${match.score}"><b>${match.score}</b><small>%</small></span><span class="score-copy"><strong>匹配度</strong><small>规则可解释</small></span></div>
    </div>
    <div class="match-pair">
      <div class="pair-side pair-demand">
        <div class="pair-label"><span class="pair-ico">${icon('message')}</span><div><small>求购需求</small><strong>${esc(buyer?.name || '同学')} 想要</strong></div>${buyer?.id === me ? '<em>我发布的</em>' : ''}</div>
        <p class="pair-quote">“${esc(demand.rawText)}”</p>
        <div class="pair-chips">${(p.keywords || []).slice(0, 4).map((k) => `<span># ${esc(k)}</span>`).join('')}${p.budgetMax ? `<span class="chip-budget">预算 ≤ ¥${esc(formatPrice(p.budgetMax))}</span>` : ''}${(demand.images || []).length ? `<span class="chip-photo">${icon('camera')} ${demand.images.length} 张参考图</span>` : ''}</div>
        <div class="pair-meta"><span>${icon('clock')}${esc(p.deadlineLabel || '本周内')}</span><span>${icon('pin')}${esc((p.preferredZones || []).length ? p.preferredZones.join(' / ') : '面交区域灵活')}</span></div>
      </div>
      <div class="pair-bridge" aria-hidden="true">
        <span class="bridge-line"></span>
        <span class="bridge-core">${icon('shuffle')}</span>
        <span class="bridge-line"></span>
        <small>双向匹配</small>
      </div>
      <div class="pair-side pair-supply">
        <div class="pair-label"><span class="pair-ico pair-ico-green">${icon('bag')}</span><div><small>匹配到的好物</small><strong>${esc(seller?.name || '同学')} 的闲置</strong></div>${seller?.id === me ? '<em class="em-green">我的发布</em>' : ''}</div>
        <div class="pair-product">
          <span class="pair-thumb ${thumbClass(supply)}">${thumbInner(supply)}</span>
          <div class="pair-product-copy"><h3>${esc(supply.title)}</h3><p>${esc(supply.conditionLabel)} · ${esc((supply.zones || []).slice(0, 2).join(' / '))}</p><strong><i>¥</i>${esc(formatPrice(supply.price))}</strong></div>
        </div>
        <div class="pair-meta"><span>${icon('pin')}${esc(supply.zones?.[0] || '校内面交')}</span><span>${icon('shield')}本校已核验 · ${esc(seller?.college || '在校生')}</span></div>
      </div>
    </div>
    <div class="match-bottom">
      <div class="match-reasons"><span class="reasons-title">${icon('sparkles')} 为什么匹配</span><div class="reasons-list">${match.reasons.map((r) => `<span>${icon('check')}${esc(r)}</span>`).join('')}</div></div>
      <div class="match-actions"><div class="match-action-group">${actions}</div></div>
    </div>
  </article>`;
}

function renderMatches() {
  const matches = state.data.matches || [];
  const active = matches.filter((m) => ['SUGGESTED', 'INVITED', 'LOCKED'].includes(m.status));
  const history = matches.filter((m) => !['SUGGESTED', 'INVITED', 'LOCKED'].includes(m.status));
  return `
  ${renderOfflineBanner()}
  <div class="page-head">
    <div><span class="section-eyebrow">SMART MATCHING</span><h1>撮合中心</h1><p>求购找供给，供给也找求购。发布的那一刻，引擎就开始在两个方向同时寻找对的人。</p></div>
    <div class="page-head-actions"><button type="button" class="btn btn-soft btn-border" data-open-publish="demand">${icon('plus')} 再来一条求购</button></div>
  </div>
  ${renderAnalyzingCard()}
  ${
    !matches.length && !state.analyzing
      ? `<div class="empty-state empty-matches">
          <div class="empty-match-art">
            <span class="ema-side ema-left">${icon('message')}<small>求购</small></span>
            <span class="ema-bridge">${icon('shuffle')}</span>
            <span class="ema-side ema-right">${icon('bag')}<small>供给</small></span>
          </div>
          <h3>匹配正在路上</h3>
          <p>发布一条求购，让已有的好物主动找到你；<br/>或者发布一件闲置，让正在等待它的同学看见。</p>
          <div class="empty-actions"><button type="button" class="btn btn-amber" data-open-publish="demand">${icon('sparkles')} 发布求购</button><button type="button" class="btn btn-dark" data-open-publish="supply">${icon('plus')} 出闲置</button></div>
          <div class="empty-tip">${icon('info')} 撮合为异步推送：发布后稍等片刻，结果会自动出现在这里${state.user.username === 'chenyu' ? '；也可以在通知里查看新动态' : '。'}</div>
        </div>`
      : `${active.length ? `<div class="match-list">${active.map(renderMatchCard).join('')}</div>` : !state.analyzing ? `<div class="empty-state empty-matches"><div class="empty-match-art"><span class="ema-side ema-left">${icon('message')}<small>求购</small></span><span class="ema-bridge">${icon('shuffle')}</span><span class="ema-side ema-right">${icon('bag')}<small>供给</small></span></div><h3>暂时没有进行中的撮合</h3><p>每一次发布都会自动触发双向匹配，去集市看看或者再发布一条吧。</p><div class="empty-actions"><button type="button" class="btn btn-amber" data-open-publish="demand">${icon('sparkles')} 发布求购</button><button type="button" class="btn btn-dark" data-open-publish="supply">${icon('plus')} 出闲置</button></div></div>` : ''}
         ${history.length ? `<section class="match-history"><div class="section-head section-head-sm"><div><span class="section-eyebrow">HISTORY</span><h2>历史撮合</h2></div></div><div class="match-list match-list-history">${history.map(renderMatchCard).join('')}</div></section>` : ''}`
  }`;
}

function bindMatches() {
  $$('[data-plan-match]').forEach((btn) => btn.addEventListener('click', () => openAgent(btn.dataset.planMatch)));
}

/* ==========================================================================
   面交日程
   ========================================================================== */

function enrichAppointment(appt) {
  const me = state.user.id;
  const match = state.data.matches.find((m) => m.id === appt.matchId);
  if (!match) return null;
  const supply = state.data.supplies.find((s) => s.id === match.supplyId);
  const demand = state.data.demands.find((d) => d.id === match.demandId);
  const otherId = match.buyerId === me ? match.sellerId : match.buyerId;
  const other = userMap()[otherId];
  return { ...appt, match, supply, demand, other };
}

function renderAppointmentDateBlock(candidate) {
  const d = ymdToDate(candidate.date);
  return `<div class="appt-date"><span>${d.getMonth() + 1} 月</span><strong>${String(d.getDate()).padStart(2, '0')}</strong><small>${WEEKDAYS[d.getDay()]}</small></div>`;
}

function renderPendingAppointment(appt) {
  const me = state.user.id;
  const waitingMe = appt.confirmedBy.includes(me);
  const c = appt.candidate;
  return `
  <article class="appt-card ${waitingMe ? 'appt-waiting' : 'appt-needs-action'}">
    ${renderAppointmentDateBlock(c)}
    <div class="appt-main">
      <div class="appt-top">
        ${waitingMe ? statusPill('sky', '已发起邀请 · 等待对方确认') : statusPill('amber', '等待你确认')}
        <span class="appt-from">${waitingMe ? `你向 ${esc(appt.other?.name || '对方')} 发出邀请` : `${esc(appt.other?.name || '对方')} 向你发出邀请`}</span>
      </div>
      <div class="appt-title-row"><span class="appt-thumb ${thumbClass(appt.supply)}">${thumbInner(appt.supply)}</span><div><small>面交物品</small><h3>${esc(appt.supply?.title || '校园闲置')}</h3></div></div>
      <div class="appt-facts">
        <div><span class="fact-ico">${icon('clock')}</span><div><small>约定时间</small><strong>${esc(c.start)} – ${esc(c.end)} <i>· ${esc(formatYmdLabel(c.date))} · ${esc(String(c.durationMin || 15))} 分钟</i></strong></div></div>
        <div><span class="fact-ico">${icon('pin')}</span><div><small>面交地点</small><strong>${esc(c.locationName)} <i>· ${esc(c.zone)}</i></strong></div></div>
      </div>
      <div class="agent-reason-line">${icon('sparkles')}<span><b>Agent 推荐理由</b>${(c.reasons || []).map(esc).join(' · ')}</span></div>
      ${
        waitingMe
          ? `<div class="waiting-note"><span class="waiting-dots"><i></i><i></i><i></i></span><span>邀请已送达 ${esc(appt.other?.name || '对方')}，对方确认后才会锁定时间与物品。你可以从右上角退出，切换到对方账号完成确认，或先在事务留言里和 TA 说一声。</span></div><div class="appt-actions appt-actions-soft">${chatActionButton(appt.match)}<span class="appt-action-hint">${icon('shield')} 留言仅撮合双方可见，联系方式自动隐藏</span></div>`
          : `<div class="appt-actions"><button type="button" class="btn btn-dark" data-confirm-appt="${esc(appt.id)}">${icon('check')} 确认这个时间</button><button type="button" class="btn btn-soft" data-decline-appt="${esc(appt.id)}">不太合适，婉拒</button>${chatActionButton(appt.match)}<span class="appt-action-hint">${icon('shield')} 确认后才会锁定物品并关闭其他推荐</span></div>`
      }
    </div>
  </article>`;
}

function renderConfirmedTicket(appt) {
  const c = appt.candidate;
  const code = `XY-${appt.id.replace('a_', '').slice(-4).toUpperCase()}`;
  const users = userMap();
  const match = appt.match;
  const seller = users[match.sellerId];
  const buyer = users[match.buyerId];
  return `
  <article class="ticket">
    <div class="ticket-glow"></div>
    <div class="ticket-main">
      <div class="ticket-top"><span class="ticket-brand">${icon('sparkles')} 科小包 · 面交凭证</span>${statusPill('green', '已锁定 · 待面交')}</div>
      <div class="ticket-title-row"><span class="ticket-thumb ${thumbClass(appt.supply)}">${thumbInner(appt.supply)}</span><div><small>${esc(appt.supply?.category ? categoryLabel(appt.supply.category) : '校园好物')}</small><h3>${esc(appt.supply?.title || '校园闲置')}</h3></div></div>
      <div class="ticket-when"><div><small>${esc(formatYmdLabel(c.date))}</small><strong>${esc(c.start)}<i>—</i>${esc(c.end)}</strong></div><div class="ticket-place"><small>面交地点</small><strong>${icon('pin')}${esc(c.locationName)}</strong><span>${esc(c.zone)} · 面交 ${esc(String(c.durationMin || 15))} 分钟</span></div></div>
      <div class="ticket-parties">
        <div class="tparty">${avatar(seller, 'sm')}<div><small>供给方 · 已核验</small><strong>${esc(seller?.name || '同学')}</strong></div>${icon('checkCircle', 'tparty-check')}</div>
        <span class="ticket-x">${icon('shuffle')}</span>
        <div class="tparty">${avatar(buyer, 'sm')}<div><small>求购方 · 已核验</small><strong>${esc(buyer?.name || '同学')}</strong></div>${icon('checkCircle', 'tparty-check')}</div>
      </div>
      <div class="ticket-bottom-row"><div class="ticket-remind">${icon('bell')}<span>已安排 <b>${esc(c.remindTime || '')}</b> 的顺路提醒：再提醒你们带好物品，提前几分钟出发。</span></div>${chatActionButton(appt.match, 'ticket-chat-btn')}</div>
    </div>
    <div class="ticket-stub">
      <div class="stub-code" aria-label="面交确认码">${esc(code)}</div>
      <span class="stub-label">见面时核对确认码</span>
      <div class="stub-dash"></div>
      <button type="button" class="btn btn-amber btn-block" data-complete-appt="${esc(appt.id)}">${icon('checkCircle')} 确认完成面交</button>
      <small>完成后好物将标记为已售出</small>
    </div>
  </article>`;
}

function renderHistoryAppointment(appt) {
  const c = appt.candidate;
  const completed = appt.status === 'COMPLETED';
  const label = completed ? '已完成' : appt.status === 'DECLINED' ? '已婉拒' : '已取消';
  return `
  <article class="appt-card appt-history ${completed ? 'appt-done' : 'appt-declined'}">
    ${renderAppointmentDateBlock(c)}
    <div class="appt-main">
      <div class="appt-top">${statusPill(completed ? 'green' : 'muted', label)}<span class="appt-from">${completed ? '好物已继续流转' : '本次邀请已结束'}</span></div>
      <div class="appt-title-row"><span class="appt-thumb ${thumbClass(appt.supply)}">${thumbInner(appt.supply)}</span><div><h3>${esc(appt.supply?.title || '校园闲置')}</h3><p class="appt-history-meta">${esc(c.start)}–${esc(c.end)} · ${esc(c.locationName)} · 与 ${esc(appt.other?.name || '同学')}</p></div></div>
      ${completed ? `<div class="done-banner">${icon('checkCircle')} 面交已完成，${esc(appt.other?.name || '对方')} 与你一起让这件好物继续发光。</div>` : ''}
      ${chatAvailable(appt.match) ? `<div class="appt-history-actions">${chatActionButton(appt.match)}</div>` : ''}
    </div>
  </article>`;
}

function renderTimetable() {
  const me = state.user;
  const day = state.scheduleDay ?? 0;
  const weekDays = state.data.weekDays;
  const events = (me.schedule || []).filter((e) => e.day === day).sort((a, b) => a.start.localeCompare(b.start));
  const confirmedOrPending = state.data.appointments
    .map(enrichAppointment)
    .filter((a) => a && ['PENDING', 'CONFIRMED'].includes(a.status) && a.candidate.date === weekDays[day]);
  const interests = (state.data.interests || [])
    .filter((plan) => plan.day === day)
    .map((plan) => ({ plan, supply: state.data.supplies.find((s) => s.id === plan.supplyId) }))
    .filter((entry) => entry.supply);
  const dayNames = ['一', '二', '三', '四', '五'];
  const items = [
    ...events.map((e) => ({ type: e.type || 'course', start: e.start, end: e.end, title: e.title, location: e.location })),
    ...confirmedOrPending.map((a) => ({ type: 'meet', start: a.candidate.start, end: a.candidate.end, title: `${a.status === 'CONFIRMED' ? '面交' : '待确认面交'} · ${a.supply?.title || '好物'}`, location: a.candidate.zone })),
    ...interests.map(({ plan, supply }) => ({
      type: 'interest',
      start: plan.start,
      end: plan.end,
      title: `感兴趣 · ${supply.title}`,
      location: plan.note || `${supply.conditionLabel} · ¥${formatPrice(supply.price)}`,
      status: supply.status,
    })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return `
  <aside class="timetable-card">
    <div class="tt-head"><div><span class="section-eyebrow">MY RHYTHM</span><h3>我的校园节奏</h3></div><div class="tt-head-actions"><span class="tt-private">${icon('lock')} 仅自己可见</span><button type="button" class="tt-edit" data-edit-schedule>${icon('edit')} 编辑日程</button></div></div>
    <div class="tt-days" role="tablist" aria-label="选择星期">
      ${dayNames.map((name, i) => {
        const d = ymdToDate(weekDays[i]);
        return `<button type="button" role="tab" aria-selected="${day === i}" class="tt-day ${day === i ? 'is-active' : ''}" data-day="${i}"><span>周${name}</span><strong>${d.getDate()}</strong></button>`;
      }).join('')}
    </div>
    <div class="tt-date-label">${esc(formatYmdLabel(weekDays[day]))}${day === 0 ? ' · 新的一周' : ''}</div>
    <div class="tt-list">
      ${items.length ? items.map((it) => `<div class="tt-item tt-${it.type}"><div class="tt-time"><strong>${esc(it.start)}</strong><span>${esc(it.end)}</span></div><div class="tt-bar"></div><div class="tt-info"><strong>${esc(it.title)}</strong><span>${icon(it.type === 'interest' ? 'heart' : 'pin')}${esc(it.location)}${it.type === 'meet' ? ` ${icon('sparkles')}Agent 已计入通勤` : ''}${it.type === 'interest' ? ` ${it.status !== 'ACTIVE' ? `<em class="tt-plan-state">${it.status === 'SOLD' ? '已售出' : it.status === 'RESERVED' ? '已预订' : '已下架'}</em>` : '<em class="tt-plan-state">个人提醒</em>'}` : ''}</span></div></div>`).join('') : `<div class="tt-empty">${icon('leaf')}<strong>这一天日程很轻盈</strong><span>没有课程与约定，适合安排一场顺路面交，或在集市把心动好物加入兴趣日程。</span></div>`}
    </div>
    <div class="tt-legend"><span><i class="lg-course"></i>课程</span><span><i class="lg-activity"></i>个人安排</span><span><i class="lg-meet"></i>面交约定</span><span><i class="lg-interest"></i>感兴趣</span></div>
    <p class="tt-note">${icon('sparkles')} Agent 只会使用你的忙碌时段与地点来寻找共同空档，不会把完整课表展示给对方。兴趣日程是个人心愿提醒，不占用可面交空档。${events.length ? '' : '日程是空的？点击「编辑日程」添加你的上课或自习时间，推荐会更懂你。'}</p>
  </aside>`;
}

function renderScheduleView() {
  const enriched = state.data.appointments.map(enrichAppointment).filter(Boolean);
  const active = enriched.filter((a) => ['PENDING', 'CONFIRMED'].includes(a.status));
  const history = enriched.filter((a) => !['PENDING', 'CONFIRMED'].includes(a.status));
  // 自动定位到最近一场进行中的面交，否则默认周一
  if (state.scheduleDay === null) {
    const focus = active.find((a) => a.status === 'PENDING' && !a.confirmedBy.includes(state.user.id)) || active[0];
    const idx = focus ? state.data.weekDays.indexOf(focus.candidate.date) : 0;
    state.scheduleDay = idx >= 0 ? idx : 0;
  }
  // 排序：待我确认 > 等待对方 > 已锁定 > 其他
  const rank = (a) => {
    if (a.status === 'CONFIRMED') return 3;
    if (a.confirmedBy.includes(state.user.id)) return 2;
    return 1;
  };
  active.sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt));
  const needMe = active.filter((a) => a.status === 'PENDING' && !a.confirmedBy.includes(state.user.id)).length;
  const locked = active.filter((a) => a.status === 'CONFIRMED').length;
  const completedCount = enriched.filter((a) => a.status === 'COMPLETED').length;
  return `
  ${renderOfflineBanner()}
  <div class="page-head">
    <div><span class="section-eyebrow">MY MEETUP SCHEDULE</span><h1>面交日程</h1><p>把约定放进你的校园节奏。每一个时间都来自双方空档、步行距离与用餐偏好的共同计算。</p></div>
    <div class="page-head-actions"><button type="button" class="btn btn-soft btn-border" data-nav="matches">${icon('shuffle')} 回到撮合中心</button></div>
  </div>
  <div class="schedule-layout">
    <div class="schedule-main">
      <div class="schedule-summary">
        <div class="sum-card ${needMe ? 'is-alert' : ''}"><span class="sum-ico">${icon('bell')}</span><div><strong>${needMe}</strong><span>待我确认</span></div></div>
        <div class="sum-card"><span class="sum-ico sum-amber">${icon('calendar')}</span><div><strong>${locked}</strong><span>已锁定面交</span></div></div>
        <div class="sum-card"><span class="sum-ico sum-muted">${icon('checkCircle')}</span><div><strong>${completedCount}</strong><span>已完成履约</span></div></div>
      </div>
      ${
        active.length
          ? active.map((a) => (a.status === 'CONFIRMED' ? renderConfirmedTicket(a) : renderPendingAppointment(a))).join('')
          : `<div class="empty-state empty-schedule"><div class="empty-schedule-art">${icon('calendar')}<span>${icon('sparkles')}</span></div><h3>还没有进行中的面交约定</h3><p>先在撮合中心找到合适的好物，让 AI 面交管家为你们推荐一个刚好顺路的时间。</p><div class="empty-actions"><button type="button" class="btn btn-dark" data-nav="matches">${icon('shuffle')} 去撮合中心</button><button type="button" class="btn btn-soft btn-border" data-nav="market">${icon('store')} 逛逛集市</button></div></div>`
      }
      ${history.length ? `<section class="appt-history-section"><div class="section-head section-head-sm"><div><span class="section-eyebrow">RECORDS</span><h2>历史约定</h2></div></div>${history.map(renderHistoryAppointment).join('')}</section>` : ''}
    </div>
    ${renderTimetable()}
  </div>`;
}

function bindSchedule() {
  $$('[data-day]').forEach((btn) => btn.addEventListener('click', () => {
    state.scheduleDay = Number(btn.dataset.day);
    render();
  }));
  $$('[data-confirm-appt]').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${icon('clock')} 正在确认…`;
    try {
      const res = await api(`/api/appointments/${btn.dataset.confirmAppt}/confirm`, { method: 'POST' });
      await refreshState();
      render();
      showToast(res.locked ? '已确认并锁定面交时间，面交凭证已生成' : '已确认这个时间，正在等待对方确认');
    } catch (error) {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  }));
  $$('[data-decline-appt]').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      await api(`/api/appointments/${btn.dataset.declineAppt}/decline`, { method: 'POST' });
      await refreshState();
      render();
      showToast('已婉拒本次邀请，这条撮合已回到待协调状态，可以重新让 Agent 推荐', 'info');
    } catch {
      btn.disabled = false;
    }
  }));
  $$('[data-complete-appt]').forEach((btn) => btn.addEventListener('click', () => {
    state.modal = { type: 'complete', appointmentId: btn.dataset.completeAppt, submitting: false, error: '' };
    updateModal();
  }));
}

/* ==========================================================================
   弹窗：发布 / Agent 协调 / 物品详情 / 完成确认 / 重置
   ========================================================================== */

function renderModal() {
  const modal = state.modal;
  if (!modal) return '';
  let inner = '';
  let cls = 'modal';
  if (modal.type === 'publish') {
    inner = renderPublishModal();
    cls += ' modal-publish';
  } else if (modal.type === 'agent') {
    inner = renderAgentModal();
    cls += ' modal-agent';
  } else if (modal.type === 'supply-detail') {
    inner = renderSupplyDetailModal();
    cls += ' modal-detail';
  } else if (modal.type === 'schedule') {
    inner = renderScheduleEditorModal();
    cls += ' modal-schedule';
  } else if (modal.type === 'chat') {
    inner = renderChatModal();
    cls += ' modal-chat';
  } else if (modal.type === 'lightbox') {
    inner = renderLightboxModal();
    cls += ' modal-lightbox';
  } else if (modal.type === 'interest') {
    inner = renderInterestModal();
    cls += ' modal-interest';
  } else if (modal.type === 'complete' || modal.type === 'reset') {
    inner = renderConfirmModal();
    cls += ' modal-confirm';
  }
  return `<div class="modal-overlay" data-modal-overlay><div class="${cls}" role="dialog" aria-modal="true" aria-label="科小包弹窗">${inner}</div></div>`;
}

function updateModal() {
  const root = $('#modalRoot');
  if (root) root.innerHTML = renderModal();
  bindModal();
}

function closeModal() {
  if (!state.modal) return;
  if (state.modal.submitting || state.modal.sending) return;
  stopChatPolling();
  state.modal = null;
  render();
}

function openPublish(mode = 'supply', { prefill = null } = {}) {
  if (!state.user) {
    state.pendingAction = `publish-${mode}`;
    return;
  }
  state.modal = { type: 'publish', mode: mode === 'demand' ? 'demand' : 'supply', submitting: false, error: '' };
  if (!state.publishDraft) state.publishDraft = emptyPublishDraft();
  if (mode === 'demand' && prefill) state.publishDraft.demandRaw = prefill;
  if (mode === 'supply' && prefill) {
    Object.assign(state.publishDraft.supply, prefill, { zones: [...MEET_ZONES] });
  }
  updateModal();
  setTimeout(() => {
    const target = modalFocusTarget();
    if (target) target.focus();
  }, 40);
}

function emptyPublishDraft() {
  return {
    demandRaw: '',
    demandImages: [],
    supply: { title: '', category: 'textbook', price: '', conditionLabel: '九成新 · 功能完好', description: '', zones: [...MEET_ZONES], images: [] },
  };
}

function modalFocusTarget() {
  if (state.modal?.type === 'publish') return $(state.modal.mode === 'demand' ? '#demandRaw' : '#supplyTitle');
  return null;
}

function renderPhotoPicker(images, scope) {
  const m = state.modal;
  const list = Array.isArray(images) ? images : [];
  const busy = Boolean(m?.processingPhotos);
  const locked = Boolean(m?.submitting);
  const label = scope === 'demand' ? '参考照片' : '实拍照片';
  const tip = scope === 'demand' ? '上传你想要的版本、封面或细节参考图，匹配到的同学一眼就懂。' : '把你手上的实物拍下来，真实清晰的实拍图更容易被信任。';
  return `
  <div class="field field-span2 photo-field">
    <div class="photo-head"><span class="field-label">${label} <small>选填 · 最多 3 张</small></span><span class="photo-counter"><i>${list.length}</i>/3</span></div>
    <div class="photo-previews">
      ${list.map((url, i) => `<div class="photo-thumb"><img src="${esc(url)}" alt="${esc(label)}预览 ${i + 1}" draggable="false" /><button type="button" class="photo-remove" data-remove-photo="${i}" aria-label="移除${esc(label)} ${i + 1}" ${busy || locked ? 'disabled' : ''}>${icon('x')}</button>${i === 0 ? '<span class="photo-cover-tag">封面</span>' : ''}</div>`).join('')}
      ${
        list.length < 3
          ? `<label class="photo-add ${busy || locked ? 'is-busy' : ''}" for="photoInput"><input type="file" id="photoInput" accept="image/*" multiple hidden ${busy || locked ? 'disabled' : ''} /><span class="photo-add-icon">${busy ? icon('clock') : icon('camera')}</span><strong>${busy ? '正在处理照片…' : list.length ? '继续添加' : '上传照片'}</strong><small>${list.length ? `还能添加 ${3 - list.length} 张` : '拍照或从相册选择'}</small></label>`
          : ''
      }
    </div>
    <p class="photo-hint">${icon('shield')}<span>${tip} 照片会在本机压缩并去除 EXIF 定位信息后上传；仅支持 JPG / PNG / WebP，单张不超过 2.5MB。</span></p>
  </div>`;
}

function loadPhotoViaImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, cleanup: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取这张图片，请换成 JPG、PNG 或 WebP 格式'));
    };
    img.src = url;
  });
}

/** 在浏览器本地把照片压缩为 JPEG（同时去除 EXIF/GPS），避免原图流量与隐私风险。 */
async function compressPhotoFile(file) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    if (!file || !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name || '')) throw new Error('只能上传图片文件');
  }
  if (file.size > 25 * 1024 * 1024) throw new Error('原图超过 25MB，请先压缩或换一张照片');
  let decoded;
  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      decoded = { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close?.() };
    } else {
      decoded = await loadPhotoViaImage(file);
    }
  } catch {
    decoded = await loadPhotoViaImage(file);
  }
  try {
    if (!decoded.width || !decoded.height) throw new Error('图片尺寸无效');
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器无法处理图片压缩');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, width, height);
    let quality = 0.84;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 3.3 * 1024 * 1024 && quality > 0.42) {
      quality -= 0.09;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > 3.3 * 1024 * 1024) throw new Error('这张照片压缩后仍然过大，请换一张较小的照片');
    return dataUrl;
  } finally {
    try {
      decoded.cleanup?.();
    } catch {
      /* ignore */
    }
  }
}

function draftImages(scope) {
  if (!state.publishDraft) return null;
  if (scope === 'demand') {
    if (!Array.isArray(state.publishDraft.demandImages)) state.publishDraft.demandImages = [];
    return state.publishDraft.demandImages;
  }
  if (!Array.isArray(state.publishDraft.supply.images)) state.publishDraft.supply.images = [];
  return state.publishDraft.supply.images;
}

async function addPhotosFromFiles(fileList, scope) {
  const files = [...(fileList || [])];
  const modal = state.modal;
  if (!modal || modal.type !== 'publish' || modal.processingPhotos || modal.submitting || !files.length) return;
  const target = draftImages(scope);
  const remaining = 3 - target.length;
  if (files.length > remaining) {
    modal.error = `最多上传 3 张照片，当前还可以添加 ${remaining} 张`;
    updateModal();
    return;
  }
  modal.processingPhotos = true;
  modal.error = '';
  updateModal();
  const accepted = [];
  let firstError = '';
  for (const file of files) {
    try {
      accepted.push(await compressPhotoFile(file));
    } catch (error) {
      if (!firstError) firstError = error.message || '有照片处理失败，请重试';
    }
  }
  const current = state.modal;
  if (!current || current.type !== 'publish') return;
  const currentTarget = draftImages(scope);
  for (const dataUrl of accepted) {
    if (currentTarget.length < 3) currentTarget.push(dataUrl);
  }
  current.processingPhotos = false;
  current.error = accepted.length || firstError ? firstError || '' : '没有选择有效的照片';
  updateModal();
}

function renderPublishModal() {
  const m = state.modal;
  const isDemand = m.mode === 'demand';
  const d = state.publishDraft;
  return `
  <div class="modal-head">
    <div class="modal-head-title"><span class="modal-ico ${isDemand ? 'ico-amber' : 'ico-green'}">${icon(isDemand ? 'sparkles' : 'bag')}</span><div><h2>${isDemand ? '告诉 Agent 你想要什么' : '让闲置，遇见刚好需要它的人'}</h2><p>${isDemand ? '像发消息一样描述，预算、区域和截止时间会自动识别。' : '发布后会同时检索正在求购的同学，合适的求购会主动找上门。'}</p></div></div>
    <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  </div>
  <div class="publish-tabs" role="tablist">
    <button type="button" role="tab" aria-selected="${isDemand}" class="${isDemand ? 'is-active' : ''}" data-publish-mode="demand">${icon('sparkles')} 求好物<small>让供给主动找你</small></button>
    <button type="button" role="tab" aria-selected="${!isDemand}" class="${!isDemand ? 'is-active' : ''}" data-publish-mode="supply">${icon('bag')} 出闲置<small>让求购主动找你</small></button>
  </div>
  ${
    isDemand
      ? `<form id="publishForm" class="publish-form" novalidate>
          <label class="field" for="demandRaw"><span class="field-label">用一句话描述你的求购 <small>自然语言即可</small></span></label>
          <div class="demand-textarea-wrap"><textarea id="demandRaw" name="rawText" rows="4" maxlength="300" placeholder="例如：求高数上册，最好有笔记，预算 20 以内，周一能拿。">${esc(d.demandRaw)}</textarea><span class="char-count"><i id="demandCount">${d.demandRaw.length}</i>/300</span></div>
          <div class="sample-row"><span>${icon('light')} 试试示例：</span><button type="button" class="sample-chip" data-demand-sample="gaoshu">求高数上册，预算 20，周一能拿</button><button type="button" class="sample-chip" data-demand-sample="xiandai">收线性代数，预算 18，周三前</button></div>
          ${renderPhotoPicker(d.demandImages, 'demand')}
          <div class="agent-parse-hint"><div class="aph-title"><span class="ai-orb ai-orb-sm">${icon('sparkles')}</span><strong>Agent 将自动理解</strong></div><div class="aph-items"><span>${icon('tag')} 物品分类与关键词</span><span>${icon('wallet')} 预算上限</span><span>${icon('pin')} 期望面交区域</span><span>${icon('clock')} 截止时间</span></div></div>
          <div class="modal-error" id="publishError" role="alert">${m.error ? `${icon('alert')}<span>${esc(m.error)}</span>` : ''}</div>
          <div class="modal-foot"><span class="foot-hint">${icon('shield')} 发布后将触发双向撮合，匹配结果会自动送达</span><button type="submit" class="btn btn-amber btn-lg" ${m.submitting ? 'disabled' : ''}>${m.submitting ? `${icon('clock')} 正在发布…` : `${icon('send')} 发布并开始匹配`}</button></div>
        </form>`
      : `<form id="publishForm" class="publish-form" novalidate>
          <div class="form-grid">
            <label class="field field-span2"><span class="field-label">好物标题 <small>让别人一眼找到它</small></span><div class="input-shell plain"><input id="supplyTitle" name="title" type="text" maxlength="40" placeholder="例如：护眼宿舍台灯 三档调光" value="${esc(d.supply.title)}" autocomplete="off" /></div></label>
            <div class="field field-span2"><span class="field-label">物品分类 <small>用于精准撮合</small></span><div class="category-pills">${Object.entries(CATEGORY_META).map(([id, meta]) => `<button type="button" class="cat-pill ${d.supply.category === id ? 'is-active' : ''}" data-supply-category="${id}"><span>${meta.emoji}</span>${meta.label}</button>`).join('')}</div></div>
            <label class="field"><span class="field-label">出手价 <small>元</small></span><div class="input-shell plain price-input"><i>¥</i><input id="supplyPrice" name="price" type="number" min="0.01" max="99999" step="0.01" inputmode="decimal" placeholder="0.00" value="${esc(d.supply.price)}" /></div></label>
            <label class="field"><span class="field-label">成色与亮点</span><div class="input-shell plain"><input name="conditionLabel" type="text" maxlength="24" placeholder="如：九成新 · 功能完好" value="${esc(d.supply.conditionLabel)}" /></div></label>
            <label class="field field-span2"><span class="field-label">补充描述 <small>型号、配件、使用情况…</small></span><textarea name="description" rows="3" maxlength="300" placeholder="例如：宿舍用护眼台灯，三档调光，充插两用，期末复习好搭子。">${esc(d.supply.description)}</textarea></label>
            ${renderPhotoPicker(d.supply.images, 'supply')}
            <div class="field field-span2"><span class="field-label">方便面交的区域 <small>可多选，Agent 只会在这些地点里安排</small></span><div class="zone-pills">${MEET_ZONES.map((z) => `<button type="button" class="zone-pill ${d.supply.zones.includes(z) ? 'is-active' : ''}" data-supply-zone="${z}">${icon('pin')}${z}</button>`).join('')}</div></div>
          </div>
          <div class="sample-row sample-row-between"><span>${icon('light')} 没想好标题？</span><button type="button" class="sample-chip" data-supply-sample="lamp">填入示例：护眼台灯</button></div>
          <div class="modal-error" id="publishError" role="alert">${m.error ? `${icon('alert')}<span>${esc(m.error)}</span>` : ''}</div>
          <div class="modal-foot"><span class="foot-hint">${icon('shuffle')} 发布后将同时扫描正在求购的同学</span><button type="submit" class="btn btn-dark btn-lg" ${m.submitting ? 'disabled' : ''}>${m.submitting ? `${icon('clock')} 正在发布…` : `${icon('send')} 发布闲置并开始匹配`}</button></div>
        </form>`
  }`;
}

function bindPublishModal() {
  const m = state.modal;
  $$('[data-publish-mode]').forEach((btn) => btn.addEventListener('click', () => {
    if (m.submitting || m.mode === btn.dataset.publishMode) return;
    state.modal.mode = btn.dataset.publishMode;
    state.modal.error = '';
    updateModal();
    setTimeout(() => modalFocusTarget()?.focus(), 20);
  }));
  if (m.mode === 'demand') {
    const ta = $('#demandRaw');
    ta?.addEventListener('input', () => {
      state.publishDraft.demandRaw = ta.value;
      const c = $('#demandCount');
      if (c) c.textContent = ta.value.length;
    });
    $$('[data-demand-sample]').forEach((btn) => btn.addEventListener('click', () => {
      const text = SAMPLES[btn.dataset.demandSample];
      state.publishDraft.demandRaw = text;
      if (ta) {
        ta.value = text;
        ta.focus();
        $('#demandCount').textContent = text.length;
      }
    }));
  }
  if (m.mode === 'supply') {
    const form = $('#publishForm');
    const sync = () => {
      state.publishDraft.supply.title = $('#supplyTitle')?.value ?? '';
      state.publishDraft.supply.price = $('#supplyPrice')?.value ?? '';
      state.publishDraft.supply.conditionLabel = form.elements.conditionLabel?.value ?? '';
      state.publishDraft.supply.description = form.elements.description?.value ?? '';
    };
    form?.addEventListener('input', sync);
    $$('[data-supply-category]').forEach((btn) => btn.addEventListener('click', () => {
      sync();
      state.publishDraft.supply.category = btn.dataset.supplyCategory;
      updateModal();
    }));
    $$('[data-supply-zone]').forEach((btn) => btn.addEventListener('click', () => {
      sync();
      const zone = btn.dataset.supplyZone;
      const zones = state.publishDraft.supply.zones;
      state.publishDraft.supply.zones = zones.includes(zone) ? zones.filter((z) => z !== zone) : [...zones, zone];
      updateModal();
    }));
    $$('[data-supply-sample]').forEach((btn) => btn.addEventListener('click', () => {
      Object.assign(state.publishDraft.supply, SAMPLES.lamp);
      updateModal();
    }));
  }
  $('#photoInput')?.addEventListener('change', (event) => {
    const files = [...(event.target.files || [])];
    addPhotosFromFiles(files, m.mode);
  });
  $$('[data-remove-photo]').forEach((btn) => btn.addEventListener('click', () => {
    if (m.submitting || m.processingPhotos) return;
    const target = draftImages(m.mode);
    const index = Number(btn.dataset.removePhoto);
    if (Number.isInteger(index) && index >= 0 && index < target.length) target.splice(index, 1);
    m.error = '';
    updateModal();
  }));
  $('#publishForm')?.addEventListener('submit', submitPublish);
}

function setModalError(message) {
  if (state.modal) state.modal.error = message;
  const el = $('#publishError');
  if (el) el.innerHTML = message ? `${icon('alert')}<span>${esc(message)}</span>` : '';
}

async function submitPublish(event) {
  event.preventDefault();
  const m = state.modal;
  if (!m || m.submitting) return;
  if (m.processingPhotos) return setModalError('照片还在处理中，请稍等片刻再发布');
  const isDemand = m.mode === 'demand';
  let body;
  if (isDemand) {
    const rawText = ($('#demandRaw')?.value || '').trim();
    state.publishDraft.demandRaw = rawText;
    if (rawText.length < 4) return setModalError('再多说一点吧，至少用 4 个字符描述你要求购的东西');
    if (rawText.length > 300) return setModalError('描述有点长，请精简到 300 个字符以内');
    body = { rawText, images: draftImages('demand').slice() };
  } else {
    const form = $('#publishForm');
    const draft = {
      title: ($('#supplyTitle')?.value || '').trim(),
      price: ($('#supplyPrice')?.value || '').trim(),
      conditionLabel: (form.elements.conditionLabel?.value || '').trim(),
      description: (form.elements.description?.value || '').trim(),
      category: state.publishDraft.supply.category,
      zones: state.publishDraft.supply.zones,
      images: draftImages('supply').slice(),
    };
    Object.assign(state.publishDraft.supply, draft);
    if (draft.title.length < 2) return setModalError('给闲置起个标题吧，至少 2 个字符');
    const price = Number(draft.price);
    if (!Number.isFinite(price) || price <= 0) return setModalError('请填写一个大于 0 的有效价格');
    if (price > 99999) return setModalError('价格看起来太高了，请填写 99999 以内的金额');
    if (draft.description.length > 300) return setModalError('描述不能超过 300 个字符');
    if (!draft.zones.length) return setModalError('请至少保留一个方便面交的区域');
    body = { ...draft, price: Math.round(price * 100) / 100 };
  }
  m.submitting = true;
  m.error = '';
  updateModal();
  try {
    let created;
    if (isDemand) {
      const res = await api('/api/demands', { method: 'POST', body });
      created = { kind: 'demand', id: res.demand.id, preview: res.demand.rawText };
    } else {
      const res = await api('/api/supplies', { method: 'POST', body });
      created = { kind: 'supply', id: res.supply.id, preview: res.supply.title };
    }
    state.publishDraft = null;
    await startAnalyzing(created);
  } catch (error) {
    if (state.modal) {
      state.modal.submitting = false;
      setModalError(error.message);
      const btn = $('#publishForm button[type=submit]');
      if (btn) btn.disabled = false;
    }
  }
}

async function startAnalyzing(created) {
  const oldIds = new Set(state.data.matches.map((m) => m.id));
  state.modal = null;
  state.bellOpen = false;
  state.view = 'matches';
  state.analyzing = { kind: created.kind, preview: created.preview, title: created.preview };
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  let found = [];
  try {
    for (let i = 0; i < 14; i += 1) {
      await sleep(240);
      await refreshState();
      found = state.data.matches.filter((m) => !oldIds.has(m.id));
      if (found.length) break;
    }
  } catch {
    // 网络错误由 api 统一提示；保持 analyzing 可见，用户可刷新重试
  }
  state.analyzing = null;
  render();
  if (found.length) showToast(`撮合完成：为你找到 ${found.length} 条新匹配`);
  else if (state.data) showToast('这次发布暂未找到完全匹配，试试调整预算、关键词或面交区域', 'info');
}

/* ----------------------------- Agent 协调弹窗 ----------------------------- */

function openAgent(matchId) {
  state.modal = { type: 'agent', matchId, phase: 'loading', candidates: [], selected: 0, message: '', error: '', submitting: false };
  updateModal();
  (async () => {
    try {
      const [res] = await Promise.all([api(`/api/matches/${matchId}/plan`, { method: 'POST' }), sleep(1350)]);
      if (!state.modal || state.modal.type !== 'agent' || state.modal.matchId !== matchId) return;
      state.modal.phase = 'ready';
      state.modal.candidates = res.candidates || [];
      state.modal.message = res.message || '';
      updateModal();
    } catch (error) {
      if (!state.modal || state.modal.type !== 'agent') return;
      if (error.status !== 401) {
        state.modal.phase = 'error';
        state.modal.error = error.message;
        updateModal();
      }
    }
  })();
}

function renderAgentModal() {
  const m = state.modal;
  const match = state.data.matches.find((x) => x.id === m.matchId);
  const supply = match ? state.data.supplies.find((s) => s.id === match.supplyId) : null;
  const demand = match ? state.data.demands.find((d) => d.id === match.demandId) : null;
  const users = userMap();
  const me = state.user;
  const other = match ? users[match.buyerId === me.id ? match.sellerId : match.buyerId] : null;
  if (m.phase === 'loading') {
    return `
    <div class="agent-loading">
      <button type="button" class="modal-close agent-close" data-close-modal aria-label="关闭">${icon('x')}</button>
      <div class="agent-thinking"><div class="think-orbit"><span></span><span></span><span></span><div class="think-core">${icon('sparkles')}</div></div></div>
      <span class="section-eyebrow">AI MEET AGENT · THINKING</span>
      <h2>正在为你们寻找，刚好顺路的那 15 分钟…</h2>
      <p>「${esc(supply?.title || '这件好物')}」· ${esc(me.name)} × ${esc(other?.name || '对方')}</p>
      <div class="thinking-steps">
        <span class="is-on">${icon('calendar')} 读取双方授权的空闲时段</span>
        <span class="is-on delay1">${icon('pin')} 计算教学楼到面交点的步行时间</span>
        <span class="is-on delay2">${icon('clock')} 避开 12:00–12:40 用餐高峰</span>
        <span class="is-on delay3">${icon('sparkles')} 生成并排序个性化方案</span>
      </div>
      <div class="thinking-privacy">${icon('lock')} 只使用空闲时段、地点与偏好；不会向对方展示你的完整课表。</div>
    </div>`;
  }
  if (m.phase === 'error') {
    return `
    <div class="modal-head"><div class="modal-head-title"><span class="modal-ico ico-amber">${icon('sparkles')}</span><div><h2>AI 面交管家</h2><p>暂时没能完成这次协调</p></div></div><button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button></div>
    <div class="agent-empty">${icon('alert')}<h3>${esc(m.error || '服务暂时不可用')}</h3><p>请关闭弹窗后重试，或刷新页面查看最新撮合状态。</p><button type="button" class="btn btn-dark" data-close-modal>知道了</button></div>`;
  }
  const candidates = m.candidates;
  return `
  <div class="modal-head agent-head">
    <div class="modal-head-title"><span class="ai-orb ai-orb-lg">${icon('sparkles')}</span><div><h2>AI 面交管家 <em>为你们找到 ${candidates.length} 个方案</em></h2><p>「${esc(supply?.title || '校园好物')}」· ${esc(me.name)} × ${esc(other?.name || '对方')} · 面交约 ${esc(String(candidates[0]?.durationMin || supply?.meetDurationMin || 15))} 分钟</p></div></div>
    <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  </div>
  <div class="agent-insight-bar">
    <span>${icon('checkCircle')} 已读取双方授权空闲时段</span><span>${icon('checkCircle')} 已计入教学楼步行耗时</span><span>${icon('checkCircle')} 已考虑用餐偏好</span>
  </div>
  ${
    !candidates.length
      ? `<div class="agent-empty">${icon('calendar')}<h3>暂时没有双方都合适的空档</h3><p>${esc(m.message || '可以放宽面交区域或截止时间后再试。')}</p><button type="button" class="btn btn-dark" data-close-modal>换个时间再试</button></div>`
      : `<div class="candidate-list" role="radiogroup" aria-label="面交候选方案">
          ${candidates.map((c, i) => {
            const selected = i === m.selected;
            return `<button type="button" role="radio" aria-checked="${selected}" class="candidate ${selected ? 'is-selected' : ''}" data-select-candidate="${i}">
              <span class="cand-radio">${selected ? icon('check') : ''}</span>
              <div class="cand-when"><span class="cand-date">${esc(formatYmdLabel(c.date))}</span><strong>${esc(c.start)}<i>–</i>${esc(c.end)}</strong><small>${esc(String(c.durationMin || 15))} 分钟 · 提醒 ${esc(c.remindTime || '')}</small></div>
              <div class="cand-mid">
                <div class="cand-loc">${icon('pin')}<div><strong>${esc(c.locationName)}</strong><small>${esc(c.zone)} · 校内步行可达</small></div></div>
                <div class="cand-walks">${[match.sellerId, match.buyerId].map((uid) => `<span>${avatar(users[uid], 'xs')}${esc(users[uid]?.name?.slice(0, 1))}${esc(String(c.walkMinutes?.[uid] ?? '—'))} 分钟</span>`).join('')}</div>
                <div class="cand-reasons">${(c.reasons || []).map((r) => `<span>${icon('check')}${esc(r)}</span>`).join('')}</div>
              </div>
              <div class="cand-score"><span class="cand-ring" style="--score:${c.score}"><b>${c.score}</b></span><small>推荐指数</small>${i === 0 ? '<em>最优推荐</em>' : ''}</div>
            </button>`;
          }).join('')}
        </div>
        ${m.error ? `<div class="modal-error agent-error" role="alert">${icon('alert')}<span>${esc(m.error)}</span></div>` : ''}
        <div class="agent-foot">
          <div class="agent-privacy">${icon('lock')}<span>对方只会看到<b>共同空档与候选面交点</b>，不会公开完整课表。确认邀请后才会锁定物品。</span></div>
          <button type="button" class="btn btn-dark btn-lg" data-invite ${m.submitting ? 'disabled' : ''}>${m.submitting ? `${icon('clock')} 正在发送邀请…` : `${icon('send')} 用这个时间发起面交邀请`}</button>
        </div>`
  }`;
}

function bindAgentModal() {
  const m = state.modal;
  if (!m || m.type !== 'agent') return;
  $$('[data-select-candidate]').forEach((btn) => btn.addEventListener('click', () => {
    if (m.submitting) return;
    m.selected = Number(btn.dataset.selectCandidate);
    updateModal();
  }));
  $('[data-invite]')?.addEventListener('click', async (event) => {
    if (m.submitting) return;
    const c = m.candidates[m.selected];
    if (!c) return;
    m.submitting = true;
    m.error = '';
    updateModal();
    try {
      await api('/api/appointments', { method: 'POST', body: { matchId: m.matchId, candidateKey: c.key } });
      const match = state.data.matches.find((x) => x.id === m.matchId);
      const otherId = match.buyerId === state.user.id ? match.sellerId : match.buyerId;
      const other = userMap()[otherId];
      state.modal = null;
      await refreshState();
      state.view = 'schedule';
      state.scheduleDay = null;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`面交邀请已送达 ${other?.name || '对方'}，等待 TA 确认后即可锁定`);
    } catch (error) {
      if (state.modal) {
        state.modal.submitting = false;
        state.modal.error = error.message;
        updateModal();
      }
    }
  });
}

/* ----------------------------- 其他弹窗 ----------------------------- */

function openSupplyDetail(id) {
  const supply = state.data.supplies.find((s) => s.id === id);
  if (!supply) return;
  state.modal = { type: 'supply-detail', supplyId: id, photoIndex: 0, submitting: false };
  updateModal();
}

function renderSupplyDetailModal() {
  const supply = state.data.supplies.find((s) => s.id === state.modal.supplyId);
  if (!supply) return '';
  const seller = userMap()[supply.ownerId];
  const mine = supply.ownerId === state.user.id;
  const photos = Array.isArray(supply.images) ? supply.images : [];
  const photoIndex = photos.length ? Math.min(Math.max(0, Number(state.modal.photoIndex) || 0), photos.length - 1) : 0;
  return `
  <div class="detail-cover ${photos.length ? 'has-photo detail-photo-cover' : `tone-${esc(supply.coverTone)}`}">
    ${photos.length ? `<img class="detail-main-photo" src="${esc(photos[photoIndex])}" alt="${esc(supply.title)} 实拍图 ${photoIndex + 1}" draggable="false" />` : `<span class="cover-orb orb-one"></span><span class="cover-orb orb-two"></span><span class="detail-emoji">${esc(supply.coverEmoji)}</span>`}
    <button type="button" class="modal-close detail-close" data-close-modal aria-label="关闭">${icon('x')}</button>
    <span class="detail-category">${esc(categoryLabel(supply.category))}</span>
    ${photos.length ? `<span class="detail-photo-counter">${icon('camera')} ${photoIndex + 1} / ${photos.length}</span>` : ''}
  </div>
  <div class="detail-body">
    <div class="detail-status-row">${renderSupplyStatus(supply)}${mine ? '<span class="detail-mine">这是你发布的闲置</span>' : ''}</div>
    <h2>${esc(supply.title)}</h2>
    <div class="detail-price"><strong><i>¥</i>${esc(formatPrice(supply.price))}</strong>${supply.originalPrice ? `<del>原价 ¥${esc(formatPrice(supply.originalPrice))}</del>` : ''}<span>${esc(supply.conditionLabel)}</span></div>
    ${photos.length > 1 ? `<div class="detail-thumbs" aria-label="切换实拍图">${photos.map((url, i) => `<button type="button" class="detail-thumb ${i === photoIndex ? 'is-active' : ''}" data-detail-photo="${i}" aria-label="查看第 ${i + 1} 张实拍图"><img src="${esc(url)}" alt="" draggable="false" /></button>`).join('')}</div>` : ''}
    <p class="detail-desc">${esc(supply.description)}</p>
    <div class="detail-info-grid">
      <div><span>${icon('pin')}</span><div><small>方便面交区域</small><strong>${esc((supply.zones || []).join(' / ') || '面议')}</strong></div></div>
      <div><span>${icon('clock')}</span><div><small>预计面交时长</small><strong>约 ${esc(String(supply.meetDurationMin || 15))} 分钟</strong></div></div>
    </div>
    <div class="detail-tags">${(supply.tags || []).map((t) => `<span># ${esc(t)}</span>`).join('')}</div>
    <div class="detail-seller">${avatar(seller, 'md')}<div><strong>${esc(seller?.name || '同学')} ${seller?.verified ? `<i class="mini-verified">${icon('shield')}</i>` : ''}</strong><span>${esc(seller?.college || '在校生')} · ${esc(seller?.grade || '')} · ${esc(seller?.maskId ? `编号 ${seller.maskId}` : '已脱敏')}</span></div>${seller?.verified ? verifiedTag(seller) : ''}</div>
    <div class="detail-foot">
      <span class="foot-hint">${icon('shield')} 平台内完成撮合与确认，无需互加微信；面交请在校内公共区域。</span>
      ${
        mine && ['ACTIVE', 'RESERVED', 'SOLD'].includes(supply.status)
          ? `<button type="button" class="btn btn-danger-soft" data-delist-supply="${esc(supply.id)}" ${supply.status !== 'ACTIVE' ? 'disabled' : ''}>${supply.status === 'ACTIVE' ? '下架这件闲置' : supply.status === 'RESERVED' ? '已预订，暂不可下架' : '已售出'}</button>`
          : !mine && supply.status === 'ACTIVE'
            ? `<div class="detail-foot-actions"><button type="button" class="btn btn-soft" data-close-modal>关闭</button><button type="button" class="btn ${isInterested(supply.id) ? 'btn-dark' : 'btn-amber'}" data-interest-supply="${esc(supply.id)}">${icon(isInterested(supply.id) ? 'heart' : 'calendar')} ${isInterested(supply.id) ? '编辑兴趣日程' : '感兴趣 · 加入日程'}</button></div>`
            : `<button type="button" class="btn btn-dark" data-close-modal>知道了</button>`
      }
    </div>
  </div>`;
}

function renderLightboxModal() {
  return `
  <button type="button" class="modal-close lightbox-close" data-close-modal aria-label="关闭图片预览">${icon('x')}</button>
  <img class="lightbox-img" src="${esc(state.modal.src)}" alt="${esc(state.modal.alt || '照片预览')}" draggable="false" />
  <div class="lightbox-caption">${icon('camera')} ${esc(state.modal.alt || '照片预览')}</div>`;
}

/* ----------------------------- 感兴趣日程与推荐反馈 ----------------------------- */

function suggestInterestSlot(excludeSupplyId = null) {
  const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  const occupied = [
    ...(state.data.currentUser.schedule || []).map((e) => ({ day: e.day, start: e.start, end: e.end })),
    ...(state.data.interests || []).filter((i) => i.supplyId !== excludeSupplyId).map((i) => ({ day: i.day, start: i.start, end: i.end })),
  ];
  const slots = [['19:00', '19:30'], ['20:00', '20:30'], ['12:30', '13:00'], ['16:30', '17:00']];
  for (const [start, end] of slots) {
    for (let day = 0; day < 5; day += 1) {
      const clash = occupied.some((e) => e.day === day && toMin(start) < toMin(e.end) && toMin(end) > toMin(e.start));
      if (!clash) return { day, start, end };
    }
  }
  return { day: 0, start: '19:00', end: '19:30' };
}

function openInterestModal(supplyId) {
  const supply = state.data.supplies.find((s) => s.id === supplyId);
  if (!supply) return;
  const existing = (state.data.interests || []).find((i) => i.supplyId === supplyId);
  if (!existing && supply.status !== 'ACTIVE') {
    showToast('这件好物已不在售，不能再加入兴趣日程', 'info');
    return;
  }
  if (supply.ownerId === state.user.id) return;
  const base = existing ? { day: existing.day, start: existing.start, end: existing.end, note: existing.note || '' } : { ...suggestInterestSlot(supplyId), note: '' };
  stopChatPolling();
  state.modal = { type: 'interest', supplyId, interestId: existing?.id || null, form: base, error: '', submitting: false };
  updateModal();
  setTimeout(() => $('#interestNote')?.focus(), 80);
}

function renderInterestModal() {
  const m = state.modal;
  const supply = state.data.supplies.find((s) => s.id === m.supplyId);
  if (!supply) return '';
  const seller = userMap()[supply.ownerId];
  const editing = Boolean(m.interestId);
  const dayNames = ['一', '二', '三', '四', '五'];
  const toMin = (hm) => Number(String(hm).slice(0, 2)) * 60 + Number(String(hm).slice(3));
  const duration = Math.max(0, toMin(m.form.end) - toMin(m.form.start));
  return `
  <div class="modal-head">
    <div class="modal-head-title"><span class="modal-ico ico-rose">${icon('heart')}</span><div><h2>${editing ? '调整你的兴趣日程' : '把心动好物排进日程'}</h2><p>${editing ? '改个时间或备注，首页推荐会继续参考你的兴趣画像。' : '给感兴趣的闲置留一段专属时间，也让首页推荐更懂你。'}</p></div></div>
    <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  </div>
  <div class="interest-item">
    <span class="interest-item-thumb ${thumbClass(supply)}">${thumbInner(supply)}</span>
    <div class="interest-item-copy"><small>${esc(categoryLabel(supply.category))} · ${esc(supply.conditionLabel)}</small><strong>${esc(supply.title)}</strong><span><i>¥</i>${esc(formatPrice(supply.price))}</span></div>
    <div class="interest-seller">${avatar(seller, 'sm')}<span>${esc(seller?.name || '同学')}</span>${seller?.verified ? verifiedTag(seller, '已核验') : ''}</div>
  </div>
  <div class="interest-form">
    <div class="interest-field">
      <span class="field-label">安排在星期几 <small>只安排本周的一个心愿时段</small></span>
      <div class="interest-days" role="group" aria-label="兴趣日程星期">
        ${dayNames.map((name, i) => `<button type="button" class="interest-day ${m.form.day === i ? 'is-active' : ''}" data-interest-day="${i}" aria-pressed="${m.form.day === i}"><span>周${name}</span>${i === m.form.day ? `<i></i>` : ''}</button>`).join('')}
      </div>
    </div>
    <div class="interest-time-row">
      <label class="interest-time-box"><span>开始时间</span><input id="interestStart" type="time" value="${esc(m.form.start)}" step="300" /></label>
      <span class="interest-time-sep">${icon('arrowRight')}</span>
      <label class="interest-time-box"><span>结束时间</span><input id="interestEnd" type="time" value="${esc(m.form.end)}" step="300" /></label>
      <div class="interest-duration"><strong>${duration > 0 ? duration : '—'}<small>分钟</small></strong><span>给自己的专属时间</span></div>
    </div>
    <label class="field"><span class="field-label">给自己的小备注 <small>选填 · 最多 60 个字符</small></span><div class="input-shell plain interest-note-shell">${icon('edit')}<input id="interestNote" type="text" maxlength="60" autocomplete="off" placeholder="例如：下课后去看看实物，问问有没有笔记" value="${esc(m.form.note)}" /></div></label>
    <div class="interest-tip">${icon('sparkles')}<span><b>这是你的个人心愿提醒：</b>加入日程不会锁定或下单该物品，也不会占用 AI 面交管家为你寻找的可面交空档；它会立刻出现在「我的校园节奏」，并作为兴趣信号让首页推荐更懂你。</span></div>
    <div class="modal-error" id="interestError" role="alert">${m.error ? `${icon('alert')}<span>${esc(m.error)}</span>` : ''}</div>
  </div>
  <div class="modal-foot interest-foot">
    <span class="foot-hint">${icon('shield')} 兴趣日程仅自己可见；如需当面交易，请回到撮合中心让 Agent 协调正式面交。</span>
    <div class="interest-foot-actions">
      ${editing ? `<button type="button" class="btn btn-danger-soft" id="removeInterestBtn" ${m.submitting ? 'disabled' : ''}>${icon('trash')} 移出日程</button>` : ''}
      <button type="button" class="btn btn-amber" id="saveInterestBtn" ${m.submitting ? 'disabled' : ''}>${m.submitting ? `${icon('clock')} 正在保存…` : `${icon('heart')} ${editing ? '更新兴趣日程' : '加入我的日程'}`}</button>
    </div>
  </div>`;
}

function setInterestError(message) {
  if (state.modal) state.modal.error = message || '';
  const el = $('#interestError');
  if (el) el.innerHTML = message ? `${icon('alert')}<span>${esc(message)}</span>` : '';
}

function bindInterestModal() {
  const m = state.modal;
  if (!m || m.type !== 'interest') return;
  const sync = () => {
    const start = $('#interestStart');
    if (start) m.form.start = start.value;
    const end = $('#interestEnd');
    if (end) m.form.end = end.value;
    const note = $('#interestNote');
    if (note) m.form.note = note.value;
  };
  $$('[data-interest-day]').forEach((btn) => btn.addEventListener('click', () => {
    if (m.submitting) return;
    sync();
    m.form.day = Number(btn.dataset.interestDay);
    m.error = '';
    updateModal();
  }));
  ['#interestStart', '#interestEnd', '#interestNote'].forEach((sel) => $(sel)?.addEventListener('input', sync));
  $('#saveInterestBtn')?.addEventListener('click', async () => {
    if (m.submitting) return;
    sync();
    m.submitting = true;
    m.error = '';
    updateModal();
    try {
      await api('/api/interests', { method: 'POST', body: { supplyId: m.supplyId, day: m.form.day, start: m.form.start, end: m.form.end, note: m.form.note.trim() } });
      await refreshState();
      if (state.modal?.type === 'interest') state.modal = null;
      render();
      showToast(m.interestId ? '兴趣日程已更新，推荐会按新的兴趣画像调整' : '已加入你的兴趣日程，首页推荐也会更懂你');
    } catch (error) {
      if (state.modal?.type === 'interest') {
        state.modal.submitting = false;
        state.modal.error = error.message;
        updateModal();
      }
    }
  });
  $('#removeInterestBtn')?.addEventListener('click', async () => {
    if (m.submitting || !m.interestId) return;
    m.submitting = true;
    m.error = '';
    updateModal();
    try {
      await api(`/api/interests/${m.interestId}`, { method: 'DELETE' });
      await refreshState();
      if (state.modal?.type === 'interest') state.modal = null;
      render();
      showToast('已移出兴趣日程，推荐会相应调整', 'info');
    } catch (error) {
      if (state.modal?.type === 'interest') {
        state.modal.submitting = false;
        state.modal.error = error.message;
        updateModal();
      }
    }
  });
}

/* ----------------------------- 个性化日程编辑器 ----------------------------- */

function openScheduleEditor() {
  if (!state.user) return;
  const schedule = state.data.currentUser.schedule || [];
  state.modal = {
    type: 'schedule',
    day: state.scheduleDay ?? 0,
    draft: JSON.parse(JSON.stringify(schedule)),
    form: { title: '', start: '09:00', end: '09:40', location: '一教', type: 'activity' },
    error: '',
    submitting: false,
  };
  updateModal();
  setTimeout(() => $('#schedTitle')?.focus(), 50);
}

function renderScheduleEditorModal() {
  const m = state.modal;
  const dayNames = ['一', '二', '三', '四', '五'];
  const day = m.day;
  const entries = m.draft
    .map((event, index) => ({ event, index }))
    .filter((x) => x.event.day === day)
    .sort((a, b) => a.event.start.localeCompare(b.event.start));
  const countFor = (d) => m.draft.filter((e) => e.day === d).length;
  const dateLabel = state.data.weekDays?.[day] ? formatYmdLabel(state.data.weekDays[day]) : `周${dayNames[day]}`;
  return `
  <div class="modal-head">
    <div class="modal-head-title"><span class="modal-ico ico-green">${icon('calendar')}</span><div><h2>编辑我的校园节奏</h2><p>填入上课、自习、社团等忙碌时段，Agent 会在其余空档里寻找双方都顺路的面交时间。</p></div></div>
    <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  </div>
  <div class="schedule-editor">
    <div class="se-days" role="tablist" aria-label="选择要编辑的星期">
      ${dayNames.map((name, i) => `<button type="button" role="tab" aria-selected="${day === i}" class="se-day ${day === i ? 'is-active' : ''}" data-sched-day="${i}"><span>周${name}</span><strong>${countFor(i)}<small>项</small></strong></button>`).join('')}
    </div>
    <div class="se-day-head"><strong>${esc(dateLabel)}</strong><span>${entries.length ? `已安排 ${entries.length} 项，其余时间视为空闲` : '这一天还没有安排，全天都是可用空档'}</span></div>
    <div class="se-list">
      ${
        entries.length
          ? entries.map(({ event, index }) => `<div class="se-row se-${event.type === 'activity' ? 'activity' : 'course'}">
              <span class="se-bar"></span>
              <div class="se-time"><strong>${esc(event.start)}</strong><span>${esc(event.end)}</span></div>
              <div class="se-info"><strong>${esc(event.title)}</strong><span>${icon('pin')}${esc(event.location)}<i>·</i>${event.type === 'activity' ? '个人安排' : '课程'}</span></div>
              <button type="button" class="se-del" data-remove-sched="${index}" aria-label="删除 ${esc(event.title)}" title="删除这项安排">${icon('trash')}</button>
            </div>`).join('')
          : `<div class="se-empty">${icon('leaf')}<div><strong>这天很轻盈</strong><span>可以添加一项忙碌安排，或直接保存。</span></div></div>`
      }
    </div>
    <div class="se-add">
      <div class="se-add-title">${icon('plus')} 添加一项忙碌安排</div>
      <form id="scheduleEventForm" class="se-form" novalidate>
        <label class="se-field se-field-title"><span>安排名称</span><input id="schedTitle" type="text" maxlength="24" placeholder="如：校媒外拍 / 图书馆自习" value="${esc(m.form.title)}" autocomplete="off" /></label>
        <label class="se-field"><span>开始时间</span><input id="schedStart" type="time" value="${esc(m.form.start)}" step="300" /></label>
        <label class="se-field"><span>结束时间</span><input id="schedEnd" type="time" value="${esc(m.form.end)}" step="300" /></label>
        <label class="se-field"><span>所在地点</span><select id="schedLocation">${SCHEDULE_LOCATIONS.map((loc) => `<option value="${esc(loc)}" ${m.form.location === loc ? 'selected' : ''}>${esc(loc)}</option>`).join('')}</select></label>
        <div class="se-field se-field-type"><span>安排类型</span><div class="se-type-toggle"><button type="button" class="${m.form.type === 'course' ? 'is-active' : ''}" data-sched-type="course">课程</button><button type="button" class="${m.form.type === 'activity' ? 'is-active' : ''}" data-sched-type="activity">个人安排</button></div></div>
        <button type="submit" class="btn btn-dark btn-sm se-add-btn" ${m.submitting ? 'disabled' : ''}>${icon('plus')} 添加</button>
      </form>
      <p class="se-add-hint">${icon('info')} 地点用于估算从上一项安排步行到面交点的耗时，可选择教学楼、图书馆、食堂、体育馆或宿舍区。</p>
    </div>
    <div class="modal-error" id="scheduleError" role="alert">${m.error ? `${icon('alert')}<span>${esc(m.error)}</span>` : ''}</div>
  </div>
  <div class="modal-foot se-foot">
    <span class="foot-hint">${icon('shield')} 保存后立即生效，仅本人与 Agent 计算使用，不会把完整日程展示给对方。本周共 ${m.draft.length} 项安排。</span>
    <div class="se-foot-actions"><button type="button" class="btn btn-soft" data-close-modal ${m.submitting ? 'disabled' : ''}>取消</button><button type="button" class="btn btn-dark" id="saveScheduleBtn" ${m.submitting ? 'disabled' : ''}>${m.submitting ? `${icon('clock')} 正在保存…` : `${icon('check')} 保存日程`}</button></div>
  </div>`;
}

function setScheduleError(message) {
  if (state.modal) state.modal.error = message || '';
  const el = $('#scheduleError');
  if (el) el.innerHTML = message ? `${icon('alert')}<span>${esc(message)}</span>` : '';
}

function bindScheduleModal() {
  const m = state.modal;
  if (!m || m.type !== 'schedule') return;
  const syncFields = () => {
    const title = $('#schedTitle');
    if (title) m.form.title = title.value;
    const start = $('#schedStart');
    if (start) m.form.start = start.value;
    const end = $('#schedEnd');
    if (end) m.form.end = end.value;
    const loc = $('#schedLocation');
    if (loc) m.form.location = loc.value;
  };
  $$('[data-sched-day]').forEach((btn) => btn.addEventListener('click', () => {
    syncFields();
    m.day = Number(btn.dataset.schedDay);
    m.error = '';
    updateModal();
  }));
  ['#schedTitle', '#schedStart', '#schedEnd', '#schedLocation'].forEach((sel) => $(sel)?.addEventListener(sel === '#schedLocation' ? 'change' : 'input', syncFields));
  $$('[data-sched-type]').forEach((btn) => btn.addEventListener('click', () => {
    syncFields();
    m.form.type = btn.dataset.schedType === 'course' ? 'course' : 'activity';
    m.error = '';
    updateModal();
  }));
  $$('[data-remove-sched]').forEach((btn) => btn.addEventListener('click', () => {
    syncFields();
    const index = Number(btn.dataset.removeSched);
    if (Number.isInteger(index) && index >= 0 && index < m.draft.length) m.draft.splice(index, 1);
    m.error = '';
    updateModal();
  }));
  $('#scheduleEventForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    syncFields();
    const title = String($('#schedTitle')?.value || '').trim();
    const start = String($('#schedStart')?.value || '');
    const end = String($('#schedEnd')?.value || '');
    const location = String($('#schedLocation')?.value || '');
    const type = m.form.type === 'course' ? 'course' : 'activity';
    m.form.title = title;
    if (title.length < 2 || title.length > 24) return setScheduleError('请填写 2–24 个字符的安排名称');
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return setScheduleError('请选择完整的开始时间与结束时间');
    if (start >= end) return setScheduleError('结束时间必须晚于开始时间');
    if (!SCHEDULE_LOCATIONS.includes(location)) return setScheduleError('请选择校内的有效地点');
    const clash = m.draft.find((e) => e.day === m.day && start < e.end && end > e.start);
    if (clash) return setScheduleError(`这个时间与「${clash.title}」（${clash.start}–${clash.end}）重叠，请调整时间`);
    m.draft.push({ day: m.day, start, end, title, location, type });
    m.form.title = '';
    m.error = '';
    updateModal();
    setTimeout(() => $('#schedTitle')?.focus(), 30);
  });
  $('#saveScheduleBtn')?.addEventListener('click', async () => {
    if (m.submitting) return;
    m.submitting = true;
    m.error = '';
    const chosenDay = m.day;
    const payload = m.draft.map(({ day, start, end, title, location, type }) => ({ day, start, end, title, location, type }));
    updateModal();
    try {
      await api('/api/me/schedule', { method: 'PUT', body: { events: payload } });
      await refreshState();
      if (state.modal?.type === 'schedule') state.modal = null;
      state.scheduleDay = chosenDay;
      render();
      showToast('日程已更新，AI 面交管家会按最新空档为你推荐');
    } catch (error) {
      if (state.modal?.type === 'schedule') {
        state.modal.submitting = false;
        state.modal.error = error.message;
        updateModal();
      }
    }
  });
}

/* ----------------------------- 站内事务留言 ----------------------------- */

function scrollChatToBottom() {
  requestAnimationFrame(() => {
    const body = $('#chatBody');
    if (body) body.scrollTop = body.scrollHeight;
  });
}

function renderChatModal() {
  const m = state.modal;
  const match = state.data.matches.find((x) => x.id === m.matchId);
  if (!match) return '';
  const me = state.user;
  const users = userMap();
  const otherId = match.buyerId === me.id ? match.sellerId : match.buyerId;
  const other = users[otherId];
  const supply = state.data.supplies.find((s) => s.id === match.supplyId);
  const msgs = messagesForMatch(m.matchId);
  const canSend = ['SUGGESTED', 'INVITED', 'LOCKED'].includes(match.status);
  return `
  <div class="chat-head">
    <div class="chat-who">${avatar(other, 'md')}<div><strong>${esc(other?.name || '同学')}<i class="mini-verified" title="本校已核验">${icon('shield')}</i></strong><span>${esc(other?.college || '在校生')} · ${esc(other?.grade || '')} · 编号已脱敏</span></div></div>
    <div class="chat-context">${icon('bag')}<span>${esc(supply?.title || '校园好物')}</span></div>
    <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  </div>
  <div class="chat-privacy">${icon('shield')}<span>脱敏站内沟通：仅撮合双方可见，手机号、微信号、QQ、邮箱等联系方式会被自动隐藏。</span></div>
  <div class="chat-body" id="chatBody">
    <div class="chat-system">${icon('shuffle')}<span>你们因「${esc(supply?.title || '这件好物')}」匹配成功。不用互加微信，在这里沟通面交细节吧。</span></div>
    ${msgs.length ? msgs.map((msg) => {
      const mine = msg.senderId === me.id;
      return `<div class="chat-row ${mine ? 'is-mine' : ''}">${mine ? '' : avatar(other, 'sm')}<div class="chat-bubble-wrap"><div class="chat-bubble">${esc(msg.body)}</div><div class="chat-meta">${esc(formatClock(msg.createdAt))}${mine ? ` · ${msg.readAt ? '已读' : '已送达'}` : ''}</div></div></div>`;
    }).join('') : `<div class="chat-empty">${icon('message')}<strong>还没有留言</strong><span>先礼貌地打个招呼，或确认一下物品细节吧。</span></div>`}
  </div>
  <div class="chat-foot">
    ${canSend ? `<div class="quick-replies" aria-label="快捷回复">${QUICK_REPLIES.map((text) => `<button type="button" class="quick-reply" data-quick-reply="${esc(text)}">${esc(text)}</button>`).join('')}</div>
      <form id="chatForm" class="chat-form" novalidate>
        <textarea id="chatInput" rows="1" maxlength="300" placeholder="给 ${esc(other?.name || 'TA')} 留言…" aria-label="留言内容">${esc(m.draft || '')}</textarea>
        <button type="submit" class="btn btn-dark chat-send-btn" ${m.sending ? 'disabled' : ''}>${m.sending ? `${icon('clock')}<span>发送中</span>` : `${icon('send')}<span>发送</span>`}</button>
      </form>
      <div class="chat-foot-note"><span>${icon('lock')} 仅双方可见 · Enter 发送，Shift+Enter 换行</span><span class="chat-counter"><i id="chatCounter">${(m.draft || '').length}</i>/300</span></div>
      <div class="modal-error chat-error ${m.error ? '' : 'is-empty'}" role="alert">${m.error ? `${icon('alert')}<span>${esc(m.error)}</span>` : ''}</div>`
      : `<div class="chat-archived">${icon('lock')}<div><strong>这次面交已完成，事务留言已归档</strong><span>历史消息仍可查看；如需继续交流，请重新发布并匹配。</span></div></div>`}
  </div>`;
}

function bindChatModal() {
  const m = state.modal;
  if (!m || m.type !== 'chat') return;
  const input = $('#chatInput');
  input?.addEventListener('input', () => {
    if (state.modal?.type === 'chat') {
      state.modal.draft = input.value;
      state.modal.error = '';
      const counter = $('#chatCounter');
      if (counter) counter.textContent = input.value.length;
      const err = $('.chat-error');
      if (err) {
        err.classList.add('is-empty');
        err.innerHTML = '';
      }
    }
  });
  input?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $('#chatForm')?.requestSubmit();
    }
  });
  $('#chatForm')?.addEventListener('submit', sendChatMessage);
  $$('[data-quick-reply]').forEach((btn) => btn.addEventListener('click', () => {
    if (!state.modal || state.modal.sending || !input) return;
    input.value = btn.dataset.quickReply;
    state.modal.draft = input.value;
    state.modal.error = '';
    const counter = $('#chatCounter');
    if (counter) counter.textContent = input.value.length;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }));
  scrollChatToBottom();
}

async function openChat(matchId) {
  const match = state.data?.matches.find((x) => x.id === matchId);
  if (!match) return;
  stopChatPolling();
  state.bellOpen = false;
  state.modal = { type: 'chat', matchId, draft: '', sending: false, error: '' };
  updateModal();
  scrollChatToBottom();
  setTimeout(() => $('#chatInput')?.focus(), 90);
  startChatPolling(matchId);
  if (unreadMessages(matchId) > 0) {
    try {
      await api(`/api/matches/${matchId}/messages/read`, { method: 'POST' });
      await refreshState();
      if (state.modal?.type === 'chat' && state.modal.matchId === matchId) {
        updateModal();
        scrollChatToBottom();
      }
    } catch {
      /* 读取失败不阻断查看历史消息 */
    }
  }
}

function startChatPolling(matchId) {
  stopChatPolling();
  const signature = () => (state.data?.messages || []).map((x) => `${x.id}:${x.readAt || ''}`).join('|');
  state.chatPollTimer = setInterval(async () => {
    const active = state.modal;
    if (!active || active.type !== 'chat' || active.matchId !== matchId) {
      stopChatPolling();
      return;
    }
    if (active.sending) return;
    try {
      const before = signature();
      await refreshState();
      if (unreadMessages(matchId) > 0) {
        await api(`/api/matches/${matchId}/messages/read`, { method: 'POST' });
        await refreshState();
      }
      const stillOpen = state.modal?.type === 'chat' && state.modal.matchId === matchId;
      if (stillOpen && signature() !== before) {
        updateModal();
        scrollChatToBottom();
      }
    } catch {
      /* 离线或会话失效时由统一的 api 错误处理负责，轮询保持静默 */
    }
  }, 2600);
}

async function sendChatMessage(event) {
  event.preventDefault();
  const m = state.modal;
  if (!m || m.type !== 'chat' || m.sending) return;
  const input = $('#chatInput');
  const text = String(input ? input.value : m.draft || '').trim();
  m.draft = input ? input.value : m.draft || '';
  if (!text) {
    m.error = '先写点什么再发送吧';
    updateModal();
    scrollChatToBottom();
    return;
  }
  if (text.length > 300) {
    m.error = '单条留言不能超过 300 个字符';
    updateModal();
    scrollChatToBottom();
    return;
  }
  m.sending = true;
  m.error = '';
  updateModal();
  scrollChatToBottom();
  try {
    const res = await api(`/api/matches/${m.matchId}/messages`, { method: 'POST', body: { text } });
    if (!state.modal || state.modal.type !== 'chat' || state.modal.matchId !== m.matchId) return;
    if (!Array.isArray(state.data.messages)) state.data.messages = [];
    if (!state.data.messages.some((x) => x.id === res.message.id)) state.data.messages.push(res.message);
    state.modal.draft = '';
    state.modal.sending = false;
    state.modal.error = '';
    updateModal();
    scrollChatToBottom();
    setTimeout(() => $('#chatInput')?.focus(), 40);
  } catch (error) {
    if (state.modal?.type === 'chat' && state.modal.matchId === m.matchId) {
      state.modal.sending = false;
      state.modal.error = error.message;
      updateModal();
      scrollChatToBottom();
    }
  }
}

function renderConfirmModal() {
  const m = state.modal;
  const isComplete = m.type === 'complete';
  return `
  <button type="button" class="modal-close" data-close-modal aria-label="关闭">${icon('x')}</button>
  <div class="confirm-ico ${isComplete ? 'ok' : 'warn'}">${icon(isComplete ? 'checkCircle' : 'refresh')}</div>
  <h2>${isComplete ? '已经当面完成面交了吗？' : '重置演示数据？'}</h2>
  <p>${isComplete ? '确认后，这件好物将标记为「已售出」，对应求购变为「已完成」，本次面交也会归档到历史记录。此操作不可撤销。' : '所有供给、求购、撮合记录和面交日程会恢复到初始演示状态；账号、密码与登录状态会保留。'}</p>
  ${m.error ? `<div class="modal-error">${icon('alert')}<span>${esc(m.error)}</span></div>` : ''}
  <div class="confirm-actions"><button type="button" class="btn btn-soft" data-close-modal ${m.submitting ? 'disabled' : ''}>再想想</button><button type="button" class="btn ${isComplete ? 'btn-dark' : 'btn-danger'}" id="confirmModalSubmit" ${m.submitting ? 'disabled' : ''}>${m.submitting ? '处理中…' : isComplete ? '确认完成面交' : '确认重置'}</button></div>`;
}

async function submitConfirmModal() {
  const m = state.modal;
  if (!m || m.submitting) return;
  m.submitting = true;
  m.error = '';
  updateModal();
  try {
    if (m.type === 'complete') {
      await api(`/api/appointments/${m.appointmentId}/complete`, { method: 'POST' });
      state.modal = null;
      await refreshState();
      render();
      showToast('面交完成！好物已标记为已售出，本次履约已归档');
    } else if (m.type === 'reset') {
      await api('/api/demo/reset', { method: 'POST' });
      state.modal = null;
      await refreshState();
      state.view = 'home';
      state.marketTab = 'supply';
      state.marketCategory = 'all';
      state.marketSearch = '';
      state.scheduleDay = null;
      render();
      showToast('演示数据已恢复到初始状态，可以重新体验完整流程');
    }
  } catch (error) {
    if (state.modal) {
      state.modal.submitting = false;
      state.modal.error = error.message;
      updateModal();
    }
  }
}

function bindModal() {
  const overlay = $('[data-modal-overlay]');
  if (!overlay) return;
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) closeModal();
  });
  $$('[data-close-modal]', overlay).forEach((btn) => btn.addEventListener('click', closeModal));
  const m = state.modal;
  if (!m) return;
  if (m.type === 'publish') bindPublishModal();
  else if (m.type === 'agent') bindAgentModal();
  else if (m.type === 'schedule') bindScheduleModal();
  else if (m.type === 'chat') bindChatModal();
  else if (m.type === 'interest') bindInterestModal();
  else if (m.type === 'supply-detail') {
    $$('[data-detail-photo]', overlay).forEach((btn) => btn.addEventListener('click', () => {
      if (!state.modal || state.modal.type !== 'supply-detail') return;
      state.modal.photoIndex = Number(btn.dataset.detailPhoto) || 0;
      updateModal();
    }));
    bindInterestButtons(overlay);
    const btn = $('[data-delist-supply]', overlay);
    btn?.addEventListener('click', () => doDelistSupply(btn.dataset.delistSupply, btn));
  } else if (m.type === 'complete' || m.type === 'reset') {
    $('#confirmModalSubmit')?.addEventListener('click', submitConfirmModal);
  }
}

/* ==========================================================================
   事件绑定与启动
   ========================================================================== */

async function logout() {
  stopChatPolling();
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    // 即使网络异常也回到登录页
  }
  state.user = null;
  state.data = null;
  state.modal = null;
  state.analyzing = null;
  state.bellOpen = false;
  state.scheduleDay = null;
  state.publishDraft = null;
  state.view = 'home';
  state.authMode = 'login';
  state.authError = '';
  state.authNotice = '已安全退出，请重新输入账号密码登录。';
  state.loginUsername = '';
  render();
}

function bindBell() {
  const btn = $('#bellBtn');
  btn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    state.bellOpen = !state.bellOpen;
    if (state.bellOpen && unreadCount()) {
      state.data.notifications.forEach((n) => {
        n.read = true;
      });
      api('/api/notifications/read', { method: 'POST' }).catch(() => {});
    }
    render();
  });
  if (state.bellOpen) {
    $$('[data-notif-link]').forEach((item) => item.addEventListener('click', () => {
      state.bellOpen = false;
      const link = item.dataset.notifLink;
      if (link.startsWith('chat:')) {
        state.view = 'matches';
        render();
        openChat(link.slice(5));
        return;
      }
      if (['home', 'market', 'matches', 'schedule'].includes(link)) state.view = link;
      render();
    }));
  }
}

function bindInstall() {
  $('#installBtn')?.addEventListener('click', promptInstall);
}

function bindShell() {
  $$('[data-nav]').forEach((el) => el.addEventListener('click', (e) => {
    e.preventDefault();
    const target = el.dataset.nav;
    if (el.dataset.marketTo) state.marketTab = el.dataset.marketTo;
    if (!['home', 'market', 'matches', 'schedule'].includes(target)) return;
    state.view = target;
    state.bellOpen = false;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('[data-logout]').forEach((btn) => btn.addEventListener('click', logout));
  bindPublishTriggers();
  bindBell();
  bindInstall();
  $$('[data-reset-demo]').forEach((btn) => btn.addEventListener('click', () => {
    state.modal = { type: 'reset', submitting: false, error: '' };
    updateModal();
  }));
  $$('[data-go-schedule]').forEach((btn) => btn.addEventListener('click', () => {
    state.view = 'schedule';
    state.scheduleDay = null;
    state.bellOpen = false;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('[data-demo-start]').forEach((btn) => btn.addEventListener('click', () => openPublish('demand', { prefill: SAMPLES.gaoshu })));
  $$('[data-edit-schedule]').forEach((btn) => btn.addEventListener('click', openScheduleEditor));
  $$('[data-open-chat]').forEach((btn) => btn.addEventListener('click', () => openChat(btn.dataset.openChat)));
  bindInterestButtons();
  if (state.view === 'home') bindSupplyCardOpen();
  else if (state.view === 'market') bindMarket();
  else if (state.view === 'matches') bindMatches();
  else if (state.view === 'schedule') bindSchedule();
  renderToast();
}

function render() {
  const root = $('#app');
  if (!state.user || !state.data) {
    root.innerHTML = renderLogin();
    bindLogin();
    return;
  }
  root.innerHTML = renderShell();
  bindShell();
}

async function promptInstall() {
  if (!state.installPrompt) return;
  const promptEvent = state.installPrompt;
  state.installPrompt = null;
  promptEvent.prompt();
  try {
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === 'accepted') showToast('科小包已安装到桌面，可像原生 App 一样打开');
    else showToast('已取消安装，可以稍后从浏览器地址栏重新安装', 'info');
  } catch {
    // ignore
  }
  render();
}

async function boot() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    if (state.booted) render();
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    if (state.booted) render();
    showToast('科小包已成功安装为桌面应用');
  });
  window.addEventListener('offline', () => {
    state.offline = true;
    if (state.booted) render();
  });
  window.addEventListener('online', () => {
    state.offline = false;
    if (state.booted) render();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.modal) closeModal();
  });
  document.addEventListener('click', (e) => {
    if (state.bellOpen && !e.target.closest('.bell-wrap')) {
      state.bellOpen = false;
      render();
    }
  });

  try {
    await api('/api/auth/me');
    await refreshState();
  } catch {
    state.user = null;
    state.data = null;
  }
  state.booted = true;
  render();
  if (state.user) {
    applyQueryAction();
    if (state.pendingAction === 'publish-demand') openPublish('demand');
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('[PWA] Service Worker 注册失败：', error));
  }
}

boot();
