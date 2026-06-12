// ═══════════════════════════════════════════════════════
//  EXERCISE DATA
//  sessions  — how many times per day this must be completed
//  weekly    — true means it counts toward a weekly target, not daily streak
// ═══════════════════════════════════════════════════════
const EXERCISES = [
  {
    id: 'cycling',
    name: 'Exercise Cycling',
    icon: '🚴',
    category: 'cardio',
    sessions: 1,
    weekly: false,
    desc: 'Sit with good posture on an exercise bike with the seat height adjusted appropriately — higher than normal so your knee doesn\'t bend too much. Start pedaling at an easy, light pace.',
    reps: '20–30 minutes',
    freq: 'Daily',
    mode: 'session-timer',
    sessionTimerSecs: 1800,
    repsPerSession: null,
    repTimerSecs: null,
  },
  {
    id: 'quad-hold',
    name: 'Quad Isometric Hold',
    icon: '🦵',
    category: 'strength',
    sessions: 3,
    weekly: false,
    desc: 'Lie on your back, one leg bent with sole on the floor. Place a pillow under the thigh of the leg to exercise. Pull your ankle into flexion, tense your thigh muscle and straighten your knee (knee stays on the pillow). Hold for 15–20 seconds, then slowly lower.',
    reps: '3–4 reps · Hold 15–20 sec each',
    freq: '3× daily',
    mode: 'reps',
    sessionTimerSecs: null,
    repsPerSession: 3,
    repTimerSecs: 15,
  },
  {
    id: 'mini-squat',
    name: 'Mini Squat',
    icon: '🏋️',
    category: 'strength',
    sessions: 3,
    weekly: false,
    desc: 'Stand with good posture, feet hip-width apart, weight even on both feet. Bend knees and hips as if starting to sit down — knees and toes point the same direction. Push back up by tensing thighs and glutes. Maximum 45 degrees. Slow, controlled movement.',
    reps: '8–10 reps per session',
    freq: '3× daily',
    mode: 'manual',
    sessionTimerSecs: null,
    repsPerSession: null,
    repTimerSecs: null,
  },
  {
    id: 'one-leg-stand',
    name: 'One Leg Stand',
    icon: '🧘',
    category: 'balance',
    sessions: 3,
    weekly: false,
    desc: 'Start standing. Shift your weight to one leg and lift the other into the air. Maintain a controlled position so the knee does not bend. Keep hips level and core engaged.',
    reps: '60 seconds · 3 times',
    freq: '3× daily',
    mode: 'session-timer',
    sessionTimerSecs: 60,
    repsPerSession: null,
    repTimerSecs: null,
  },
  {
    id: 'step-squat',
    name: 'Step Squat, Slow Descend',
    icon: '🪜',
    category: 'strength',
    sessions: 3,
    weekly: true,
    weeklyTarget: 3,
    desc: 'Stand on the edge of a step with one leg over the edge. Keep your hips horizontal, bend your knee, and slowly lower your other leg down in a controlled manner.',
    reps: '8–12 reps · 2–3 sets',
    freq: '2–3× weekly',
    mode: 'manual',
    sessionTimerSecs: null,
    repsPerSession: null,
    repTimerSecs: null,
  },
  {
    id: 'wall-squat',
    name: 'Wall Squat with Ball',
    icon: '⚽',
    category: 'strength',
    sessions: 3,
    weekly: true,
    weeklyTarget: 3,
    desc: 'Stand with a ball between your back and the wall. Lower into a squat at maximum 45 degrees. Keep your knees tracking straight — they should not turn inward. Hold the position for 30–45 seconds.',
    reps: 'Hold 30–45 sec · 4–5 sets',
    freq: '2–4× weekly',
    mode: 'reps',
    sessionTimerSecs: null,
    repsPerSession: 4,
    repTimerSecs: 45,
  }
];

// ═══════════════════════════════════════════════════════
//  STATE & STORAGE
//  version      — schema version, incremented with each breaking change
//  completions  — { 'YYYY-MM-DD': { 'exercise-id': sessionCount } }
//  customExercises — user-defined exercises (same shape as EXERCISES entries)
// ═══════════════════════════════════════════════════════
const STATE_VERSION = 6;

let state = {
  version: STATE_VERSION,
  completions: {},
  customExercises: [],
  exerciseEdits: {},
  hiddenExercises: [],
  settings: { daily: false, morningTime: '08:00', middayTime: '13:00', eveningTime: '19:00', programName: 'Knee Rehabilitation', startDate: 'May 7, 2026' },
  streak: 0,
  exerciseOrder: [],
  painLevels: {},
};

// ── Migrations: v(n-1) → v(n) ──
const MIGRATIONS = {
  1: s => {
    for (const [date, val] of Object.entries(s.completions || {})) {
      if (Array.isArray(val)) {
        const obj = {};
        val.forEach(id => { obj[id] = 1; });
        s.completions[date] = obj;
      }
    }
    return s;
  },
  2: s => {
    s.settings = s.settings || {};
    if (!s.settings.middayTime) s.settings.middayTime = '13:00';
    if (!Array.isArray(s.customExercises)) s.customExercises = [];
    return s;
  },
  3: s => {
    if (!s.exerciseEdits) s.exerciseEdits = {};
    return s;
  },
  4: s => {
    if (!Array.isArray(s.hiddenExercises)) s.hiddenExercises = [];
    return s;
  },
  5: s => {
    // Migrate customExercises from timed/timerSecs to mode/sessionTimerSecs
    s.customExercises = (s.customExercises || []).map(ex => {
      if (ex.mode) return ex;
      const { timed, timerSecs, ...rest } = ex;
      return {
        ...rest,
        mode: (timed && timerSecs) ? 'session-timer' : 'manual',
        sessionTimerSecs: (timed && timerSecs) ? timerSecs : null,
        repsPerSession: null,
        repTimerSecs: null,
      };
    });
    // Migrate exerciseEdits — only override mode if timer was explicitly set;
    // otherwise leave mode absent so getAllExercises() inherits from the base exercise
    const edits = s.exerciseEdits || {};
    for (const [id, edit] of Object.entries(edits)) {
      if (edit.mode !== undefined) continue;
      const { timed, timerSecs, ...rest } = edit;
      const updated = { ...rest };
      if (timerSecs) {
        updated.mode = 'session-timer';
        updated.sessionTimerSecs = timerSecs;
      }
      edits[id] = updated;
    }
    s.exerciseEdits = edits;
    return s;
  },
  6: s => {
    if (!s.settings) s.settings = {};
    if (!s.settings.startDate) s.settings.startDate = 'May 7, 2026';
    return s;
  },
};

// ═══════════════════════════════════════════════════════
//  AUDIO & HAPTICS
// ═══════════════════════════════════════════════════════
const SFX = {
  pip:       new Audio('src/pip.mp3'),       // session pip tapped
  tick:      new Audio('src/tick.mp3'),      // exercise fully complete
  check:     new Audio('src/check.mp3'),     // timer finishes
  celebrate: new Audio('src/celebrate.mp3'), // all exercises done for the day
};
Object.values(SFX).forEach(a => { a.preload = 'auto'; });

function playSound(name) {
  try {
    const sfx = SFX[name];
    if (!sfx) return;
    sfx.currentTime = 0;
    sfx.play().catch(() => {});
  } catch(e) {}
}

function vibrate(pattern) {
  try { if ('vibrate' in navigator) navigator.vibrate(pattern); } catch(e) {}
}

function todayKey() {
  return new Date().toISOString().split('T')[0];
}

function loadState() {
  try {
    const raw = localStorage.getItem('physioo-state');
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
    }
    migrateState();
  } catch(e) {}
}

function migrateState() {
  const fromVersion = state.version || 0;
  for (let v = fromVersion + 1; v <= STATE_VERSION; v++) {
    if (MIGRATIONS[v]) state = MIGRATIONS[v](state);
    state.version = v;
  }
  if (fromVersion < STATE_VERSION) saveState();
}

function saveState() {
  try { localStorage.setItem('physioo-state', JSON.stringify(state)); } catch(e) {}
}

// ── Exercise helpers ──
function getAllExercises() {
  const edits  = state.exerciseEdits  || {};
  const hidden = new Set(state.hiddenExercises || []);
  const base = EXERCISES
    .filter(ex => !hidden.has(ex.id))
    .map(ex => edits[ex.id] ? { ...ex, ...edits[ex.id] } : ex);
  const all = [...base, ...(state.customExercises || [])];

  const order = state.exerciseOrder;
  if (!order || !order.length) return all;
  const orderMap = new Map(order.map((id, i) => [id, i]));
  return [...all].sort((a, b) => {
    const ai = orderMap.has(a.id) ? orderMap.get(a.id) : Infinity;
    const bi = orderMap.has(b.id) ? orderMap.get(b.id) : Infinity;
    return ai - bi;
  });
}

