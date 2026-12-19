/**
 * 科小包 · AI 面交管家（确定性规则驱动版）
 * ------------------------------------------------------------------
 * 1. parseDemand：把模糊的中文求购描述解析为结构化约束。
 * 2. evaluateMatch：求购约束 × 供给内容的可解释匹配评分。
 * 3. recommendSlots：课表/个人安排 + 校内步行耗时 + 用餐偏好 → 2~3 个面交方案。
 *
 * 三小时演示版不依赖外部大模型或网络：所有时间地点都来自确定性计算，
 * 不会编造冲突时间；推荐理由由模板生成，可审计、可单测。
 */

export const CATEGORY_META = {
  textbook: { label: '教材资料', emoji: '📚', tone: 'mint' },
  digital: { label: '数码电子', emoji: '🎧', tone: 'sky' },
  dorm: { label: '宿舍好物', emoji: '🪴', tone: 'butter' },
  sports: { label: '运动户外', emoji: '🏸', tone: 'lilac' },
  other: { label: '其他好物', emoji: '🎁', tone: 'blush' },
};

/** 可供选择的线下面交区域（同时也是校内步行图的节点）。 */
export const MEET_ZONES = ['图书馆', '一食堂', '二教', '一教', '信息楼'];

/** 区域 → 具体面交点名称。 */
export const ZONE_SPOTS = {
  图书馆: '图书馆门口',
  一食堂: '一食堂门口',
  二教: '二教连廊',
  一教: '一教大厅',
  信息楼: '信息楼大厅',
};

/** 校内主要地点步行时间矩阵（单位：分钟）。演示版内置，真实产品可替换为校园地图服务。 */
export const WALK_MINUTES = {
  一教: { 一教: 0, 二教: 5, 图书馆: 4, 一食堂: 3, 信息楼: 6, 艺术楼: 4, 体育馆: 8, 宿舍区: 7 },
  二教: { 一教: 5, 二教: 0, 图书馆: 4, 一食堂: 3, 信息楼: 3, 艺术楼: 7, 体育馆: 6, 宿舍区: 6 },
  图书馆: { 一教: 4, 二教: 4, 图书馆: 0, 一食堂: 4, 信息楼: 5, 艺术楼: 6, 体育馆: 8, 宿舍区: 8 },
  一食堂: { 一教: 3, 二教: 3, 图书馆: 4, 一食堂: 0, 信息楼: 6, 艺术楼: 7, 体育馆: 7, 宿舍区: 5 },
  信息楼: { 一教: 6, 二教: 3, 图书馆: 5, 一食堂: 6, 信息楼: 0, 艺术楼: 5, 体育馆: 8, 宿舍区: 8 },
  艺术楼: { 一教: 4, 二教: 7, 图书馆: 6, 一食堂: 7, 信息楼: 5, 艺术楼: 0, 体育馆: 5, 宿舍区: 8 },
  体育馆: { 一教: 8, 二教: 6, 图书馆: 8, 一食堂: 7, 信息楼: 8, 艺术楼: 5, 体育馆: 0, 宿舍区: 9 },
  宿舍区: { 一教: 7, 二教: 6, 图书馆: 8, 一食堂: 5, 信息楼: 8, 艺术楼: 8, 体育馆: 9, 宿舍区: 0 },
};

/**
 * 关键词词典：canonical → 同义别名。
 * 用户说“高数”“高等数学”都会归一为同一个 canonical，从而与供给命中。
 */
