import { sfx } from './audio/sfx.js';
import { CATEGORY_LABELS, QUESTIONS_DB, generateExamDeck } from './data/questionsDb.js';
import { getSignCanvas } from './three/textures.js';
import { DrivingWorld } from './three/world.js';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toFa(value) {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

const STORAGE_KEY = 'aeenran_last_result_v1';

// ارجاع به عناصر رابط کاربری
const els = {
  canvasContainer: document.getElementById('canvas-container'),
  webglFallback: document.getElementById('webgl-fallback'),
  hudTop: document.getElementById('hud-top'),
  hudModeLabel: document.getElementById('hud-mode-label'),
  hudProgress: document.getElementById('hud-progress'),
  hudCorrect: document.getElementById('hud-correct'),
  hudWrong: document.getElementById('hud-wrong'),
  hudSpeed: document.getElementById('hud-speed'),
  btnMute: document.getElementById('btn-mute'),
  iconSound: document.getElementById('icon-sound'),
  junctionPreviewCard: document.getElementById('junction-preview-card'),
  jpTitle: document.getElementById('jp-title'),
  junctionPreviewCanvas: document.getElementById('junction-preview-canvas'),
  drivingBar: document.getElementById('driving-bar'),
  drivingStatusText: document.getElementById('driving-status-text'),
  btnBoost: document.getElementById('btn-boost'),
  btnSteerLeft: document.getElementById('btn-steer-left'),
  btnSteerRight: document.getElementById('btn-steer-right'),
  quizDock: document.getElementById('quiz-dock'),
  qCategory: document.getElementById('q-category'),
  qNumber: document.getElementById('q-number'),
  qPassHint: document.getElementById('q-pass-hint'),
  qSignWrap: document.getElementById('q-sign-wrap'),
  qSignPreview: document.getElementById('q-sign-preview'),
  qText: document.getElementById('q-text'),
  qOptions: document.getElementById('q-options'),
  qFeedback: document.getElementById('q-feedback'),
  feedbackVerdict: document.getElementById('feedback-verdict'),
  feedbackExplanation: document.getElementById('feedback-explanation'),
  btnNext: document.getElementById('btn-next'),
  btnToggleCam: document.getElementById('btn-toggle-cam'),
  menuOverlay: document.getElementById('menu-overlay'),
  dbCountLabel: document.getElementById('db-count-label'),
  btnStartOfficial: document.getElementById('btn-start-official'),
  btnStartPractice: document.getElementById('btn-start-practice'),
  btnRender3d: document.getElementById('btn-render-3d'),
  btnRender2d: document.getElementById('btn-render-2d'),
  selectCategory: document.getElementById('select-category'),
  menuHistory: document.getElementById('menu-history'),
  lastScoreText: document.getElementById('last-score-text'),
  resultsOverlay: document.getElementById('results-overlay'),
  resVerdictTag: document.getElementById('res-verdict-tag'),
  resTitle: document.getElementById('res-title'),
  resSubtitle: document.getElementById('res-subtitle'),
  resScore: document.getElementById('res-score'),
  resCorrect: document.getElementById('res-correct'),
  resWrong: document.getElementById('res-wrong'),
  resPercent: document.getElementById('res-percent'),
  reviewHeading: document.getElementById('review-heading'),
  reviewList: document.getElementById('review-list'),
  btnRetry: document.getElementById('btn-retry'),
  btnBackMenu: document.getElementById('btn-back-menu'),
};

const state = {
  mode: 'official', // 'official' | 'practice'
  categoryFilter: 'all',
  deck: [],
  currentIndex: 0,
  correctCount: 0,
  wrongCount: 0,
  answeredCurrent: false,
  mistakes: [],
  muted: false,
  renderMode: '3d', // '3d' | '2d'
  phase: 'menu', // 'menu' | 'driving' | 'question' | 'feedback' | 'results'
};

els.dbCountLabel.textContent = `${toFa(QUESTIONS_DB.length)} سوال استاندارد`;

function loadLastHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.correct === 'number' && typeof data.total === 'number') {
      const verdict = data.passed ? 'قبول' : 'مردود';
      els.lastScoreText.textContent = `${toFa(data.correct)} از ${toFa(data.total)} (${verdict})`;
      els.lastScoreText.className = `tabular ${data.passed ? 'text-ok' : 'text-err'}`;
      els.menuHistory.classList.remove('hidden');
    }
  } catch {
    // نادیده گرفتن خطای دسترسی حافظه مرورگر
  }
}