function exerciseMeta(ex) {
  const freqStr = ex.weekly
    ? `${ex.weeklyTarget}× weekly`
    : ex.sessions > 1 ? `${ex.sessions}× daily` : 'Daily';
  let modeStr = '';
  if (ex.mode === 'session-timer' && ex.sessionTimerSecs) {
    const mins = Math.floor(ex.sessionTimerSecs / 60);
    const secs = ex.sessionTimerSecs % 60;
    modeStr = mins > 0
      ? ` · ${mins}min${secs ? ' ' + secs + 's' : ''} timer`
      : ` · ${secs}s timer`;
  } else if (ex.mode === 'reps' && ex.repsPerSession) {
    modeStr = ` · ${ex.repsPerSession} reps`;
    if (ex.repTimerSecs) modeStr += ` · ${ex.repTimerSecs}s hold`;
  }
  return freqStr + modeStr;
}

function getEx(id) { return getAllExercises().find(e => e.id === id); }

function getExerciseAnalytics(id) {
  const ex = getEx(id);
  const today = todayKey();
  const keys = Object.keys(state.completions)
    .filter(k => k !== today && (state.completions[k]?.[id] || 0) > 0)
    .sort().reverse();

  let lastDoneStr = 'Never done before';
  if (keys.length) {
    const msPerDay = 86400000;
    const days = Math.round((new Date(today) - new Date(keys[0])) / msPerDay);
    lastDoneStr = days === 1 ? 'Last done yesterday'
      : days === 0 ? 'Done earlier today'
      : `Last done ${days} days ago`;
  }

  const weekStr = ex.weekly
    ? `${getWeeklyDone(id)}/${ex.weeklyTarget || 0} visits this week`
    : `${getWeekDates().reduce((n, d) => n + (getSessionsDone(id, d) > 0 ? 1 : 0), 0)} days active this week`;

  return `${lastDoneStr} · ${weekStr}`;
}

function getSessionsDone(id, dateKey) {
  return (state.completions[dateKey || todayKey()] || {})[id] || 0;
}

function isExerciseDone(id, dateKey) {
  const ex = getEx(id);
  return getSessionsDone(id, dateKey) >= ex.sessions;
}

// True when a weekly exercise's visit-count for the current week has hit its target.
// Kept separate from isExerciseDone so that session-logging code (logSession, logRep,
// startTimer) still caps on *today's* quota and doesn't silently no-op after the goal
// is met on a previous day.
function isWeeklyGoalMet(id) {
  const ex = getEx(id);
  return !!(ex.weekly && getWeeklyDone(id) >= (ex.weeklyTarget || 0));
}

function logSession(id) {
  const key = todayKey();
  if (!state.completions[key]) state.completions[key] = {};
  const ex = getEx(id);
  const current = state.completions[key][id] || 0;
  if (current >= ex.sessions) return;
  state.completions[key][id] = current + 1;
  const nowDone = state.completions[key][id] >= ex.sessions;
  if (nowDone) {
    playSound('tick');
    vibrate([60, 40, 120]);
  } else {
    playSound('pip');
    vibrate([40]);
  }
  saveState();
  updateWeekBadge();
  renderToday();
}

function undoSession(id) {
  const key = todayKey();
  if (!state.completions[key]) return;
  const current = state.completions[key][id] || 0;
  if (current > 0) {
    state.completions[key][id] = current - 1;
    if (state.completions[key][id] === 0) delete state.completions[key][id];
  }
  saveState();
  updateWeekBadge();
  renderToday();
}

// ── Weekly helpers ──
function getWeekDates() {
  const dates = [];
  const now = new Date();
  const dow = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    if (d <= now) dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

function getWeeklyDone(id) {
  const ex = getEx(id);
  return getWeekDates().reduce((sum, date) => {
    return sum + (getSessionsDone(id, date) >= ex.sessions ? 1 : 0);
  }, 0);
}

// ── Heatmap / week badge ──
let _heatmapMode = 'completion';

function setHeatmapMode(mode) {
  _heatmapMode = mode;
  document.getElementById('heatmap-btn-completion').classList.toggle('active', mode === 'completion');
  document.getElementById('heatmap-btn-pain').classList.toggle('active', mode === 'pain');
  document.getElementById('heatmap-legend-completion').style.display = mode === 'completion' ? '' : 'none';
  document.getElementById('heatmap-legend-pain').style.display      = mode === 'pain'       ? '' : 'none';
  renderHeatmap();
}

function dayAvgPain(dateKey) {
  const dayPain = (state.painLevels || {})[dateKey];
  if (!dayPain) return 0;
  const vals = Object.values(dayPain).filter(v => v > 0);
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
}

function painAvgToLevel(avg) {
  if (avg === 0) return 0;
  if (avg < 2)   return 1;
  if (avg < 3)   return 2;
  if (avg < 4)   return 3;
  return 4;
}

function dayCompletionPct(dateKey) {
  const dailyExs = getAllExercises().filter(e => !e.weekly);
  if (!dailyExs.length) return 0;
  const dayData = state.completions[dateKey] || {};
  const total = dailyExs.reduce((sum, ex) => sum + ex.sessions, 0);
  const done  = dailyExs.reduce((sum, ex) => sum + Math.min(dayData[ex.id] || 0, ex.sessions), 0);
  return total > 0 ? done / total : 0;
}

function localDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function updateWeekBadge() {
  const cellsEl = document.getElementById('week-mini-cells');
  if (!cellsEl) return;
  const todayStr = todayKey();
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const dow = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));
  cellsEl.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = localDateKey(d);
    const isFuture = key > todayStr;
    const pct = isFuture ? 0 : dayCompletionPct(key);
    const level = isFuture ? 'future' : `level-${Math.min(4, Math.ceil(pct * 4))}`;
    const cell = document.createElement('span');
    cell.className = `week-mini-cell ${level}${key === todayStr ? ' today' : ''}`;
    cellsEl.appendChild(cell);
  }
}

function renderHeatmap() {
  const grid = document.getElementById('heatmap-grid');
  const monthsEl = document.getElementById('heatmap-months');
  if (!grid) return;

  const PAST_WEEKS = 52;
  const FUTURE_WEEKS = 26;
  const TOTAL_WEEKS = PAST_WEEKS + FUTURE_WEEKS;
  const todayStr = todayKey();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Anchor past section to Monday of the current week
  const dow = today.getDay();
  const currentMonday = new Date(today);
  currentMonday.setDate(today.getDate() - (dow === 0 ? 6 : dow - 1));

  // First column is (PAST_WEEKS-1) weeks before current Monday
  const startDate = new Date(currentMonday);
  startDate.setDate(currentMonday.getDate() - (PAST_WEEKS - 1) * 7);

  const monthPositions = [];
  let lastMonth = -1;

  grid.innerHTML = '';
  monthsEl.innerHTML = '';

  for (let week = 0; week < TOTAL_WEEKS; week++) {
    const col = document.createElement('div');
    col.className = 'heatmap-col';
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + week * 7 + dayOfWeek);
      const dateKey = localDateKey(d);
      const isFuture = dateKey > todayStr;
      const pct = isFuture ? 0 : dayCompletionPct(dateKey);
      const level = isFuture ? -1 : Math.min(4, Math.ceil(pct * 4));
      const isToday = dateKey === todayStr;

      const cell = document.createElement('button');
      let cellClass = 'heatmap-cell';
      if (isFuture) {
        cellClass += ' future';
      } else if (_heatmapMode === 'pain') {
        cellClass += ` plevel-${painAvgToLevel(dayAvgPain(dateKey))}`;
      } else {
        cellClass += ` level-${level}`;
      }
      if (isToday) cellClass += ' today';
      cell.className = cellClass;
      cell.dataset.date = dateKey;
      cell.setAttribute('aria-label', dateKey);
      if (!isFuture) cell.addEventListener('click', () => selectHeatmapDay(dateKey));
      col.appendChild(cell);

      if (!isFuture) {
        const m = d.getMonth();
        if (m !== lastMonth) {
          monthPositions.push({ month: d.toLocaleString('default', { month: 'short' }), col: week });
          lastMonth = m;
        }
      }
    }
    grid.appendChild(col);
  }

  monthPositions.forEach(({ month, col }) => {
    const span = document.createElement('span');
    span.textContent = month;
    span.style.gridColumn = col + 1;
    monthsEl.appendChild(span);
  });

  // Scroll to center today horizontally
  requestAnimationFrame(() => {
    const container = grid.closest('.heatmap-container');
    const todayCell = grid.querySelector('.heatmap-cell.today');
    if (!container || !todayCell) return;
    const containerRect = container.getBoundingClientRect();
    const cellRect = todayCell.getBoundingClientRect();
    const cellMid = cellRect.left - containerRect.left + container.scrollLeft + cellRect.width / 2;
    container.scrollLeft = cellMid - container.clientWidth / 2;
  });
}