export const LEXICON = {
  高数: ['高数', '高等数学', '同济高数', '同济七版', '同济第七版'],
  线性代数: ['线性代数', '线代'],
  上册: ['上册', '上测'],
  下册: ['下册'],
  教材: ['教材', '课本', '教科书'],
  考研: ['考研', '研究生考试'],
  英语: ['英语', '四级', '六级', '四六级'],
  真题: ['真题', '试卷', '套卷', '题卷'],
  笔记: ['笔记', '批注', '重点划线', '复习提纲'],
  台灯: ['台灯', '小灯', '夜灯', '护眼灯', '阅读灯', '床头灯', '小台灯'],
  调光: ['调光', '可调', '三档', '无极', '亮度可调', '档位'],
  护眼: ['护眼', '防蓝光', '不刺眼', '柔和光'],
  宿舍: ['宿舍', '寝室', '上床下桌', '床上'],
  蓝牙耳机: ['蓝牙耳机', '无线耳机', '耳机', 'airpods', '头戴式'],
  拍立得: ['拍立得', '富士', 'mini11', 'mini 11'],
  相机: ['相机', '微单', '单反', 'ccd', '拍立得'],
  羽毛球拍: ['羽毛球拍', '羽毛球', '球拍'],
  运动: ['运动', '健身', '锻炼', '球队'],
  置物架: ['置物架', '收纳架', '挂篮', '置物'],
  收纳: ['收纳', '整理', '节省空间'],
  托特包: ['托特包', '帆布包', '单肩包', '包包'],
};

const PREFERENCE_KEYS = new Set(['笔记']);

const CATEGORY_RULES = [
  ['textbook', /高数|高等数学|线性代数|线代|教材|课本|真题|考研|四六级|复习资料|习题册|英语一|英语二|期末复习|复习提纲/],
  ['digital', /耳机|相机|拍立得|微单|单反|ccd|键盘|鼠标|平板|充电宝|手机|数码|蓝牙|音响|电脑|u盘/i],
  ['dorm', /台灯|小灯|夜灯|护眼灯|收纳|置物架|挂篮|床帘|靠枕|抱枕|风扇|加湿器|镜子|衣架|挂钩|书桌|宿舍好物/],
  ['sports', /羽毛球|球拍|篮球|足球|跑步|瑜伽|健身|滑板|自行车|运动|露营|飞盘/],
];

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_START = 8 * 60; // 08:00
const DAY_END = 21 * 60; // 21:00
const BUFFER_MIN = 2; // 课间换场缓冲
const LUNCH_START = 12 * 60; // 12:00
const LUNCH_END = 12 * 60 + 40; // 12:40 用餐高峰
const REMIND_BEFORE_MIN = 15;
const DURATION_DEFAULT = 15;

/* ----------------------------- 日期工具 ----------------------------- */

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function ymd(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** 以本地日期计算“即将到来的周一”（严格晚于今天）。 */
export function getUpcomingMonday(now = new Date()) {
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = local.getDay(); // 0 周日
  const add = (8 - day) % 7 || 7;
  return ymd(new Date(local.getTime() + add * DAY_MS));
}

export function addDaysYmd(ymdStr, days) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + days));
}

export function parseHm(value) {
  const [h, m] = String(value).split(':').map(Number);
  return h * 60 + m;
}

export function formatHm(minutes) {
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

/* ----------------------------- 求购解析 ----------------------------- */

function extractBudget(text) {
  const patterns = [
    /预算[^\d¥￥]{0,6}[¥￥]?\s*(\d+(?:\.\d+)?)/,
    /[¥￥]\s*(\d+(?:\.\d+)?)/,
    /(\d+(?:\.\d+)?)\s*(?:元|块)(?:\s*(?:以内|以下|左右|上下|内))?/,
    /(\d+(?:\.\d+)?)\s*(?:以内|以下|左右)/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const value = Number(m[1]);
      if (Number.isFinite(value) && value > 0 && value <= 99999) return value;
    }
  }
  return null;
}

function extractZones(text) {
  return MEET_ZONES.filter((zone) => text.includes(zone));
}

function inferCategory(text, keywordKeys) {
  for (const [category, re] of CATEGORY_RULES) {
    if (re.test(text)) return category;
  }
  if (keywordKeys.some((k) => ['高数', '线性代数', '教材', '考研', '英语', '真题'].includes(k))) return 'textbook';
  if (keywordKeys.some((k) => ['蓝牙耳机', '拍立得', '相机'].includes(k))) return 'digital';
  if (keywordKeys.some((k) => ['台灯', '调光', '护眼', '宿舍', '置物架', '收纳'].includes(k))) return 'dorm';
  if (keywordKeys.some((k) => ['羽毛球拍', '运动'].includes(k))) return 'sports';
  return 'other';
}