function saveLastHistory(correct, total, passed) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ correct, total, passed }));
    loadLastHistory();
  } catch {
    // نادیده گرفتن
  }
}

const world = new DrivingWorld(els.canvasContainer, {
  onWebGLError: () => {
    els.webglFallback.classList.remove('hidden');
  },
  onSpeedChange: (kmh) => {
    els.hudSpeed.innerHTML = `${kmh} <small>km/h</small>`;
  },
  onReachQuestion: (idx) => {
    openQuestion(idx);
  },
  onHardBrake: () => {
    sfx.playBrake();
  },
  onFrameUpdate: (elapsed) => {
    if (!els.junctionPreviewCard.classList.contains('hidden')) {
      world.renderJunctionPreview(els.junctionPreviewCanvas, elapsed);
    }
  },
  onRouteFinished: () => {
    showResults();
  },
});

function syncRenderModeUI() {
  const webglOk = world.isWebGLAvailable();
  if (!webglOk && state.renderMode === '3d') {
    state.renderMode = '2d';
  }
  if (!webglOk) {
    els.btnRender3d.disabled = true;
    els.btnRender3d.title = 'مرورگر شما از WebGL2 پشتیبانی نمی‌کند';
  }
  const is3d = state.renderMode === '3d';
  els.btnRender3d.classList.toggle('is-active', is3d);
  els.btnRender3d.setAttribute('aria-pressed', String(is3d));
  els.btnRender2d.classList.toggle('is-active', !is3d);
  els.btnRender2d.setAttribute('aria-pressed', String(!is3d));
}

function setRenderMode(mode) {
  if (mode === '3d' && !world.isWebGLAvailable()) {
    state.renderMode = '2d';
  } else {
    state.renderMode = mode;
  }
  world.setRenderMode(state.renderMode);
  syncRenderModeUI();
}

syncRenderModeUI();

function updateHud() {
  const total = state.deck.length || 30;
  const shownNum = Math.min(state.currentIndex + 1, total);
  els.hudProgress.textContent = `${toFa(shownNum)} / ${toFa(total)}`;
  els.hudCorrect.textContent = toFa(state.correctCount);
  els.hudWrong.textContent = toFa(state.wrongCount);
  els.hudModeLabel.textContent =
    state.mode === 'official' ? 'آزمون اصلی ۳۰ سوالی' : 'تمرین سریع ۱۰ سوالی';
}

function startExam(mode) {
  state.mode = mode;
  state.categoryFilter = els.selectCategory.value || 'all';
  state.deck = generateExamDeck(mode, state.categoryFilter);
  state.currentIndex = 0;
  state.correctCount = 0;
  state.wrongCount = 0;
  state.answeredCurrent = false;
  state.mistakes = [];
  state.phase = 'driving';

  els.menuOverlay.classList.add('hidden');
  els.resultsOverlay.classList.add('hidden');
  els.quizDock.classList.add('hidden');
  els.junctionPreviewCard.classList.add('hidden');
  els.hudTop.classList.remove('hidden');
  els.drivingBar.classList.remove('hidden');
  els.drivingStatusText.textContent = `در حال رانندگی به سمت سوال ${toFa(1)} از ${toFa(state.deck.length)}...`;

  updateHud();
  world.setRenderMode(state.renderMode);
  world.loadExamRoute(state.deck);
}