function selectHeatmapDay(dateKey) {
  // Deselect previous
  document.querySelectorAll('.heatmap-cell.selected').forEach(c => c.classList.remove('selected'));
  const cell = document.querySelector(`.heatmap-cell[data-date="${dateKey}"]`);
  if (cell) cell.classList.add('selected');

  const detail = document.getElementById('heatmap-day-detail');
  const dayData = state.completions[dateKey] || {};
  const dayPain = (state.painLevels || {})[dateKey] || {};
  const allExs = getAllExercises();
  const dailyExs = allExs.filter(e => !e.weekly);

  if (!Object.keys(dayData).length) {
    detail.innerHTML = `<div class="heatmap-detail-empty">No activity on ${formatDateLabel(dateKey)}</div>`;
    detail.style.display = 'block';
    return;
  }

  const doneCount = dailyExs.filter(ex => (dayData[ex.id] || 0) >= ex.sessions).length;
  const pills = allExs.map(ex => {
    const count = dayData[ex.id] || 0;
    if (!count) return '';
    const complete = count >= ex.sessions;
    const partial = !complete && count > 0;
    const pain = dayPain[ex.id];
    const badge = pain ? ` <span class="pain-hist-badge p${pain}">${pain}</span>` : '';
    const label = ex.sessions > 1
      ? `${ex.icon} ${ex.name} <span style="opacity:0.65">${count}/${ex.sessions}</span>${badge}`
      : `${ex.icon} ${ex.name}${badge}`;
    return `<div class="history-pill ${complete ? 'done' : partial ? 'partial' : ''}">${label}</div>`;
  }).join('');

  detail.innerHTML = `
    <div class="heatmap-detail-header">${formatDateLabel(dateKey)} — ${doneCount}/${dailyExs.length} daily</div>
    <div class="history-pill-row">${pills}</div>
  `;
  detail.style.display = 'block';
}

function formatDateLabel(dateKey) {
  const d = new Date(dateKey + 'T12:00:00');
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}

// ═══════════════════════════════════════════════════════
//  RENDER — TODAY VIEW
// ═══════════════════════════════════════════════════════
function renderToday() {
  const allExs    = getAllExercises();
  const dailyExs  = allExs.filter(e => !e.weekly);
  const weeklyExs = allExs.filter(e => e.weekly);

  // Progress: use session fractions so each pip moves the ring
  const totalSessions = dailyExs.reduce((sum, ex) => sum + ex.sessions, 0);
  const doneSessions  = dailyExs.reduce((sum, ex) =>
    sum + Math.min(getSessionsDone(ex.id), ex.sessions), 0);
  const sessionPct = totalSessions > 0 ? doneSessions / totalSessions : 0;
  const pct = Math.round(sessionPct * 100);

  // Big number still shows fully-completed exercises for clarity
  const fullyDone = dailyExs.filter(ex => isExerciseDone(ex.id)).length;
  const circumference = 175.9;

  document.getElementById('today-count').innerHTML = `${fullyDone} <span>/ ${dailyExs.length}</span>`;
  document.getElementById('progress-circle').style.strokeDashoffset = circumference * (1 - sessionPct);
  document.getElementById('ring-pct').textContent = pct + '%';

  const msgs = [
    'Start when you\'re ready 🌿',
    'Good start — keep going! 💪',
    'Halfway there, doing great 🙌',
    'Almost there, so close! 🔥',
    'One more to go! ⭐',
    'All done! 🎉'
  ];
  const msgIdx = pct === 100
    ? msgs.length - 1
    : Math.floor(sessionPct * (msgs.length - 1));
  document.getElementById('today-msg').textContent = msgs[msgIdx];

  const list = document.getElementById('exercise-list');
  list.innerHTML = '';
  let cardIdx = 0;

  // Daily exercises grouped by category
  const categories = [
    { key: 'cardio',   label: 'Cardio',   icon: '🚴' },
    { key: 'strength', label: 'Strength', icon: '💪' },
    { key: 'balance',  label: 'Balance',  icon: '🧘' },
  ];

  // Split into undone and done — done exercises go to a single pile at the bottom.
  // Weekly exercises are also considered done when their weekly visit-target is met,
  // even if they haven't been completed again today.
  const isDone = ex => isExerciseDone(ex.id) || isWeeklyGoalMet(ex.id);
  const undoneDaily  = dailyExs.filter(ex => !isDone(ex));
  const undoneWeekly = weeklyExs.filter(ex => !isDone(ex));
  const doneAll      = allExs.filter(ex => isDone(ex));

  const knownCategories = new Set(categories.map(c => c.key));
  categories.forEach(cat => {
    const exs = undoneDaily.filter(e => e.category === cat.key);
    if (!exs.length) return;
    list.appendChild(makeCatHeader(`${cat.icon}  ${cat.label}`));
    exs.forEach(ex => list.appendChild(buildCard(ex, cardIdx++)));
  });

  // Catch-all for any custom exercise with an unrecognised category
  const otherExs = undoneDaily.filter(e => !knownCategories.has(e.category));
  if (otherExs.length) {
    list.appendChild(makeCatHeader('🏃  Other'));
    otherExs.forEach(ex => list.appendChild(buildCard(ex, cardIdx++)));
  }

  // Weekly undone section
  if (undoneWeekly.length) {
    list.appendChild(makeCatHeader('📅  This Week'));
    undoneWeekly.forEach(ex => list.appendChild(buildCard(ex, cardIdx++)));
  }

  // Done pile at the bottom
  if (doneAll.length) {
    list.appendChild(makeCatHeader('✅  Done'));
    doneAll.forEach(ex => list.appendChild(buildCard(ex, cardIdx++)));
  }

  if (fullyDone === dailyExs.length && dailyExs.length > 0) setTimeout(() => celebrate(), 200);
}

function makeCatHeader(text) {
  const el = document.createElement('div');
  el.className = 'cat-header';
  el.innerHTML = `<span>${text}</span>`;
  return el;
}

function buildCard(ex, index) {
  const done = isExerciseDone(ex.id) || isWeeklyGoalMet(ex.id);
  const sessionsDone = getSessionsDone(ex.id);

  const card = document.createElement('div');
  card.className = 'exercise-card' + (done ? ' done' : '');
  card.style.animationDelay = (index * 0.05) + 's';

  // Session pips for multi-session exercises
  let sessionFooter = '';
  if (!ex.weekly && ex.sessions > 1) {
    const pips = Array.from({ length: ex.sessions }, (_, i) =>
      `<div class="session-pip ${i < sessionsDone ? 'done' : ''}"></div>`
    ).join('');
    const txt = done ? 'all done ✓' : `${sessionsDone} of ${ex.sessions} today`;
    sessionFooter = `<div class="session-foot"><div class="session-pips">${pips}</div><span class="session-text">${txt}</span></div>`;
  }

  // Weekly progress footer
  if (ex.weekly) {
    const weekDone   = getWeeklyDone(ex.id);
    const goalMet    = weekDone >= (ex.weeklyTarget || 0);
    const weeklyText = goalMet
      ? `goal met ✓ (${weekDone}/${ex.weeklyTarget} this week)`
      : `${weekDone} of ${ex.weeklyTarget}× this week`;
    sessionFooter = `<div class="session-foot"><span class="weekly-badge">weekly</span><span class="session-text">${weeklyText}</span></div>`;
  }

  // Freq chip (hide if multi-session — pips carry that info)
  const showFreq = ex.sessions === 1;
  const freqChip = showFreq ? `<span class="exercise-freq">${ex.freq}</span>` : '';

  // Check button state
  let btnClass = 'check-btn';
  let btnContent = '';
  if (done) { btnClass += ' checked'; btnContent = '✓'; }
  else if (sessionsDone > 0) { btnClass += ' partial'; btnContent = sessionsDone; }

  // Done: tapping the check opens the modal (for details / undo)
  // Not done: tapping the check logs the session directly
  const btnClick = done
    ? `onclick="event.stopPropagation(); openModal('${ex.id}')"`
    : `onclick="event.stopPropagation(); logSession('${ex.id}')"`;

  card.innerHTML = `
    <div class="exercise-card-inner" onclick="openModal('${ex.id}')">
      <div class="exercise-icon ${done ? 'done-icon' : ''}">${done ? '✅' : ex.icon}</div>
      <div class="exercise-info">
        <div class="exercise-name">${ex.name}</div>
        <div class="exercise-meta">${ex.reps}</div>
        ${freqChip}
        ${sessionFooter}
      </div>
      <button class="${btnClass}" ${btnClick}
        aria-label="${done ? 'Done — tap to view' : `Log session for ${ex.name}`}">
        ${btnContent}
      </button>
    </div>
  `;
  return card;
}