/**
 * 把自然语言求购解析为结构化约束。
 * @param {string} rawText
 * @param {string} weekStart 下周一的 YYYY-MM-DD
 */
export function parseDemand(rawText, weekStart) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const keywords = Object.keys(LEXICON).filter((key) =>
    LEXICON[key].some((alias) => lower.includes(alias.toLowerCase())),
  );
  const category = inferCategory(text, keywords);

  const weekdayMatches = [...text.matchAll(/(?:周|星期|礼拜)([一二三四五六日天])/g)].map((m) => {
    const map = { 一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6 };
    return map[m[1]];
  });
  const deadlineDay = weekdayMatches.length ? Math.min(4, Math.max(...weekdayMatches)) : 4;
  const weekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const deadlineDate = addDaysYmd(weekStart, deadlineDay);

  const budgetMax = extractBudget(text);
  const preferredZones = extractZones(text);
  const preferences = [];
  if (/(笔记|批注|划线|重点标记)/.test(text)) preferences.push('偏好带笔记');
  if (/(调光|护眼|柔光|不刺眼)/.test(text)) preferences.push('偏好护眼调光');

  return {
    category,
    categoryLabel: CATEGORY_META[category].label,
    keywords,
    budgetMax,
    deadlineDay,
    deadlineLabel: `${weekdayLabels[deadlineDay]}前`,
    deadlineDate,
    preferredZones,
    preferences,
    source: 'rules-v1',
  };
}

/* ----------------------------- 供需匹配 ----------------------------- */

function aliasesOf(key) {
  const set = new Set(LEXICON[key] || []);
  set.add(key);
  return [...set].map((s) => s.toLowerCase());
}

/**
 * 求购 × 供给的规则评分。不匹配返回 null。
 * @param {object} supply 已反序列化的供给
 * @param {object} demand 已反序列化的求购（parsed 为对象）
 */
export function evaluateMatch(supply, demand) {
  const parsed = demand.parsed;
  if (!parsed || parsed.category !== supply.category) return null;
  if (!Number.isFinite(supply.price)) return null;
  if (parsed.budgetMax != null && supply.price > parsed.budgetMax + 1e-9) return null;

  const haystack = [supply.title, supply.description, supply.conditionLabel, ...(supply.tags || [])]
    .join(' ')
    .toLowerCase();
  const keywords = [...new Set(parsed.keywords || [])];
  const hits = keywords.filter((key) => aliasesOf(key).some((alias) => haystack.includes(alias)));
  const specificHits = hits.filter((key) => !PREFERENCE_KEYS.has(key));
  if (specificHits.length === 0) return null;

  const specificKeys = keywords.filter((key) => !PREFERENCE_KEYS.has(key));
  const keywordCoverage = Math.min(1, specificHits.length / Math.max(1, Math.min(2, specificKeys.length)));

  let budgetScore = 1;
  if (parsed.budgetMax != null) {
    budgetScore = 1 - Math.max(0, (parsed.budgetMax - supply.price) / Math.max(1, parsed.budgetMax)) * 0.08;
  }

  const demandZones = parsed.preferredZones || [];
  const overlapZones = demandZones.length
    ? demandZones.filter((z) => (supply.zones || []).includes(z))
    : [];
  if (demandZones.length && overlapZones.length === 0) return null;
  const zoneScore = demandZones.length ? overlapZones.length / demandZones.length : 1;

  const prefHit = hits.some((k) => PREFERENCE_KEYS.has(k));
  const prefWanted = (parsed.preferences || []).length > 0;
  const prefScore = prefWanted ? (prefHit ? 1 : 0.35) : 0.8;

  const rawScore = 0.52 * keywordCoverage + 0.23 * budgetScore + 0.15 * zoneScore + 0.1 * prefScore;
  const score = Math.min(98, Math.max(60, Math.round(rawScore * 100)));

  const reasons = [];
  reasons.push(`需求关键词命中：${specificHits.slice(0, 3).join('、')}`);
  if (parsed.budgetMax != null) reasons.push(`¥${supply.price} 在 ¥${parsed.budgetMax} 预算内`);
  else reasons.push('价格符合求购预期');
  if (demandZones.length) reasons.push(`面交区域重合：${overlapZones.join('、')}`);
  else reasons.push('面交区域可灵活协商');
  if (prefWanted && prefHit) reasons.push('描述提到笔记/重点，正合 TA 的偏好');

  return { score, reasons: reasons.slice(0, 4), hits };
}