function openQuestion(idx) {
  state.currentIndex = idx;
  state.answeredCurrent = false;
  state.phase = 'question';

  const q = state.deck[idx];
  const total = state.deck.length;
  const passThreshold = state.mode === 'official' ? 27 : Math.ceil(total * 0.9);

  sfx.playEncounter();
  updateHud();

  els.drivingBar.classList.add('hidden');
  els.qFeedback.classList.add('hidden');
  els.quizDock.classList.remove('hidden');

  els.qCategory.textContent = CATEGORY_LABELS[q.category] || 'آیین‌نامه';
  els.qNumber.textContent = `سوال ${toFa(idx + 1)} از ${toFa(total)}`;
  els.qPassHint.textContent = `حد نصاب: ${toFa(passThreshold)} از ${toFa(total)}`;
  els.qText.textContent = q.question;

  if (q.scenarioType === 'sign' && q.sceneConfig?.signKey) {
    const srcCanvas = getSignCanvas(q.sceneConfig.signKey);
    const ctx = els.qSignPreview.getContext('2d');
    ctx.clearRect(0, 0, els.qSignPreview.width, els.qSignPreview.height);
    if (srcCanvas) {
      ctx.drawImage(srcCanvas, 0, 0, els.qSignPreview.width, els.qSignPreview.height);
    }
    els.qSignWrap.classList.remove('hidden');
  } else {
    els.qSignWrap.classList.add('hidden');
  }

  const showPreview =
    q.scenarioType === 'intersection' ||
    q.scenarioType === 'roundabout' ||
    q.scenarioType === 'traffic_light';
  if (showPreview) {
    els.jpTitle.textContent =
      q.scenarioType === 'roundabout'
        ? 'نمای بالا از میدان'
        : q.scenarioType === 'traffic_light'
          ? 'نمای بالا از تقاطع چراغ‌دار'
          : q.sceneConfig?.tram
            ? 'نمای بالا از تقاطع ریل'
            : 'نمای بالا از تقاطع';
    els.junctionPreviewCard.classList.remove('hidden');
    world.renderJunctionPreview(els.junctionPreviewCanvas, 0);
  } else {
    els.junctionPreviewCard.classList.add('hidden');
  }

  els.qOptions.innerHTML = '';
  q.options.forEach((optText, optIdx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');

    const numSpan = document.createElement('span');
    numSpan.className = 'option-num tabular';
    numSpan.textContent = toFa(optIdx + 1);

    const textSpan = document.createElement('span');
    textSpan.className = 'option-text';
    textSpan.textContent = optText;

    const stateSpan = document.createElement('span');
    stateSpan.className = 'option-state';

    btn.append(numSpan, textSpan, stateSpan);
    btn.addEventListener('click', () => handleAnswer(optIdx));
    els.qOptions.appendChild(btn);
  });
}

function handleAnswer(selectedIdx) {
  if (state.answeredCurrent || state.phase !== 'question') return;
  state.answeredCurrent = true;
  state.phase = 'feedback';

  const q = state.deck[state.currentIndex];
  const isCorrect = selectedIdx === q.correctIndex;

  if (isCorrect) {
    state.correctCount += 1;
    sfx.playCorrect();
  } else {
    state.wrongCount += 1;
    sfx.playWrong();
    state.mistakes.push({
      question: q.question,
      chosen: q.options[selectedIdx],
      correct: q.options[q.correctIndex],
      explanation: q.explanation,
    });
  }

  updateHud();

  const optionButtons = els.qOptions.querySelectorAll('.option-btn');
  optionButtons.forEach((btn, idx) => {
    btn.disabled = true;
    const stateBadge = btn.querySelector('.option-state');
    if (idx === q.correctIndex) {
      btn.classList.add('is-correct');
      btn.setAttribute('aria-checked', idx === selectedIdx ? 'true' : 'false');
      stateBadge.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg><span>صحیح</span>';
    } else if (idx === selectedIdx && !isCorrect) {
      btn.classList.add('is-wrong');
      btn.setAttribute('aria-checked', 'true');
      stateBadge.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg><span>انتخاب شما</span>';
    } else {
      btn.classList.add('is-dimmed');
    }
  });

  els.feedbackVerdict.textContent = isCorrect
    ? 'پاسخ صحیح است'
    : `پاسخ نادرست — گزینه ${toFa(q.correctIndex + 1)} صحیح است`;
  els.feedbackVerdict.className = `feedback-verdict ${isCorrect ? 'text-ok' : 'text-err'}`;
  els.feedbackExplanation.textContent = q.explanation;

  const isLast = state.currentIndex >= state.deck.length - 1;
  els.btnNext.textContent = isLast ? 'مشاهده کارنامه آزمون' : 'ادامه رانندگی';
  els.qFeedback.classList.remove('hidden');
}