// ═══════════════════════════════════════════════════════
//  RENDER — HISTORY VIEW
// ═══════════════════════════════════════════════════════
function renderHistory() {
  renderHeatmap();
  document.getElementById('heatmap-day-detail').style.display = 'none';

  const container = document.getElementById('history-list');
  container.innerHTML = '';
  const dailyExs = getAllExercises().filter(e => !e.weekly);

  const today = todayKey();
  const keys = Object.keys(state.completions)
    .filter(k => {
      if (k === today) return false;
      const v = state.completions[k];
      return v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;
    })
    .sort().reverse();

  if (!keys.length) {
    container.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:40px 0;font-size:14px;">No history yet — complete your first session!</div>';
    return;
  }

  const header = document.createElement('div');
  header.className = 'section-header';
  header.textContent = 'Recent history';
  container.appendChild(header);

  keys.slice(0, 30).forEach(dateKey => {
    const dayData = state.completions[dateKey] || {};
    const dayPain = (state.painLevels || {})[dateKey] || {};
    const doneCount = dailyExs.filter(ex => (dayData[ex.id] || 0) >= ex.sessions).length;

    const div = document.createElement('div');
    div.className = 'history-day';
    div.innerHTML = `
      <div class="history-day-label">${formatDateLabel(dateKey)} — ${doneCount}/${dailyExs.length} daily</div>
      <div class="history-pill-row">
        ${getAllExercises().map(ex => {
          const count = dayData[ex.id] || 0;
          if (!count) return '';
          const complete = count >= ex.sessions;
          const partial  = !complete && count > 0;
          const painLevel = dayPain[ex.id];
          const painBadge = painLevel
            ? ` <span class="pain-hist-badge p${painLevel}">${painLevel}</span>`
            : '';
          const pillLabel = ex.sessions > 1
            ? `${ex.icon} ${ex.name} <span style="opacity:0.65">${count}/${ex.sessions}</span>${painBadge}`
            : `${ex.icon} ${ex.name}${painBadge}`;
          return `<div class="history-pill ${complete ? 'done' : 'partial'}">${pillLabel}</div>`;
        }).join('')}
      </div>
    `;
    container.appendChild(div);
  });
}

// ═══════════════════════════════════════════════════════
//  MODAL
// ═══════════════════════════════════════════════════════
let currentExId = null;
let wakeLock = null;

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch(e) {}
}

function releaseWakeLock() {
  try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch(e) {}
}

// Session timer state (Mode B)
let timerInterval = null;
let timerRunning = false;
let timerRemaining = 0;

// Rep timer state (Mode C)
let currentRepCount = 0;
let repTimerInterval = null;
let repTimerRunning = false;
let repTimerRemaining = 0;

function getSeenExercises() {
  try { return JSON.parse(localStorage.getItem('physioo-seen-exs') || '[]'); } catch(e) { return []; }
}

function markExerciseSeen(id) {
  const seen = getSeenExercises();
  if (!seen.includes(id)) {
    seen.push(id);
    localStorage.setItem('physioo-seen-exs', JSON.stringify(seen));
  }
}

function toggleModalDesc() {
  const descEl   = document.getElementById('modal-desc');
  const toggleEl = document.getElementById('modal-desc-toggle');
  const collapsed = descEl.classList.toggle('modal-desc--collapsed');
  toggleEl.textContent = collapsed ? 'Show instructions' : 'Hide instructions';
  toggleEl.setAttribute('aria-expanded', String(!collapsed));
}

function updatePainSparkline(id) {
  const sparklineEl = document.getElementById('pain-sparkline');
  const dotsEl      = document.getElementById('pain-sparkline-dots');
  const today       = new Date();
  const data        = [];

  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key   = localDateKey(d);
    const level = (state.painLevels?.[key]?.[id]) || 0;
    data.push({ key, level });
  }

  if (!data.some(d => d.level > 0)) { sparklineEl.style.display = 'none'; return; }
  sparklineEl.style.display = 'block';

  dotsEl.innerHTML = data.map(({ level, key }) => {
    const cls = level === 0 ? 'empty' : level <= 2 ? 'low' : level === 3 ? 'mid' : 'high';
    return `<div class="pain-spark-dot ${cls}" title="${key}${level ? ': ' + level : ''}">${level || ''}</div>`;
  }).join('');
}

function openModal(id) {
  const ex = getEx(id);
  const exerciseChanged = currentExId !== id;
  currentExId = id;

  if (exerciseChanged) { stopTimer(); stopRepTimer(); }

  document.getElementById('modal-title').textContent = ex.name;
  document.getElementById('modal-icon').textContent  = ex.icon;
  document.getElementById('modal-freq').textContent  = ex.freq;
  document.getElementById('modal-reps').textContent  = ex.reps;

  const analyticsEl   = document.getElementById('modal-analytics');
  const analyticsText = getExerciseAnalytics(id);
  document.getElementById('modal-analytics-text').textContent = analyticsText;
  analyticsEl.style.display = analyticsText ? 'block' : 'none';

  // Description: collapsed by default after first open
  const descEl   = document.getElementById('modal-desc');
  const toggleEl = document.getElementById('modal-desc-toggle');
  descEl.textContent = ex.desc;
  const alreadySeen = getSeenExercises().includes(id);
  descEl.classList.toggle('modal-desc--collapsed', alreadySeen);
  toggleEl.textContent = alreadySeen ? 'Show instructions' : 'Hide instructions';
  toggleEl.setAttribute('aria-expanded', String(!alreadySeen));
  if (!alreadySeen) markExerciseSeen(id);

  // Session tracker
  const tracker = document.getElementById('session-tracker');
  tracker.style.display = ex.sessions > 1 ? 'block' : 'none';
  if (ex.sessions > 1) updateModalSessionUI();

  // Rep counter (Mode C)
  const repSection = document.getElementById('rep-section');
  if (ex.mode === 'reps') {
    repSection.style.display = 'block';
    if (exerciseChanged) { currentRepCount = 0; repTimerRemaining = ex.repTimerSecs || 0; }
    updateRepUI();
    if (ex.repTimerSecs) {
      document.getElementById('rep-timer-wrap').style.display = 'block';
      document.getElementById('rep-advance-btn').style.display = 'none';
      updateRepTimerDisplay(repTimerRemaining, ex.repTimerSecs);
      const repBtn = document.getElementById('rep-timer-start-btn');
      repBtn.textContent = repTimerRunning ? '⏸ Pause'
        : repTimerRemaining < ex.repTimerSecs ? '▶ Resume' : '▶ Start';
      repBtn.classList.toggle('active', repTimerRunning);
      document.getElementById('rep-timer-reset-btn').style.display = repTimerRunning ? 'flex' : 'none';
    } else {
      document.getElementById('rep-timer-wrap').style.display = 'none';
      document.getElementById('rep-advance-btn').style.display = 'block';
    }
  } else {
    repSection.style.display = 'none';
  }

  // Session timer (Mode B)
  const timerSection = document.getElementById('timer-section');
  if (ex.mode === 'session-timer') {
    timerSection.style.display = 'block';
    if (exerciseChanged) timerRemaining = ex.sessionTimerSecs;
    updateTimerDisplay(timerRemaining, ex.sessionTimerSecs);
    const timerBtn = document.getElementById('timer-start-btn');
    timerBtn.textContent = timerRunning ? '⏸ Pause'
      : timerRemaining < ex.sessionTimerSecs ? '▶ Resume' : '▶ Start';
    timerBtn.classList.toggle('active', timerRunning);
    document.getElementById('timer-reset-btn').style.display = timerRunning ? 'flex' : 'none';
    document.getElementById('timer-lbl').textContent = ex.sessionTimerSecs >= 60 ? 'remaining' : 'seconds';
  } else {
    timerSection.style.display = 'none';
  }

  updateModalDoneBtn(); // also calls updatePainSection()
  updatePainSparkline(id);
  document.getElementById('modal-backdrop').classList.add('open');
  acquireWakeLock();
}