/* ----------------------------- 面交排程 ----------------------------- */

function toBusy(events) {
  return events
    .map((e) => ({
      start: parseHm(e.start),
      end: parseHm(e.end),
      location: e.location,
      title: e.title,
      type: e.type || 'course',
    }))
    .sort((a, b) => a.start - b.start);
}

function freeGaps(user, day) {
  const busy = toBusy((user.schedule || []).filter((e) => e.day === day));
  const gaps = [];
  const home = user.homeLocation || '宿舍区';
  let cursor = DAY_START;
  let from = home;
  for (const ev of busy) {
    const evStart = Math.max(cursor, Math.min(ev.start, DAY_END));
    if (evStart > cursor) gaps.push({ start: cursor, end: evStart, from, to: ev.location });
    if (ev.end > cursor) {
      cursor = Math.min(ev.end, DAY_END);
      from = ev.location;
    }
  }
  if (cursor < DAY_END) gaps.push({ start: cursor, end: DAY_END, from, to: home });
  return gaps;
}

function walk(from, to) {
  const row = WALK_MINUTES[from];
  if (!row) return 8;
  return row[to] ?? 8;
}

function ceil5(min) {
  return Math.ceil(min / 5) * 5;
}

function clamp(min, max, value) {
  return Math.min(max, Math.max(min, value));
}