function continueDriving() {
  if (state.phase !== 'feedback') return;

  if (state.currentIndex >= state.deck.length - 1) {
    showResults();
    return;
  }

  state.phase = 'driving';
  els.quizDock.classList.add('hidden');
  els.junctionPreviewCard.classList.add('hidden');
  els.drivingBar.classList.remove('hidden');
  els.drivingStatusText.textContent = `در حال رانندگی به سمت سوال ${toFa(state.currentIndex + 2)} از ${toFa(state.deck.length)}...`;
  world.resumeAfterAnswer();
}

function showResults() {
  state.phase = 'results';
  world.showResultsMode();

  const total = state.deck.length;
  const passThreshold = state.mode === 'official' ? 27 : Math.ceil(total * 0.9);
  const passed = state.correctCount >= passThreshold;
  const percent = Math.round((state.correctCount / total) * 100);

  if (passed) sfx.playPass();
  saveLastHistory(state.correctCount, total, passed);

  els.hudTop.classList.add('hidden');
  els.junctionPreviewCard.classList.add('hidden');
  els.drivingBar.classList.add('hidden');
  els.quizDock.classList.add('hidden');
  els.resultsOverlay.classList.remove('hidden');

  els.resVerdictTag.textContent = passed ? 'وضعیت نهایی: قبول' : 'وضعیت نهایی: مردود';
  els.resVerdictTag.className = `res-verdict ${passed ? 'text-ok' : 'text-err'}`;
  els.resTitle.textContent = passed
    ? 'تبریک! در آزمون آیین‌نامه قبول شدید'
    : 'نیاز به تمرین بیشتر دارید';
  els.resSubtitle.textContent = passed
    ? `شما با کسب ${toFa(state.correctCount)} پاسخ صحیح از ${toFa(total)} سوال، حد نصاب قبولی (${toFa(passThreshold)}) را به دست آوردید.`
    : `برای قبولی در این آزمون حداقل به ${toFa(passThreshold)} پاسخ صحیح نیاز بود. اشتباهات خود را در زیر مرور کنید و آزمون تصادفی جدیدی بدهید.`;

  els.resScore.textContent = `${toFa(state.correctCount)} / ${toFa(total)}`;
  els.resCorrect.textContent = toFa(state.correctCount);
  els.resWrong.textContent = toFa(state.wrongCount);
  els.resPercent.textContent = `${toFa(percent)}٪`;

  els.reviewList.innerHTML = '';
  if (state.mistakes.length === 0) {
    els.reviewHeading.textContent = 'عملکرد بدون خطا';
    const emptyMsg = document.createElement('div');
    emptyMsg.className = 'review-item';
    emptyMsg.textContent = 'آفرین! به تمام سوالات این آزمون پاسخ صحیح دادید.';
    els.reviewList.appendChild(emptyMsg);
  } else {
    els.reviewHeading.textContent = `مرور اشتباهات (${toFa(state.mistakes.length)} مورد)`;
    state.mistakes.forEach((m, i) => {
      const item = document.createElement('div');
      item.className = 'review-item';

      const qEl = document.createElement('div');
      qEl.className = 'review-q';
      qEl.textContent = `${toFa(i + 1)}. ${m.question}`;

      const ansEl = document.createElement('div');
      ansEl.className = 'review-answers';
      ansEl.innerHTML = `
        <span class="text-err">انتخاب شما: ${m.chosen}</span>
        <span class="text-ok">پاسخ صحیح: ${m.correct}</span>
      `;

      const expEl = document.createElement('div');
      expEl.className = 'review-exp';
      expEl.textContent = m.explanation;

      item.append(qEl, ansEl, expEl);
      els.reviewList.appendChild(item);
    });
  }
}