function updateModalSessionUI() {
  if (!currentExId) return;
  const ex = getEx(currentExId);
  const done = getSessionsDone(currentExId);
  const allDone = done >= ex.sessions;

  document.getElementById('session-slots').innerHTML = Array.from({ length: ex.sessions }, (_, i) => `
    <div class="session-slot ${i < done ? 'done' : ''}">
      <div class="session-slot-circle">${i < done ? '✓' : i + 1}</div>
      <div class="session-slot-label">Session ${i + 1}</div>
    </div>
  `).join('');

  const progressEl = document.getElementById('session-progress-text');
  if (ex.weekly) {
    const weeklyDone   = getWeeklyDone(currentExId);
    const weeklyGoalMet = weeklyDone >= (ex.weeklyTarget || 0);
    const todayStr = allDone
      ? `All ${ex.sessions} sessions done today`
      : done === 0 ? `${ex.sessions} sessions needed today`
      : `${done} of ${ex.sessions} sessions done today`;
    const weekStr = weeklyGoalMet
      ? `✅ Weekly goal met — ${weeklyDone}/${ex.weeklyTarget} this week`
      : `${weeklyDone} of ${ex.weeklyTarget}× this week`;
    progressEl.innerHTML =
      `<span>${todayStr}</span><br>` +
      `<span class="week-progress-line${weeklyGoalMet ? ' met' : ''}">${weekStr}</span>`;
    progressEl.className = 'session-progress-text';
  } else if (allDone) {
    progressEl.textContent = `✅ All ${ex.sessions} sessions done today`;
    progressEl.className = 'session-progress-text all-done';
  } else {
    progressEl.textContent = done === 0
      ? `${ex.sessions} sessions needed today`
      : `${done} of ${ex.sessions} sessions done`;
    progressEl.className = 'session-progress-text';
  }

  document.getElementById('undo-session-btn').style.display = done > 0 ? 'block' : 'none';
}

function updateModalDoneBtn() {
  if (!currentExId) return;
  const ex      = getEx(currentExId);
  const todaySessions = getSessionsDone(currentExId);
  const todayDone     = isExerciseDone(currentExId);  // today's quota met
  const btn = document.getElementById('done-exercise-btn');

  if (ex.weekly) {
    const weeklyDone    = getWeeklyDone(currentExId);
    const weeklyGoalMet = weeklyDone >= (ex.weeklyTarget || 0);
    if (weeklyGoalMet && !todayDone) {
      // Goal already met via previous days — show status, tapping logs an extra session
      btn.textContent = `✅ Weekly goal met — ${weeklyDone}/${ex.weeklyTarget} this week`;
      btn.className = 'done-exercise-btn complete';
    } else if (todayDone) {
      btn.textContent = `✅ All ${ex.sessions} sessions done today`;
      btn.className = 'done-exercise-btn complete';
    } else {
      btn.textContent = `✓  Log Session ${todaySessions + 1} of ${ex.sessions}`;
      btn.className = 'done-exercise-btn';
    }
    updatePainSection();
    return;
  }

  if (ex.sessions === 1) {
    if (todayDone) {
      btn.textContent = '↩ Mark as Not Done';
      btn.className = 'done-exercise-btn undone';
    } else {
      btn.textContent = '✓  Mark as Done';
      btn.className = 'done-exercise-btn';
    }
  } else {
    if (todayDone) {
      btn.textContent = `✅ All ${ex.sessions} sessions complete`;
      btn.className = 'done-exercise-btn complete';
    } else {
      btn.textContent = `✓  Log Session ${todaySessions + 1} of ${ex.sessions}`;
      btn.className = 'done-exercise-btn';
    }
  }
  updatePainSection();
}

function updatePainSection() {
  if (!currentExId) return;
  const allDone = isExerciseDone(currentExId);
  const section = document.getElementById('pain-section');
  section.style.display = allDone ? 'block' : 'none';
  if (!allDone) return;
  const level = (state.painLevels?.[todayKey()]?.[currentExId]) || 0;
  document.querySelectorAll('#pain-row .pain-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i + 1 === level);
  });
}

function setPainLevel(level) {
  if (!currentExId) return;
  const key = todayKey();
  if (!state.painLevels) state.painLevels = {};
  if (!state.painLevels[key]) state.painLevels[key] = {};
  state.painLevels[key][currentExId] = level;
  saveState();
  updatePainSection();
  updatePainSparkline(currentExId);
}

function closeModal(e) {
  if (e.target === document.getElementById('modal-backdrop')) closeModalDirect();
}

function closeModalDirect() {
  stopTimer();
  stopRepTimer();
  document.getElementById('modal-backdrop').classList.remove('open');
  releaseWakeLock();
}

function toggleExerciseDone() {
  if (!currentExId) return;
  const ex = getEx(currentExId);
  const allDone = isExerciseDone(currentExId);

  if (ex.sessions === 1) {
    allDone ? undoSession(currentExId) : logSession(currentExId);
  } else {
    if (!allDone) logSession(currentExId);
  }

  // Reset rep counter when a session is manually logged for Mode C
  if (ex.mode === 'reps' && !isExerciseDone(currentExId)) {
    currentRepCount = 0;
    updateRepUI();
  }

  if (ex.sessions > 1) updateModalSessionUI();
  updateModalDoneBtn();
}

function modalUndoSession() {
  if (!currentExId) return;
  undoSession(currentExId);
  updateModalSessionUI();
  updateModalDoneBtn();
}

// ═══════════════════════════════════════════════════════
//  TIMER
// ═══════════════════════════════════════════════════════
function updateTimerDisplay(remaining, total) {
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  document.getElementById('timer-digits').textContent =
    mins > 0 ? `${mins}:${String(secs).padStart(2,'0')}` : `0:${String(secs).padStart(2,'0')}`;
  const circumference = 427.3;
  document.getElementById('timer-ring-fill').style.strokeDashoffset =
    circumference * (1 - remaining / total);
}

function toggleTimer() { timerRunning ? stopTimer() : startTimer(); }

function startTimer() {
  const ex = getEx(currentExId);
  if (!ex || ex.mode !== 'session-timer' || !ex.sessionTimerSecs) return;
  timerRunning = true;
  const btn = document.getElementById('timer-start-btn');
  const resetBtn = document.getElementById('timer-reset-btn');
  btn.textContent = '⏸ Pause';
  btn.classList.add('active');
  resetBtn.style.display = 'flex';

  timerInterval = setInterval(() => {
    timerRemaining--;
    updateTimerDisplay(timerRemaining, ex.sessionTimerSecs);
    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      playSound('check');
      vibrate([100, 50, 100]);

      if (!isExerciseDone(currentExId)) {
        logSession(currentExId);
        if (ex.sessions > 1) updateModalSessionUI();
        updateModalDoneBtn();
      }

      const allNowDone = isExerciseDone(currentExId);
      if (!allNowDone) {
        btn.textContent = '✓ Session done!';
        btn.classList.remove('active');
        setTimeout(() => {
          timerRemaining = ex.sessionTimerSecs;
          updateTimerDisplay(timerRemaining, ex.sessionTimerSecs);
          btn.textContent = '▶ Start';
        }, 1500);
      } else {
        btn.textContent = '✓ All done!';
        btn.classList.remove('active');
      }
    }
  }, 1000);
}

function stopTimer() {
  if (!timerRunning) { clearInterval(timerInterval); return; }
  timerRunning = false;
  clearInterval(timerInterval);
  const btn = document.getElementById('timer-start-btn');
  if (btn && timerRemaining > 0) {
    const ex = getEx(currentExId);
    btn.textContent = (ex && timerRemaining < ex.sessionTimerSecs) ? '▶ Resume' : '▶ Start';
    btn.classList.remove('active');
  }
}

function resetTimer() {
  const ex = getEx(currentExId);
  if (!ex || ex.mode !== 'session-timer') return;
  stopTimer();
  timerRunning = false;
  clearInterval(timerInterval);
  timerRemaining = ex.sessionTimerSecs;
  updateTimerDisplay(timerRemaining, ex.sessionTimerSecs);
  const btn = document.getElementById('timer-start-btn');
  if (btn) { btn.textContent = '▶ Start'; btn.classList.remove('active'); }
}

// ═══════════════════════════════════════════════════════
//  REP COUNTER (Mode C)
// ═══════════════════════════════════════════════════════
function updateRepUI() {
  const ex = getEx(currentExId);
  if (!ex || ex.mode !== 'reps') return;
  const total = ex.repsPerSession;
  const done  = currentRepCount;

  document.getElementById('rep-header').textContent =
    done >= total ? `All ${total} reps done!` : `Rep ${done + 1} of ${total}`;

  document.getElementById('rep-dots').innerHTML = Array.from({ length: total }, (_, i) => {
    const cls = i < done ? 'done' : (i === done ? 'current' : '');
    return `<div class="rep-dot ${cls}">${i < done ? '✓' : i + 1}</div>`;
  }).join('');
}

