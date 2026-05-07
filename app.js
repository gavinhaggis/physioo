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
    timed: true,
    timerSecs: 1800,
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
    timed: false,
    timerSecs: null,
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
    timed: false,
    timerSecs: null,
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
    timed: true,
    timerSecs: 60,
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
    timed: false,
    timerSecs: null,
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
    timed: true,
    timerSecs: 45,
  }
];

// ═══════════════════════════════════════════════════════
//  STATE & STORAGE
//  version      — schema version, incremented with each breaking change
//  completions  — { 'YYYY-MM-DD': { 'exercise-id': sessionCount } }
//  customExercises — user-defined exercises (same shape as EXERCISES entries)
// ═══════════════════════════════════════════════════════
const STATE_VERSION = 4;

let state = {
  version: STATE_VERSION,
  completions: {},
  customExercises: [],
  exerciseEdits: {},
  hiddenExercises: [],
  settings: { daily: false, morningTime: '08:00', middayTime: '13:00', eveningTime: '19:00' },
  streak: 0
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
  return [...base, ...(state.customExercises || [])];
}

function getEx(id) { return getAllExercises().find(e => e.id === id); }

function getSessionsDone(id, dateKey) {
  return (state.completions[dateKey || todayKey()] || {})[id] || 0;
}

function isExerciseDone(id, dateKey) {
  const ex = getEx(id);
  return getSessionsDone(id, dateKey) >= ex.sessions;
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
  calcStreak();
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
  calcStreak();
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

function calcStreak() {
  const dailyExs = getAllExercises().filter(e => !e.weekly);
  if (!dailyExs.length) { state.streak = 0; document.getElementById('streak-num').textContent = 0; return; }
  let streak = 0;
  let d = new Date();
  // If today isn't complete yet, start counting from yesterday so the streak
  // reflects what the user has already maintained (not reset to 0 each morning)
  const todayStr = d.toISOString().split('T')[0];
  const todayDone = dailyExs.every(ex => (state.completions[todayStr]?.[ex.id] || 0) >= ex.sessions);
  if (!todayDone) d.setDate(d.getDate() - 1);
  while (true) {
    const key = d.toISOString().split('T')[0];
    const dayData = state.completions[key] || {};
    const allDone = dailyExs.every(ex => (dayData[ex.id] || 0) >= ex.sessions);
    if (allDone) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  state.streak = streak;
  document.getElementById('streak-num').textContent = streak;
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

  // Split into undone and done — done exercises go to a single pile at the bottom
  const done = ex => isExerciseDone(ex.id);
  const undoneDaily  = dailyExs.filter(ex => !done(ex));
  const undoneWeekly = weeklyExs.filter(ex => !done(ex));
  const doneAll      = allExs.filter(ex => done(ex));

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
  const done = isExerciseDone(ex.id);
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
    const weekDone = getWeeklyDone(ex.id);
    sessionFooter = `<div class="session-foot"><span class="weekly-badge">weekly</span><span class="session-text">${weekDone} of ${ex.weeklyTarget}× this week</span></div>`;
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
  const container = document.getElementById('history-list');
  container.innerHTML = '';
  const dailyExs = getAllExercises().filter(e => !e.weekly);

  const keys = Object.keys(state.completions)
    .filter(k => {
      const v = state.completions[k];
      return v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;
    })
    .sort().reverse();

  if (!keys.length) {
    container.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:40px 0;font-size:14px;">No history yet — complete your first session!</div>';
    return;
  }

  keys.slice(0, 30).forEach(dateKey => {
    const dayData = state.completions[dateKey] || {};
    const d = new Date(dateKey + 'T12:00:00');
    const label = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    const doneCount = dailyExs.filter(ex => (dayData[ex.id] || 0) >= ex.sessions).length;

    const div = document.createElement('div');
    div.className = 'history-day';
    div.innerHTML = `
      <div class="history-day-label">${label} — ${doneCount}/${dailyExs.length} daily</div>
      <div class="history-pill-row">
        ${getAllExercises().map(ex => {
          const count = dayData[ex.id] || 0;
          const complete = count >= ex.sessions;
          const label = ex.sessions > 1
            ? `${ex.icon} ${ex.name} <span style="opacity:0.7">${count}/${ex.sessions}</span>`
            : `${ex.icon} ${ex.name}`;
          return `<div class="history-pill ${complete ? 'done' : ''}">${label}</div>`;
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
let timerInterval = null;
let timerRunning = false;
let timerRemaining = 0;

function openModal(id) {
  const ex = getEx(id);
  currentExId = id;
  stopTimer();

  document.getElementById('modal-title').textContent = ex.name;
  document.getElementById('modal-icon').textContent = ex.icon;
  document.getElementById('modal-desc').textContent = ex.desc;
  document.getElementById('modal-reps').textContent = ex.reps;
  document.getElementById('modal-freq').textContent = ex.freq;

  // Session tracker
  const tracker = document.getElementById('session-tracker');
  tracker.style.display = ex.sessions > 1 ? 'block' : 'none';
  if (ex.sessions > 1) updateModalSessionUI();

  // Timer
  const timerSection = document.getElementById('timer-section');
  if (ex.timed) {
    timerSection.style.display = 'block';
    timerRemaining = ex.timerSecs;
    updateTimerDisplay(ex.timerSecs, ex.timerSecs);
    document.getElementById('timer-start-btn').textContent = '▶ Start';
    document.getElementById('timer-start-btn').classList.remove('active');
    document.getElementById('timer-reset-btn').style.display = 'none';
    // Label: show "remaining" for long timers, "seconds" for short
    document.getElementById('timer-lbl').textContent = ex.timerSecs >= 60 ? 'remaining' : 'seconds';
  } else {
    timerSection.style.display = 'none';
  }

  updateModalDoneBtn();
  document.getElementById('modal-backdrop').classList.add('open');
}

function updateModalSessionUI() {
  if (!currentExId) return;
  const ex = getEx(currentExId);
  const done = getSessionsDone(currentExId);
  const allDone = done >= ex.sessions;

  document.getElementById('session-slots').innerHTML = Array.from({ length: ex.sessions }, (_, i) => `
    <div class="session-slot ${i < done ? 'done' : ''}">
      <div class="session-slot-circle">${i < done ? '✓' : i + 1}</div>
      <div class="session-slot-label">Set ${i + 1}</div>
    </div>
  `).join('');

  const progressEl = document.getElementById('session-progress-text');
  if (allDone) {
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
  const ex = getEx(currentExId);
  const done = getSessionsDone(currentExId);
  const allDone = isExerciseDone(currentExId);
  const btn = document.getElementById('done-exercise-btn');

  if (ex.sessions === 1) {
    if (allDone) {
      btn.textContent = '↩ Mark as Not Done';
      btn.className = 'done-exercise-btn undone';
    } else {
      btn.textContent = '✓  Mark as Done';
      btn.className = 'done-exercise-btn';
    }
  } else {
    if (allDone) {
      btn.textContent = `✅ All ${ex.sessions} sessions complete`;
      btn.className = 'done-exercise-btn complete';
    } else {
      btn.textContent = `✓  Log Session ${done + 1} of ${ex.sessions}`;
      btn.className = 'done-exercise-btn';
    }
  }
}

function closeModal(e) {
  if (e.target === document.getElementById('modal-backdrop')) closeModalDirect();
}

function closeModalDirect() {
  stopTimer();
  document.getElementById('modal-backdrop').classList.remove('open');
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
  if (!ex?.timerSecs) return;
  timerRunning = true;
  const btn = document.getElementById('timer-start-btn');
  const resetBtn = document.getElementById('timer-reset-btn');
  btn.textContent = '⏸ Pause';
  btn.classList.add('active');
  resetBtn.style.display = 'flex';

  timerInterval = setInterval(() => {
    timerRemaining--;
    updateTimerDisplay(timerRemaining, ex.timerSecs);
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
        // More sessions remain — show brief "done" flash then auto-reset for next
        btn.textContent = '✓ Session done!';
        btn.classList.remove('active');
        setTimeout(() => {
          timerRemaining = ex.timerSecs;
          updateTimerDisplay(timerRemaining, ex.timerSecs);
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
    btn.textContent = (ex && timerRemaining < ex.timerSecs) ? '▶ Resume' : '▶ Start';
    btn.classList.remove('active');
  }
}

function resetTimer() {
  const ex = getEx(currentExId);
  if (!ex?.timed) return;
  stopTimer();
  timerRunning = false;
  clearInterval(timerInterval);
  timerRemaining = ex.timerSecs;
  updateTimerDisplay(timerRemaining, ex.timerSecs);
  const btn = document.getElementById('timer-start-btn');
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
  updateSettingsUI();
  renderExercisesInSettings();
}

function confirmReset() {
  if (confirm('Reset all your history and streak? This cannot be undone.')) {
    state.completions = {};
    state.streak = 0;
    saveState();
    renderToday();
    document.getElementById('streak-num').textContent = '0';
    alert('All data cleared.');
  }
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
  const activeHtml = getAllExercises().map(ex => {
    const isCustom   = customIds.has(ex.id);
    const isBuiltIn  = builtInIds.has(ex.id);
    const removeBtn  = isCustom
      ? `<button class="settings-ex-btn settings-ex-delete" onclick="deleteCustomExercise('${ex.id}')" aria-label="Delete">🗑️</button>`
      : `<button class="settings-ex-txt-btn" onclick="hideExercise('${ex.id}')">Remove</button>`;
    return `
      <div class="settings-ex-row">
        <span class="settings-ex-icon">${ex.icon}</span>
        <div class="settings-ex-info">
          <div class="settings-ex-name">${ex.name}</div>
          <div class="settings-ex-meta">${ex.sessions > 1 ? ex.sessions + '× per day' : 'Once daily'}${ex.weekly ? ' · Weekly' : ''}</div>
        </div>
        <div class="settings-ex-actions">
          <button class="settings-ex-btn" onclick="openExerciseEditor('${ex.id}')" aria-label="Edit">✏️</button>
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
  if (!confirm('Remove this exercise from your program? You can restore it any time in Settings.')) return;
  state.hiddenExercises = [...new Set([...(state.hiddenExercises || []), id])];
  saveState();
  renderToday();
  renderExercisesInSettings();
}

function restoreExercise(id) {
  state.hiddenExercises = (state.hiddenExercises || []).filter(h => h !== id);
  saveState();
  renderToday();
  renderExercisesInSettings();
}

let _editingExId = null;

function openExerciseEditor(id) {
  _editingExId = id || null;
  const ex = id ? getEx(id) : null;
  const customIds = new Set((state.customExercises || []).map(e => e.id));

  document.getElementById('editor-heading').textContent = id ? 'Edit Exercise' : 'New Exercise';
  document.getElementById('editor-icon').value     = ex ? ex.icon    : '💪';
  document.getElementById('editor-name').value     = ex ? ex.name    : '';
  document.getElementById('editor-sessions').value = ex ? ex.sessions : 1;
  document.getElementById('editor-reps').value     = ex ? (ex.reps || '') : '';
  document.getElementById('editor-desc').value     = ex ? (ex.desc || '') : '';
  document.getElementById('editor-category').value = ex ? (ex.category || 'strength') : 'strength';
  document.getElementById('editor-delete-btn').style.display = (id && customIds.has(id)) ? '' : 'none';

  const timedOn = ex ? !!ex.timed : false;
  document.getElementById('editor-timer-toggle').classList.toggle('on', timedOn);
  document.getElementById('editor-timer-duration').style.display = timedOn ? 'flex' : 'none';
  document.getElementById('editor-timer-mins').value = ex?.timerSecs ? Math.floor(ex.timerSecs / 60) : 0;
  document.getElementById('editor-timer-secs').value = ex?.timerSecs ? ex.timerSecs % 60 : 30;

  document.getElementById('editor-backdrop').classList.add('open');
}

function toggleEditorTimer() {
  const btn = document.getElementById('editor-timer-toggle');
  const on = btn.classList.toggle('on');
  document.getElementById('editor-timer-duration').style.display = on ? 'flex' : 'none';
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
  const timedOn  = document.getElementById('editor-timer-toggle').classList.contains('on');
  const tMins    = parseInt(document.getElementById('editor-timer-mins').value) || 0;
  const tSecs    = parseInt(document.getElementById('editor-timer-secs').value) || 0;
  const timerSecs = timedOn ? Math.max(1, tMins * 60 + tSecs) : null;
  const timed     = timedOn && timerSecs > 0;

  if (!name) { document.getElementById('editor-name').focus(); return; }

  const freq = sessions > 1 ? `${sessions}× daily` : 'Daily';
  const customIds = new Set((state.customExercises || []).map(e => e.id));

  if (!_editingExId) {
    state.customExercises = [...(state.customExercises || []), {
      id: 'custom-' + Date.now(),
      name, icon, sessions, reps, desc, category,
      weekly: false, freq, timed, timerSecs,
    }];
  } else if (customIds.has(_editingExId)) {
    state.customExercises = state.customExercises.map(ex =>
      ex.id === _editingExId
        ? { ...ex, name, icon, sessions, reps, desc, category, freq, timed, timerSecs }
        : ex
    );
  } else {
    state.exerciseEdits = state.exerciseEdits || {};
    state.exerciseEdits[_editingExId] = { name, icon, sessions, reps, desc, freq, timed, timerSecs };
  }

  saveState();
  renderToday();
  renderExercisesInSettings();
  closeExerciseEditor();
}

function deleteCustomExercise(id) {
  if (!confirm('Delete this exercise? Its history will remain.')) return;
  state.customExercises = (state.customExercises || []).filter(ex => ex.id !== id);
  saveState();
  renderToday();
  renderExercisesInSettings();
  closeExerciseEditor();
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

function showStreak() {
  const s = state.streak;
  if (s === 0) alert('Complete all daily exercises to start your streak! 🌱');
  else if (s === 1) alert('🔥 1-day streak! Great start — keep it going tomorrow!');
  else alert(`🔥 ${s}-day streak! You're crushing it — your knees are getting stronger!`);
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
calcStreak();
renderToday();
loadSettingsUI();