function returnToMenu() {
  state.phase = 'menu';
  world.showMenuMode();
  els.hudTop.classList.add('hidden');
  els.junctionPreviewCard.classList.add('hidden');
  els.drivingBar.classList.add('hidden');
  els.quizDock.classList.add('hidden');
  els.resultsOverlay.classList.add('hidden');
  els.menuOverlay.classList.remove('hidden');
}

function toggleMute() {
  state.muted = !state.muted;
  sfx.setMuted(state.muted);
  els.btnMute.classList.toggle('is-muted', state.muted);
  els.btnMute.setAttribute('aria-pressed', String(state.muted));
}

// رویدادهای دکمه‌ها
els.btnRender3d.addEventListener('click', () => setRenderMode('3d'));
els.btnRender2d.addEventListener('click', () => setRenderMode('2d'));
els.btnStartOfficial.addEventListener('click', () => startExam('official'));
els.btnStartPractice.addEventListener('click', () => startExam('practice'));
els.btnNext.addEventListener('click', continueDriving);
els.btnToggleCam.addEventListener('click', () => world.toggleCameraAngle());
els.btnMute.addEventListener('click', toggleMute);
els.btnBackMenu.addEventListener('click', returnToMenu);
els.btnRetry.addEventListener('click', () => startExam(state.mode));

// کنترل‌های لمسی و ماوس برای رانندگی
function bindHoldControl(el, onDown, onUp) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    onDown();
  });
  const end = () => onUp();
  el.addEventListener('pointerup', end);
  el.addEventListener('pointerleave', end);
  el.addEventListener('pointercancel', end);
}

bindHoldControl(
  els.btnBoost,
  () => world.setBoost(true),
  () => world.setBoost(false),
);
bindHoldControl(
  els.btnSteerLeft,
  () => world.setSteer(1),
  () => world.setSteer(0),
);
bindHoldControl(
  els.btnSteerRight,
  () => world.setSteer(-1),
  () => world.setSteer(0),
);

// میانبرهای صفحه‌کلید
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') {
    toggleMute();
    return;
  }

  if (state.phase === 'driving') {
    if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      world.setBoost(true);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      world.setSteer(1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      world.setSteer(-1);
    }
  } else if (state.phase === 'question') {
    const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, '۱': 0, '۲': 1, '۳': 2, '۴': 3 };
    if (e.key in keyMap) {
      handleAnswer(keyMap[e.key]);
    }
  } else if (state.phase === 'feedback') {
    if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      continueDriving();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
    world.setBoost(false);
  } else if (
    e.key === 'ArrowLeft' ||
    e.key === 'a' ||
    e.key === 'A' ||
    e.key === 'ArrowRight' ||
    e.key === 'd' ||
    e.key === 'D'
  ) {
    world.setSteer(0);
  }
});

// جلوگیری از کپی، انتخاب متن و منوی راست‌کلیک برای حس اپلیکیشن اندروید
['contextmenu', 'copy', 'cut', 'selectstart', 'dragstart'].forEach((evt) => {
  document.addEventListener(evt, (e) => {
    e.preventDefault();
  });
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u'].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
});

// افکت موج لمسی (Material Ripple) روی دکمه‌ها
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!prefersReducedMotion) {
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target?.closest?.('button');
    if (!btn || btn.disabled) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'md-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 450);
  });
}

loadLastHistory();