// Returns true when all reps in the current session are now done
function logRep() {
  const ex = getEx(currentExId);
  if (!ex || ex.mode !== 'reps') return false;
  if (currentRepCount >= ex.repsPerSession) return false;

  currentRepCount++;
  playSound('pip');
  vibrate([40]);
  updateRepUI();

  if (currentRepCount >= ex.repsPerSession) {
    if (!isExerciseDone(currentExId)) {
      logSession(currentExId);
      if (ex.sessions > 1) updateModalSessionUI();
      updateModalDoneBtn();
    }
    playSound('tick');
    vibrate([60, 40, 120]);
    return true;
  }
  return false;
}

// Called by the manual "✓ Rep done" button
function advanceRep() {
  const ex = getEx(currentExId);
  if (!ex) return;
  const sessionComplete = logRep();
  if (sessionComplete && !isExerciseDone(currentExId)) {
    setTimeout(() => { currentRepCount = 0; updateRepUI(); }, 1500);
  }
}

function updateRepTimerDisplay(remaining, total) {
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  document.getElementById('rep-timer-digits').textContent =
    mins > 0 ? `${mins}:${String(secs).padStart(2,'0')}` : `0:${String(secs).padStart(2,'0')}`;
  const circumference = 427.3;
  document.getElementById('rep-timer-ring-fill').style.strokeDashoffset =
    circumference * (1 - remaining / total);
}

function toggleRepTimer() { repTimerRunning ? stopRepTimer() : startRepTimer(); }

function startRepTimer() {
  const ex = getEx(currentExId);
  if (!ex?.repTimerSecs) return;
  repTimerRunning = true;
  const btn      = document.getElementById('rep-timer-start-btn');
  const resetBtn = document.getElementById('rep-timer-reset-btn');
  btn.textContent = '⏸ Pause';
  btn.classList.add('active');
  resetBtn.style.display = 'flex';

  repTimerInterval = setInterval(() => {
    repTimerRemaining--;
    updateRepTimerDisplay(repTimerRemaining, ex.repTimerSecs);

    if (repTimerRemaining <= 0) {
      clearInterval(repTimerInterval);
      repTimerRunning = false;
      resetBtn.style.display = 'none';
      playSound('check');
      vibrate([100, 50, 100]);

      const sessionComplete = logRep();

      if (!sessionComplete) {
        // More reps remain — flash then reset ring for next rep
        btn.textContent = '✓ Hold done!';
        btn.classList.remove('active');
        setTimeout(() => {
          repTimerRemaining = ex.repTimerSecs;
          updateRepTimerDisplay(repTimerRemaining, ex.repTimerSecs);
          btn.textContent = '▶ Start';
        }, 1500);
      } else if (!isExerciseDone(currentExId)) {
        // Session logged, more sessions remain — reset reps + timer
        btn.textContent = '✓ Session done!';
        btn.classList.remove('active');
        setTimeout(() => {
          currentRepCount = 0;
          updateRepUI();
          repTimerRemaining = ex.repTimerSecs;
          updateRepTimerDisplay(repTimerRemaining, ex.repTimerSecs);
          btn.textContent = '▶ Start';
        }, 1500);
      } else {
        // Everything done
        btn.textContent = '✓ All done!';
        btn.classList.remove('active');
      }
    }
  }, 1000);
}

function stopRepTimer() {
  if (!repTimerRunning) { clearInterval(repTimerInterval); return; }
  repTimerRunning = false;
  clearInterval(repTimerInterval);
  const btn = document.getElementById('rep-timer-start-btn');
  if (btn) {
    const ex = getEx(currentExId);
    btn.textContent = (ex && repTimerRemaining < ex.repTimerSecs) ? '▶ Resume' : '▶ Start';
    btn.classList.remove('active');
  }
}

function resetRepTimer() {
  const ex = getEx(currentExId);
  if (!ex?.repTimerSecs) return;
  stopRepTimer();
  repTimerRemaining = ex.repTimerSecs;
  updateRepTimerDisplay(repTimerRemaining, ex.repTimerSecs);
  const btn = document.getElementById('rep-timer-start-btn');
  if (btn) { btn.textContent = '▶ Start'; btn.classList.remove('active'); }
}

// ═══════════════════════════════════════════════════════
//  CELEBRATE
// ═══════════════════════════════════════════════════════
let _celebratedDate = null;
function celebrate() {
  const today = todayKey();
  if (_celebratedDate === today) return;
  _celebratedDate = today;
  playSound('celebrate');
  vibrate([100, 50, 100, 50, 200]);
  const container = document.getElementById('confetti-container');
  container.innerHTML = '';
  const colors = ['#ffd966','#99e550','#d0eeaa','#37946e','#fff5c2','#fffaeb'];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-piece';
    p.style.cssText = `
      left:${Math.random()*100}%;
      background:${colors[Math.floor(Math.random()*colors.length)]};
      animation-duration:${1.5+Math.random()*2}s;
      animation-delay:${Math.random()*0.8}s;
      width:${6+Math.random()*8}px;
      height:${6+Math.random()*8}px;
      border-radius:${Math.random()>0.5?'50%':'2px'};
    `;
    container.appendChild(p);
    setTimeout(() => p.remove(), 4000);
  }
}

// ═══════════════════════════════════════════════════════
//  VIEW SWITCHING
// ═══════════════════════════════════════════════════════
function switchView(view) {
  document.getElementById('confetti-container').innerHTML = '';
  ['today','history','settings'].forEach(v => {
    document.getElementById('view-' + v).classList.toggle('active', v === view);
    document.getElementById('nav-' + v).classList.toggle('active', v === view);
  });
  if (view === 'history') renderHistory();
  if (view === 'settings') renderExercisesInSettings();
}

// ═══════════════════════════════════════════════════════
//  SETTINGS
// ═══════════════════════════════════════════════════════
function toggleSetting(key) {
  state.settings[key] = !state.settings[key];
  saveState();
  updateSettingsUI();
  if (key === 'daily' && state.settings.daily) requestNotificationPermission();
}

function updateSettingsUI() {
  document.getElementById('toggle-daily').classList.toggle('on', !!state.settings.daily);
}

function saveTimes() {
  state.settings.morningTime = document.getElementById('time-morning').value;
  state.settings.middayTime  = document.getElementById('time-midday').value;
  state.settings.eveningTime = document.getElementById('time-evening').value;
  saveState();
  scheduleNotifications();
}

function loadSettingsUI() {
  document.getElementById('time-morning').value = state.settings.morningTime || '08:00';
  document.getElementById('time-midday').value  = state.settings.middayTime  || '13:00';
  document.getElementById('time-evening').value = state.settings.eveningTime || '19:00';
  const programName = state.settings.programName || 'Knee Rehabilitation';
  document.getElementById('program-name-display').textContent = programName;
  document.getElementById('topbar-sub').textContent = programName;
  const startDate = state.settings.startDate || 'May 7, 2026';
  document.getElementById('program-start-display').textContent = startDate;
  updateSettingsUI();
  renderExercisesInSettings();
}

// ── Text-input bottom sheet ──
let _textInputCallback = null;

function openTextInput(title, label, current, onSave) {
  _textInputCallback = onSave;
  document.getElementById('text-input-title').textContent = title;
  document.getElementById('text-input-label').textContent = label;
  document.getElementById('text-input-field').value = current;
  document.getElementById('text-input-backdrop').classList.add('open');
  setTimeout(() => document.getElementById('text-input-field').focus(), 100);
}

function closeTextInput() {
  document.getElementById('text-input-backdrop').classList.remove('open');
  _textInputCallback = null;
}

function confirmTextInput() {
  const val = document.getElementById('text-input-field').value.trim();
  if (_textInputCallback) _textInputCallback(val);
  closeTextInput();
}

// ── Confirm / alert bottom sheet ──
let _confirmCallback = null;

function openConfirm({ title = 'Confirm', message, confirmLabel = 'OK', cancelLabel = null, danger = false, onConfirm = null } = {}) {
  _confirmCallback = onConfirm;
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  const okBtn = document.getElementById('confirm-ok-btn');
  okBtn.textContent = confirmLabel;
  okBtn.className = danger ? 'done-exercise-btn undone' : 'done-exercise-btn';
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  cancelBtn.style.display = cancelLabel ? 'block' : 'none';
  if (cancelLabel) cancelBtn.textContent = cancelLabel;
  document.getElementById('confirm-backdrop').classList.add('open');
}

function closeConfirm() {
  document.getElementById('confirm-backdrop').classList.remove('open');
  _confirmCallback = null;
}