function overlapMinutes(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

function scoreSlot({ start, end, totalIn, nextTotal, dayIndex }) {
  let score = 55;
  // 下课后到达面交点的步行越短，越“顺路”
  score += Math.max(0, 22 - totalIn * 1.6);

  // 用餐偏好：最推荐在 12:00 高峰前完成；高峰后也加分；与高峰重叠则惩罚
  const lunchOverlap = overlapMinutes(start, end, LUNCH_START, LUNCH_END);
  if (end <= LUNCH_START && start >= 11 * 60 + 35) score += 11;
  else if (start >= LUNCH_END && end <= 13 * 60 + 30) score += 8;
  else if (lunchOverlap > 0) score -= lunchOverlap * 0.9;

  // 越早、越不拖延越好（但仍由空闲窗口与通勤约束把关）
  score += Math.max(0, 9 - dayIndex * 1.8 - Math.max(0, start - 10 * 60) / 60 * 0.35);

  // 赶去下一节课的路程也在可控范围
  if (nextTotal <= 12) score += 1.2;

  return clamp(0, 99, Math.round(score));
}

/**
 * 为撮合成功的求购与供给生成个性化面交候选。
 * @param {{weekStart:string, supply:object, demand:object, users:Record<string,object>}} params
 */
export function recommendSlots({ weekStart, supply, demand, users }) {
  const parsed = demand.parsed || {};
  const duration = Number(supply.meetDurationMin) || DURATION_DEFAULT;
  const seller = users[supply.ownerId];
  const buyer = users[demand.ownerId];
  if (!seller || !buyer) return { candidates: [], message: '缺少双方日程信息，暂时无法推荐。' };

  const supplyZones = (supply.zones || []).filter((z) => ZONE_SPOTS[z]);
  const wanted = (parsed.preferredZones || []).filter((z) => ZONE_SPOTS[z]);
  const commonZones = wanted.length ? supplyZones.filter((z) => wanted.includes(z)) : supplyZones;
  if (!commonZones.length) {
    return { candidates: [], message: '双方可接受的面交地点没有交集，建议协商新的面交区域。' };
  }

  const maxDay = Number.isInteger(parsed.deadlineDay) ? clamp(0, 4, parsed.deadlineDay) : 4;
  const raw = [];

  for (let dayIndex = 0; dayIndex <= maxDay; dayIndex += 1) {
    const date = addDaysYmd(weekStart, dayIndex);
    const gapsA = freeGaps(seller, dayIndex);
    const gapsB = freeGaps(buyer, dayIndex);

    for (const ga of gapsA) {
      for (const gb of gapsB) {
        const gStart = Math.max(ga.start, gb.start);
        const gEnd = Math.min(ga.end, gb.end);
        if (gEnd - gStart < duration + BUFFER_MIN * 2) continue;

        for (const zone of commonZones) {
          const aIn = walk(ga.from, zone);
          const bIn = walk(gb.from, zone);
          const aOut = walk(zone, ga.to);
          const bOut = walk(zone, gb.to);
          const totalIn = aIn + bIn;
          const nextTotal = aOut + bOut;

          const earliest = gStart + Math.max(aIn, bIn) + BUFFER_MIN;
          const latestStart = gEnd - Math.max(aOut, bOut) - BUFFER_MIN - duration;
          if (latestStart < earliest) continue;

          for (let start = ceil5(earliest); start <= latestStart; start += 5) {
            const end = start + duration;
            if (start < DAY_START || end > DAY_END) continue;
            const score = scoreSlot({ start, end, totalIn, nextTotal, dayIndex });
            const reasons = [];

            if (totalIn <= 8) reasons.push(`下课顺路，双方步行仅约 ${Math.max(aIn, bIn)} 分钟`);
            else reasons.push(`步行可达，双方合计约 ${totalIn} 分钟`);

            if (end <= LUNCH_START && start >= 11 * 60 + 35) {
              reasons.push('赶在 12:00 用餐高峰前完成，不耽误吃饭');
            } else if (start >= LUNCH_END && end <= 13 * 60 + 30) {
              reasons.push('避开 12:00–12:40 用餐高峰，午后刚好顺路');
            } else if (overlapMinutes(start, end, LUNCH_START, LUNCH_END) > 0) {
              reasons.push('与用餐高峰略有重叠，已为你降低推荐权重');
            }

            if (nextTotal <= 12) reasons.push('留足缓冲，不耽误下一节课');

            const startHm = formatHm(start);
            const endHm = formatHm(end);
            const remind = start - REMIND_BEFORE_MIN;
            const key = `${date}_${startHm.replace(':', '')}_${zone}`;

            raw.push({
              key,
              date,
              dayIndex,
              start: startHm,
              end: endHm,
              startMinutes: start,
              endMinutes: end,
              startAt: `${date}T${startHm}:00+08:00`,
              endAt: `${date}T${endHm}:00+08:00`,
              zone,
              locationName: ZONE_SPOTS[zone],
              durationMin: duration,
              walkMinutes: { [seller.id]: aIn, [buyer.id]: bIn },
              nextWalkMinutes: { [seller.id]: aOut, [buyer.id]: bOut },
              score,
              reasons: reasons.slice(0, 3),
              remindAt: `${date}T${formatHm(remind)}:00+08:00`,
              remindTime: formatHm(remind),
            });
          }
        }
      }
    }
  }

  if (!raw.length) {
    return {
      candidates: [],
      message: `在${parsed.deadlineDate || '截止时间'}前，双方暂时没有同时满足空闲、步行与地点的共同空档，可以试试放宽面交区域或截止时间。`,
    };
  }

  // 按分数从高到低；同一方案（时间+地点+人）天然唯一。
  let pool = [...raw].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    return commonZones.indexOf(a.zone) - commonZones.indexOf(b.zone);
  });

  // 贪心挑选至多 3 个方案：同一天内时间至少错开 45 分钟，并优先换一个地点，避免给出几乎重复的建议。
  const chosen = [];
  while (chosen.length < 3 && pool.length) {
    let best = null;
    let bestAdjusted = -Infinity;
    for (const c of pool) {
      if (chosen.some((x) => x.date === c.date && Math.abs(x.startMinutes - c.startMinutes) < 45)) continue;
      let adjusted = c.score;
      if (chosen.some((x) => x.date === c.date && x.zone === c.zone)) adjusted -= 6;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        best = c;
      }
    }
    if (!best) break;
    chosen.push(best);
    pool = pool.filter((c) => c.key !== best.key);
  }

  return { candidates: chosen };
}