function executeConfirm() {
  const cb = _confirmCallback;
  closeConfirm();
  if (cb) cb();
}

function editProgramName() {
  const current = state.settings.programName || 'Knee Rehabilitation';
  openTextInput('Program name', 'Name', current, val => {
    if (!val) return;
    state.settings.programName = val;
    saveState();
    document.getElementById('program-name-display').textContent = val;
    document.getElementById('topbar-sub').textContent = val;
  });
}

function editStartDate() {
  const current = state.settings.startDate || 'May 7, 2026';
  openTextInput('Program start date', 'Started', current, val => {
    if (!val) return;
    state.settings.startDate = val;
    saveState();
    document.getElementById('program-start-display').textContent = val;
  });
}

function confirmReset() {
  openConfirm({
    title: 'Reset data',
    message: 'Reset all your history? This cannot be undone.',
    confirmLabel: 'Reset',
    cancelLabel: 'Cancel',
    danger: true,
    onConfirm: () => {
      state.completions = {};
      state.streak = 0;
      saveState();
      renderToday();
      openConfirm({ title: 'Done', message: 'All data cleared.' });
    },
  });
}

// ═══════════════════════════════════════════════════════
//  EXERCISE EDITOR
// ═══════════════════════════════════════════════════════
function renderExercisesInSettings() {
  const container = document.getElementById('settings-exercises-list');
  if (!container) return;
  const customIds  = new Set((state.customExercises || []).map(e => e.id));
  const hidden     = new Set(state.hiddenExercises || []);
  const builtInIds = new Set(EXERCISES.map(e => e.id));

  // Active exercises (visible in Today view)
  const activeExercises = getAllExercises();
  const activeHtml = activeExercises.map((ex, idx) => {
    const isCustom  = customIds.has(ex.id);
    const removeBtn = isCustom
      ? `<button class="settings-ex-btn settings-ex-delete" onclick="deleteCustomExercise('${ex.id}')" aria-label="Delete">🗑️</button>`
      : `<button class="settings-ex-txt-btn" onclick="hideExercise('${ex.id}')">Remove</button>`;
    const upDisabled   = idx === 0 ? 'disabled' : '';
    const downDisabled = idx === activeExercises.length - 1 ? 'disabled' : '';
    return `
      <div class="settings-ex-row">
        <span class="settings-ex-icon">${ex.icon}</span>
        <div class="settings-ex-info">
          <div class="settings-ex-name">${ex.name}</div>
          <div class="settings-ex-meta">${exerciseMeta(ex)}</div>
        </div>
        <div class="settings-ex-actions">
          <button class="settings-ex-btn" onclick="moveExercise('${ex.id}',-1)" aria-label="Move up" ${upDisabled}>↑</button>
          <button class="settings-ex-btn" onclick="moveExercise('${ex.id}',1)" aria-label="Move down" ${downDisabled}>↓</button>
          <button class="settings-ex-btn" onclick="openExerciseEditor('${ex.id}')" aria-label="Edit">✏️</button>
          <button class="settings-ex-btn" onclick="duplicateExercise('${ex.id}')" aria-label="Duplicate">⎘</button>
          ${removeBtn}
        </div>
      </div>`;
  }).join('');

  // Hidden (built-in) exercises — shown so user can restore them
  const hiddenBuiltIns = EXERCISES.filter(ex => hidden.has(ex.id));
  const hiddenHtml = hiddenBuiltIns.length ? `
    <div class="settings-ex-hidden-header">Removed from program</div>
    ${hiddenBuiltIns.map(ex => `
      <div class="settings-ex-row settings-ex-row--hidden">
        <span class="settings-ex-icon" style="opacity:0.4">${ex.icon}</span>
        <div class="settings-ex-info">
          <div class="settings-ex-name" style="opacity:0.5">${ex.name}</div>
        </div>
        <button class="settings-ex-txt-btn" onclick="restoreExercise('${ex.id}')">Restore</button>
      </div>`).join('')}
  ` : '';

  container.innerHTML = activeHtml + hiddenHtml;
}

function hideExercise(id) {
  openConfirm({
    title: 'Remove exercise',
    message: 'Remove this exercise from your program? You can restore it any time in Settings.',
    confirmLabel: 'Remove',
    cancelLabel: 'Cancel',
    danger: true,
    onConfirm: () => {
      state.hiddenExercises = [...new Set([...(state.hiddenExercises || []), id])];
      saveState();
      renderToday();
      renderExercisesInSettings();
    },
  });
}

function restoreExercise(id) {
  state.hiddenExercises = (state.hiddenExercises || []).filter(h => h !== id);
  saveState();
  renderToday();
  renderExercisesInSettings();
}

function moveExercise(id, dir) {
  const all = getAllExercises();
  const ids = all.map(e => e.id);
  const i = ids.indexOf(id);
  if (i === -1) return;
  const j = i + dir;
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  state.exerciseOrder = ids;
  saveState();
  renderExercisesInSettings();
  renderToday();
}

let _editingExId = null;
let _editorFreq = 'daily';
let _editorMode = 'manual';

function setEditorFreq(freq) {
  _editorFreq = freq;
  document.getElementById('freq-daily').classList.toggle('active', freq === 'daily');
  document.getElementById('freq-weekly').classList.toggle('active', freq === 'weekly');
  document.getElementById('editor-sessions-label').textContent = freq === 'weekly' ? 'Sessions / visit' : 'Sessions / day';
  document.getElementById('editor-weekly-target-field').style.display = freq === 'weekly' ? '' : 'none';
}

function setEditorMode(mode) {
  _editorMode = mode;
  ['manual','session-timer','reps'].forEach(m =>
    document.getElementById('mode-' + m).classList.toggle('active', m === mode)
  );
  document.getElementById('editor-session-timer-fields').style.display = mode === 'session-timer' ? 'flex' : 'none';
  document.getElementById('editor-reps-fields').style.display = mode === 'reps' ? 'block' : 'none';
}

function toggleEditorRepTimer() {
  const btn = document.getElementById('editor-rep-timer-toggle');
  const on = btn.classList.toggle('on');
  document.getElementById('editor-rep-timer-secs-row').style.display = on ? 'flex' : 'none';
}

function duplicateExercise(id) {
  const ex = getEx(id);
  if (!ex) return;
  _duplicateSource = ex;
  openExerciseEditor(null);
  document.getElementById('editor-heading').textContent = 'Duplicate Exercise';
  document.getElementById('editor-icon').value     = ex.icon;
  document.getElementById('editor-name').value     = ex.name + ' (copy)';
  document.getElementById('editor-reps').value     = ex.reps || '';
  document.getElementById('editor-desc').value     = ex.desc || '';
  document.getElementById('editor-category').value = ex.category || 'strength';
  setEditorFreq(ex.weekly ? 'weekly' : 'daily');
  document.getElementById('editor-sessions').value      = ex.sessions || 1;
  document.getElementById('editor-weekly-target').value = ex.weeklyTarget || 3;
  setEditorMode(ex.mode || 'manual');
  document.getElementById('editor-timer-mins').value = ex.sessionTimerSecs ? Math.floor(ex.sessionTimerSecs / 60) : 0;
  document.getElementById('editor-timer-secs').value = ex.sessionTimerSecs ? ex.sessionTimerSecs % 60 : 30;
  document.getElementById('editor-reps-per-session').value = ex.repsPerSession || 3;
  const repTimerOn = !!(ex.repTimerSecs);
  document.getElementById('editor-rep-timer-toggle').classList.toggle('on', repTimerOn);
  document.getElementById('editor-rep-timer-secs-row').style.display = repTimerOn ? 'flex' : 'none';
  document.getElementById('editor-rep-timer-secs').value = ex.repTimerSecs || 15;
}

let _duplicateSource = null;

function openExerciseEditor(id) {
  _editingExId = id || null;
  _duplicateSource = null;
  const ex = id ? getEx(id) : null;
  const customIds = new Set((state.customExercises || []).map(e => e.id));

  document.getElementById('editor-heading').textContent = id ? 'Edit Exercise' : 'New Exercise';
  document.getElementById('editor-icon').value     = ex ? ex.icon         : '💪';
  document.getElementById('editor-name').value     = ex ? ex.name         : '';
  document.getElementById('editor-reps').value     = ex ? (ex.reps || '') : '';
  document.getElementById('editor-desc').value     = ex ? (ex.desc || '') : '';
  document.getElementById('editor-category').value = ex ? (ex.category || 'strength') : 'strength';
  document.getElementById('editor-delete-btn').style.display = (id && customIds.has(id)) ? '' : 'none';

  // Frequency
  setEditorFreq(ex?.weekly ? 'weekly' : 'daily');
  document.getElementById('editor-sessions').value      = ex ? (ex.sessions || 1) : 1;
  document.getElementById('editor-weekly-target').value = ex ? (ex.weeklyTarget || 3) : 3;

  // Completion mode
  const mode = ex?.mode || 'manual';
  setEditorMode(mode);

  // Session timer values
  document.getElementById('editor-timer-mins').value = ex?.sessionTimerSecs ? Math.floor(ex.sessionTimerSecs / 60) : 0;
  document.getElementById('editor-timer-secs').value = ex?.sessionTimerSecs ? ex.sessionTimerSecs % 60 : 30;

  // Rep counter values
  document.getElementById('editor-reps-per-session').value = ex?.repsPerSession || 3;
  const repTimerOn = !!(ex?.repTimerSecs);
  document.getElementById('editor-rep-timer-toggle').classList.toggle('on', repTimerOn);
  document.getElementById('editor-rep-timer-secs-row').style.display = repTimerOn ? 'flex' : 'none';
  document.getElementById('editor-rep-timer-secs').value = ex?.repTimerSecs || 15;

  document.getElementById('editor-backdrop').classList.add('open');
}

function closeExerciseEditor() {
  document.getElementById('editor-backdrop').classList.remove('open');
}

function saveExerciseEdit() {
  const icon     = document.getElementById('editor-icon').value.trim() || '💪';
  const name     = document.getElementById('editor-name').value.trim();
  const sessions = Math.max(1, Math.min(10, parseInt(document.getElementById('editor-sessions').value) || 1));
  const reps     = document.getElementById('editor-reps').value.trim();
  const desc     = document.getElementById('editor-desc').value.trim();
  const category = document.getElementById('editor-category').value;
  const weekly   = _editorFreq === 'weekly';
  const weeklyTarget = weekly ? Math.max(1, Math.min(7, parseInt(document.getElementById('editor-weekly-target').value) || 3)) : null;
  const mode     = _editorMode;

  // Session timer
  const tMins           = parseInt(document.getElementById('editor-timer-mins').value) || 0;
  const tSecs           = parseInt(document.getElementById('editor-timer-secs').value) || 0;
  const sessionTimerSecs = mode === 'session-timer' ? Math.max(1, tMins * 60 + tSecs) : null;

  // Rep counter
  const repsPerSession = mode === 'reps' ? Math.max(1, parseInt(document.getElementById('editor-reps-per-session').value) || 3) : null;
  const repTimerOn     = mode === 'reps' && document.getElementById('editor-rep-timer-toggle').classList.contains('on');
  const repTimerSecs   = repTimerOn ? Math.max(1, parseInt(document.getElementById('editor-rep-timer-secs').value) || 15) : null;

  if (!name) { document.getElementById('editor-name').focus(); return; }

  const freq = weekly
    ? `${weeklyTarget}× weekly`
    : (sessions > 1 ? `${sessions}× daily` : 'Daily');

  const customIds = new Set((state.customExercises || []).map(e => e.id));

  if (!_editingExId) {
    state.customExercises = [...(state.customExercises || []), {
      id: 'custom-' + Date.now(),
      name, icon, sessions, reps, desc, category,
      weekly, weeklyTarget, freq, mode, sessionTimerSecs, repsPerSession, repTimerSecs,
    }];
  } else if (customIds.has(_editingExId)) {
    state.customExercises = state.customExercises.map(ex =>
      ex.id === _editingExId
        ? { ...ex, name, icon, sessions, reps, desc, category, weekly, weeklyTarget, freq, mode, sessionTimerSecs, repsPerSession, repTimerSecs }
        : ex
    );
  } else {
    state.exerciseEdits = state.exerciseEdits || {};
    state.exerciseEdits[_editingExId] = { name, icon, sessions, reps, desc, freq, weekly, weeklyTarget, mode, sessionTimerSecs, repsPerSession, repTimerSecs };
  }

  saveState();
  renderToday();
  renderExercisesInSettings();
  closeExerciseEditor();
}

function deleteCustomExercise(id) {
  openConfirm({
    title: 'Delete exercise',
    message: 'Delete this exercise? Its history will remain.',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    danger: true,
    onConfirm: () => {
      state.customExercises = (state.customExercises || []).filter(ex => ex.id !== id);
      saveState();
      renderToday();
      renderExercisesInSettings();
      closeExerciseEditor();
    },
  });
}

// ═══════════════════════════════════════════════════════
//  DATA EXPORT
// ═══════════════════════════════════════════════════════
function exportData() {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `physioo-export-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        mergeImportedState(JSON.parse(ev.target.result));
      } catch(_) {
        openConfirm({ title: 'Import failed', message: 'Could not read file — make sure it\'s a valid Physioo export.' });
      }
    };
    reader.readAsText(file);
  };
  document.body.appendChild(input);
  input.click();
  document.body.removeChild(input);
}

function mergeImportedState(imported) {
  // Merge completions — keep the higher session count per exercise/date
  for (const [dateKey, dayData] of Object.entries(imported.completions || {})) {
    if (!state.completions[dateKey]) state.completions[dateKey] = {};
    for (const [exId, count] of Object.entries(dayData)) {
      state.completions[dateKey][exId] = Math.max(
        state.completions[dateKey][exId] || 0, count
      );
    }
  }

  // Merge pain levels — keep existing, add missing
  const importedPain = imported.painLevels || {};
  if (!state.painLevels) state.painLevels = {};
  for (const [dateKey, dayData] of Object.entries(importedPain)) {
    if (!state.painLevels[dateKey]) state.painLevels[dateKey] = {};
    for (const [exId, level] of Object.entries(dayData)) {
      if (!state.painLevels[dateKey][exId]) state.painLevels[dateKey][exId] = level;
    }
  }

  // Merge custom exercises — add any with IDs not already present
  const existingIds = new Set((state.customExercises || []).map(e => e.id));
  for (const ex of (imported.customExercises || [])) {
    if (!existingIds.has(ex.id)) {
      state.customExercises.push(ex);
      existingIds.add(ex.id);
    }
  }

  // Merge built-in exercise overrides — add imported edits for IDs not already overridden locally
  const importedEdits = imported.exerciseEdits || {};
  if (!state.exerciseEdits) state.exerciseEdits = {};
  for (const [id, edit] of Object.entries(importedEdits)) {
    if (!state.exerciseEdits[id]) state.exerciseEdits[id] = edit;
  }

  // Merge hidden exercises — union of both sets
  const hiddenSet = new Set([...(state.hiddenExercises || []), ...(imported.hiddenExercises || [])]);
  state.hiddenExercises = [...hiddenSet];

  // Adopt imported exercise order only when the current state has none
  if (!(state.exerciseOrder || []).length && (imported.exerciseOrder || []).length) {
    state.exerciseOrder = imported.exerciseOrder;
  }

  saveState();
  updateWeekBadge();
  renderToday();
  openConfirm({ title: 'Import complete', message: 'Existing entries were preserved.' });
}

// ═══════════════════════════════════════════════════════
//  NOTIFICATIONS
// ═══════════════════════════════════════════════════════
async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    document.getElementById('notif-info').textContent = 'Notifications not supported. Try Chrome on Android.';
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    document.getElementById('notif-info').textContent = '✅ Notifications enabled! You\'ll get reminders at your chosen times.';
    scheduleNotifications();
  } else {
    document.getElementById('notif-info').textContent = 'Notifications denied. Enable them in Android settings for this site.';
  }
}

function scheduleNotifications() {
  if (!state.settings.daily || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then(sw => {
    sw.active?.postMessage({
      type: 'SCHEDULE_NOTIFICATIONS',
      morning: state.settings.morningTime,
      midday:  state.settings.middayTime,
      evening: state.settings.eveningTime
    });
  });
}


// ═══════════════════════════════════════════════════════
//  PWA INSTALL
// ═══════════════════════════════════════════════════════
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById('install-banner').style.display = 'flex';
});

window.addEventListener('appinstalled', () => {
  document.getElementById('install-banner').style.display = 'none';
  deferredPrompt = null;
});

function triggerInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(r => {
    if (r.outcome === 'accepted') document.getElementById('install-banner').style.display = 'none';
    deferredPrompt = null;
  });
}

// Re-acquire wake lock when the page becomes visible again (OS releases it on screen-off)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' &&
      document.getElementById('modal-backdrop').classList.contains('open')) {
    acquireWakeLock();
  }
});

// ═══════════════════════════════════════════════════════
//  SERVICE WORKER
// ═══════════════════════════════════════════════════════
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// ═══════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════
loadState();
updateWeekBadge();
renderToday();
loadSettingsUI();
