// ══════════════════════════════════════
//  NERD MODE — engine.js
//  Tabs liberamente navigabili + code template con buchi cliccabili
// ══════════════════════════════════════

import {
  fmtStatevector, fmtProbs,
  singleQubitRY, probsFromSV
} from './statevector.js';
import { BlochAnimation } from './animations/bloch.js';
import { BellAnimation } from './animations/bell.js';
import { GroverAnimation } from './animations/grover.js';
import { ToffoliAnimation } from './animations/toffoli.js';
import { TeleportAnimation } from './animations/teleport.js';

const ANIMATION_REGISTRY = {
  bloch: BlochAnimation,
  bell: BellAnimation,
  grover: GroverAnimation,
  toffoli: ToffoliAnimation,
  teleport: TeleportAnimation,
};

const $ = (s) => document.querySelector(s);
const refs = {
  levelTag:       $('#level-tag'),
  levelTitle:     $('#level-title'),
  phaseSteps:     document.querySelectorAll('.phase-step'),
  phasePanels:    document.querySelectorAll('.phase-panel'),

  // Teoria
  theoryIntro:    $('#theory-intro'),
  theoryMatrixLabel: $('#theory-matrix-label'),
  theoryMatrix:   $('#theory-matrix'),
  theoryExpl:     $('#theory-explanation'),
  theoryPrimer:   $('#theory-primer'),
  theoryRefs:     $('#theory-refs'),

  // Quiz
  quizProgress:   $('#quiz-progress'),
  quizQuestionView: $('#quiz-question-view'),
  quizPrompt:     $('#quiz-prompt'),
  quizArea:       $('#quiz-area'),
  quizFeedback:   $('#quiz-feedback'),
  feedbackTitle:  $('#feedback-title'),
  feedbackBody:   $('#feedback-body'),
  btnQuizCheck:   $('#btn-quiz-check'),
  btnQuizNext:    $('#btn-quiz-next'),
  quizResult:     $('#quiz-result'),
  resultScore:    $('#result-score'),
  resultSub:      $('#result-sub'),
  btnQuizRetry:   $('#btn-quiz-retry'),

  // Codice
  task:           $('#task-text'),
  codeTemplate:   $('#code-template'),
  consoleBody:    $('#console-body'),
  btnRun:         $('#btn-run'),
  btnHint:        $('#btn-hint'),
  btnReset:       $('#btn-reset'),
  exerciseActions: $('#exercise-actions'),

  // Popup blank
  blankPopup:     $('#blank-popup'),
  popupPrompt:    $('#blank-popup-prompt'),
  popupOptions:   $('#blank-popup-options'),

  // Viz step
  vizPanel:       $('#viz-panel'),
  vizCanvas:      $('#viz-canvas'),
  vizStatus:      $('#viz-status'),
  vizStepLabel:   $('#viz-step-label'),
  readoutSv:      $('#readout-sv'),
  readoutProbs:   $('#readout-probs'),
  btnStepPrev:    $('#btn-step-prev'),
  btnStepNext:    $('#btn-step-next'),
  btnComplete:    $('#btn-complete'),

  // Modali
  btnSolution:    $('#btn-solution'),
  solutionModal:  $('#solution-modal'),
  solutionClose:  $('#solution-close'),
  solutionCode:   $('#solution-code'),
  completeOverlay: $('#complete-overlay'),
  completeSub:    $('#complete-sub'),
  completeFood:   $('#complete-food'),
  completeNext:   $('#complete-next'),

  // Pet
  petCorner:      document.querySelector('.pet-corner'),
  petSprite:      $('#pet-sprite'),
};

// ── State ──────────────────────────
const state = {
  level: null,
  phase: 1,
  anim: null,

  // Quiz
  quizIndex: 0,
  quizSelected: null,
  quizAnswered: false,
  quizScore: 0,

  // Codice: blankValues[name] = option index selezionato, null se non scelto
  blankValues: {},
  passed: false,
  hintsUsed: 0,

  // Step controller
  currentStepIdx: 0,

  // Popup
  popupOpenFor: null, // nome blank attualmente aperto
};

// ══════════════════════════════════════
// ── Boot
// ══════════════════════════════════════
(async function boot() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') || 'rotations';
  try {
    const level = await loadLevel(id);
    state.level = level;
    renderHeader(level);
    renderTheory(level);
    renderExerciseShell(level);
    renderCodeTemplate(level);
    setupEvents();
    gotoPhase(1);
  } catch (err) {
    console.error(err);
    alert(`Errore caricamento livello: ${err.message}`);
  }
})();

async function loadLevel(id) {
  const res = await fetch(`data/levels/${id}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ══════════════════════════════════════
// ── Phase navigation (liberamente cliccabili)
// ══════════════════════════════════════
function gotoPhase(n) {
  state.phase = n;
  refs.phasePanels.forEach(p => {
    p.hidden = Number(p.dataset.phase) !== n;
  });
  refs.phaseSteps.forEach(s => {
    s.classList.toggle('active', Number(s.dataset.phase) === n);
  });
  hidePopup();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (n === 2) startQuiz();
}

// ══════════════════════════════════════
// ── Fase 1: TEORIA
// ══════════════════════════════════════
function renderHeader(level) {
  document.title = `BLINK · Nerd Mode · ${level.title}`;
  refs.levelTag.textContent = `LVL ${String(level.order).padStart(2, '0')}`;
  refs.levelTitle.textContent = level.title;
}

function renderTheory(level) {
  refs.theoryIntro.innerHTML = mdInline(level.theory.intro);
  refs.theoryMatrixLabel.innerHTML = mdInline(level.theory.matrix_label || '');
  refs.theoryMatrix.textContent = '$$' + level.theory.matrix + '$$';
  refs.theoryExpl.innerHTML = mdInline(level.theory.explanation);

  refs.theoryPrimer.innerHTML = '';
  (level.theory.python_primer || []).forEach(item => {
    const wrap = document.createElement('div');
    wrap.className = 'primer-item';
    const code = document.createElement('div');
    code.className = 'primer-code';
    code.textContent = item.code;
    const expl = document.createElement('div');
    expl.className = 'primer-explain';
    expl.innerHTML = mdInline(item.explain);
    wrap.appendChild(code);
    wrap.appendChild(expl);
    refs.theoryPrimer.appendChild(wrap);
  });

  refs.theoryRefs.innerHTML = '';
  (level.theory.refs || []).forEach(r => {
    if (r.url) {
      const a = document.createElement('a');
      a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = r.label;
      refs.theoryRefs.appendChild(a);
    } else {
      const s = document.createElement('span');
      s.className = 'ref-static';
      s.textContent = r.label;
      refs.theoryRefs.appendChild(s);
    }
  });

  setTimeout(renderMath, 80);
}

function renderMath(scope) {
  if (!window.renderMathInElement) return;
  window.renderMathInElement(scope || document.body, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false }
    ],
    throwOnError: false
  });
}

// ══════════════════════════════════════
// ── Fase 2: QUIZ
// ══════════════════════════════════════
function startQuiz() {
  state.quizIndex = 0;
  state.quizScore = 0;
  refs.quizResult.hidden = true;
  refs.quizQuestionView.hidden = false;
  renderQuizQuestion();
}

function renderQuizQuestion() {
  const quiz = state.level.quiz;
  const q = quiz.questions[state.quizIndex];
  state.quizSelected = null;
  state.quizAnswered = false;

  refs.quizProgress.textContent = `${state.quizIndex + 1} / ${quiz.questions.length}`;
  refs.quizPrompt.innerHTML = mdInline(q.prompt);
  refs.quizArea.innerHTML = '';
  refs.quizFeedback.hidden = true;
  refs.btnQuizCheck.hidden = false;
  refs.btnQuizCheck.disabled = true;
  refs.btnQuizNext.hidden = true;

  if (q.type === 'fill_blank') renderFillBlank(q);
  else if (q.type === 'predict') renderPredict(q);
  else if (q.type === 'order') renderOrder(q);

  setTimeout(() => renderMath(refs.quizQuestionView), 30);
}

function renderFillBlank(q) {
  const ctx = document.createElement('div');
  ctx.className = 'quiz-code-context';
  ctx.innerHTML = escapeHtml(q.code_before) +
                  '<span class="quiz-code-blank">?</span>' +
                  escapeHtml(q.code_after);
  refs.quizArea.appendChild(ctx);
  renderOptions(q.options);
}

function renderPredict(q) { renderOptions(q.options); }

function renderOptions(options) {
  options.forEach((opt, i) => {
    const el = document.createElement('div');
    el.className = 'quiz-option';
    el.innerHTML = `<span class="quiz-option-marker"></span><span>${escapeHtml(opt)}</span>`;
    el.addEventListener('click', () => {
      if (state.quizAnswered) return;
      refs.quizArea.querySelectorAll('.quiz-option').forEach(o => o.classList.remove('selected'));
      el.classList.add('selected');
      state.quizSelected = i;
      refs.btnQuizCheck.disabled = false;
    });
    refs.quizArea.appendChild(el);
  });
}

function renderOrder(q) {
  const hint = document.createElement('div');
  hint.className = 'quiz-order-hint';
  hint.textContent = 'Tocca gli elementi nell\'ordine desiderato (1° click → posizione 1, ecc.)';
  refs.quizArea.appendChild(hint);

  const list = document.createElement('div');
  list.className = 'quiz-order-list';
  refs.quizArea.appendChild(list);

  const pickedOrder = [];
  state.quizSelected = pickedOrder;

  q.items.forEach((item, i) => {
    const el = document.createElement('div');
    el.className = 'quiz-order-item';
    el.innerHTML = `<span class="quiz-order-item-num">—</span><span>${escapeHtml(item)}</span>`;
    el.addEventListener('click', () => {
      if (state.quizAnswered) return;
      const already = pickedOrder.indexOf(i);
      if (already >= 0) pickedOrder.splice(already, 1);
      else pickedOrder.push(i);
      list.querySelectorAll('.quiz-order-item').forEach((node, idx) => {
        const pos = pickedOrder.indexOf(idx);
        const num = node.querySelector('.quiz-order-item-num');
        if (pos >= 0) { num.textContent = (pos + 1).toString(); node.classList.add('selected'); }
        else { num.textContent = '—'; node.classList.remove('selected'); }
      });
      refs.btnQuizCheck.disabled = pickedOrder.length !== q.items.length;
    });
    list.appendChild(el);
  });
}

function checkQuizAnswer() {
  const q = state.level.quiz.questions[state.quizIndex];
  let correct = false;

  if (q.type === 'fill_blank' || q.type === 'predict') {
    correct = state.quizSelected === q.correct;
    refs.quizArea.querySelectorAll('.quiz-option').forEach((el, i) => {
      el.classList.add('disabled');
      if (i === q.correct) el.classList.add('correct');
      else if (i === state.quizSelected) el.classList.add('wrong');
    });
  } else if (q.type === 'order') {
    const picked = state.quizSelected;
    correct = picked.length === q.correct_order.length &&
              picked.every((v, i) => v === q.correct_order[i]);
    refs.quizArea.querySelectorAll('.quiz-order-item').forEach((el, i) => {
      el.classList.add('disabled');
      const expected = q.correct_order.indexOf(i);
      const actual = picked.indexOf(i);
      if (expected === actual) el.classList.add('correct');
      else el.classList.add('wrong');
    });
  }

  state.quizAnswered = true;
  if (correct) state.quizScore++;

  refs.quizFeedback.hidden = false;
  refs.quizFeedback.className = 'quiz-feedback ' + (correct ? 'ok' : 'err');
  refs.feedbackTitle.textContent = correct ? '✓ CORRETTO' : '✗ NON QUITE';
  refs.feedbackBody.innerHTML = mdInline(q.explanation);
  setTimeout(() => renderMath(refs.feedbackBody), 30);
  setPetMood(correct ? 'happy' : 'sad', 1400);

  refs.btnQuizCheck.hidden = true;
  refs.btnQuizNext.hidden = false;
  refs.btnQuizNext.textContent = state.quizIndex === state.level.quiz.questions.length - 1
    ? 'RISULTATO →' : 'PROSSIMA →';
}

function nextQuizQuestion() {
  state.quizIndex++;
  if (state.quizIndex >= state.level.quiz.questions.length) showQuizResult();
  else renderQuizQuestion();
}

function showQuizResult() {
  const quiz = state.level.quiz;
  const total = quiz.questions.length;
  refs.quizQuestionView.hidden = true;
  refs.quizResult.hidden = false;
  refs.resultScore.textContent = `${state.quizScore} / ${total}`;
  const passed = state.quizScore >= quiz.pass_threshold;
  refs.resultSub.innerHTML = passed
    ? (state.quizScore === total
        ? 'Hai risposto a tutto. Quando vuoi, passa alla fase CODICE.'
        : `Soglia superata (${quiz.pass_threshold}/${total}). Vai al CODICE quando vuoi.`)
    : `Soglia: ${quiz.pass_threshold}/${total}. Puoi riprovare o passare comunque al CODICE.`;
  setPetMood(passed ? 'happy' : 'sad', 1600);
}

function retryQuiz() { startQuiz(); }

// ══════════════════════════════════════
// ── Fase 3: CODICE a buchi
// ══════════════════════════════════════
function renderExerciseShell(level) {
  refs.task.innerHTML = mdInline(level.task);
  refs.solutionCode.textContent = level.solution_code;
}

function renderCodeTemplate(level) {
  state.blankValues = {};
  Object.keys(level.blanks || {}).forEach(name => state.blankValues[name] = null);

  const tpl = level.code_template || '';
  const re = /\{\{(\w+)\}\}/g;
  const container = refs.codeTemplate;
  container.innerHTML = '';

  let last = 0;
  let match;
  const appendHighlighted = (text) => {
    if (!text) return;
    const wrap = document.createElement('span');
    wrap.innerHTML = highlightPython(text);
    while (wrap.firstChild) container.appendChild(wrap.firstChild);
  };

  while ((match = re.exec(tpl)) !== null) {
    if (match.index > last) appendHighlighted(tpl.slice(last, match.index));
    const name = match[1];
    const blank = document.createElement('span');
    blank.className = 'code-blank';
    blank.dataset.blankName = name;
    blank.textContent = '___';
    blank.addEventListener('click', (e) => openBlankPopup(name, blank, e));
    container.appendChild(blank);
    last = re.lastIndex;
  }
  if (last < tpl.length) appendHighlighted(tpl.slice(last));
}

function highlightPython(s) {
  // escape prima di tutto
  let h = escapeHtml(s);
  // commenti
  h = h.replace(/(#[^\n]*)/g, '<span class="com">$1</span>');
  // stringhe tra doppi apici
  h = h.replace(/(&quot;[^&]*?&quot;)/g, '<span class="str">$1</span>');
  // numeri
  h = h.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="num">$1</span>');
  // keywords
  h = h.replace(/\b(import|from|as|def|return|if|else|for|in)\b/g, '<span class="kw">$1</span>');
  // libreria qml / np
  h = h.replace(/\b(qml|np)\b/g, '<span class="lib">$1</span>');
  // decoratore
  h = h.replace(/(@[\w.]+)/g, '<span class="fn">$1</span>');
  return h;
}

function openBlankPopup(name, el, ev) {
  const blank = state.level.blanks[name];
  if (!blank) return;
  state.popupOpenFor = name;

  refs.popupPrompt.innerHTML = mdInline(blank.prompt);
  refs.popupOptions.innerHTML = '';
  blank.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'blank-popup-option';
    btn.textContent = opt;
    btn.addEventListener('click', () => {
      selectBlankOption(name, i, opt, el);
    });
    refs.popupOptions.appendChild(btn);
  });

  // posiziona sotto al blank
  const rect = el.getBoundingClientRect();
  const popup = refs.blankPopup;
  popup.hidden = false;
  // misura dopo render per calcolo
  requestAnimationFrame(() => {
    const pw = popup.offsetWidth;
    const pad = 8;
    let left = rect.left;
    let top = rect.bottom + 8;
    if (left + pw > window.innerWidth - pad) left = window.innerWidth - pw - pad;
    if (left < pad) left = pad;
    popup.style.left = left + 'px';
    popup.style.top = top + 'px';
    // posizione freccia relativa al blank
    const arrow = popup.querySelector('.blank-popup-arrow');
    const arrowLeft = rect.left + rect.width / 2 - left - 6;
    arrow.style.left = Math.max(12, Math.min(pw - 20, arrowLeft)) + 'px';
  });
}

function hidePopup() {
  refs.blankPopup.hidden = true;
  state.popupOpenFor = null;
}

function selectBlankOption(name, idx, label, el) {
  state.blankValues[name] = idx;
  el.textContent = label;
  el.classList.add('filled');
  el.classList.remove('correct', 'wrong');
  hidePopup();
}

// ── Run (check dei blank) ──────────────────────────
async function onRun() {
  const level = state.level;
  const blanks = level.blanks || {};
  const blankEls = refs.codeTemplate.querySelectorAll('.code-blank');

  // Tutti i blank devono essere scelti
  const allFilled = Object.keys(blanks).every(name => state.blankValues[name] != null);
  if (!allFilled) {
    log('err', 'seleziona tutti i buchi prima di eseguire');
    setPetMood('sad', 1200);
    return;
  }

  // Verifica
  let allCorrect = true;
  let firstWrong = null;
  blankEls.forEach(el => {
    const name = el.dataset.blankName;
    const sel = state.blankValues[name];
    const correct = blanks[name].correct;
    el.classList.remove('correct', 'wrong');
    if (sel === correct) {
      el.classList.add('correct');
    } else {
      el.classList.add('wrong');
      allCorrect = false;
      if (!firstWrong) firstWrong = { name, sel };
    }
  });

  if (allCorrect) {
    log('ok', '✓ tutti i buchi corretti. Visualizzatore sbloccato.');
    setPetMood('happy');
    await onPass();
  } else {
    const hint = blanks[firstWrong.name].hints?.[firstWrong.sel];
    if (hint) log('hint', `! ${hint}`);
    else log('hint', `! la scelta su "${firstWrong.name}" non è corretta.`);
    state.hintsUsed++;
    setPetMood('sad', 1800);
  }
}

async function onPass() {
  if (state.passed) return;
  state.passed = true;

  refs.btnRun.disabled = true;
  refs.exerciseActions.style.opacity = '0.5';

  initAnimation();
  refs.vizPanel.hidden = false;
  refs.vizPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  state.currentStepIdx = 0;
  await playCurrentStep();
  updateStepControls();
}

function initAnimation() {
  const level = state.level;
  const AnimClass = ANIMATION_REGISTRY[level.animation];
  if (!AnimClass) {
    log('err', `Animazione "${level.animation}" non disponibile`);
    return;
  }
  refs.vizCanvas.innerHTML = '';
  state.anim = new AnimClass(refs.vizCanvas, level.animation_params || {});
  state.anim.reset?.();
}

async function playCurrentStep() {
  const level = state.level;
  const steps = level.animation_params?.steps || [];
  if (!steps.length || !state.anim) return;
  const step = steps[state.currentStepIdx];
  refs.vizStepLabel.textContent = step.label || '—';
  refs.vizStatus.textContent = `step ${state.currentStepIdx + 1} / ${steps.length}`;
  if (state.anim.playStep) await state.anim.playStep(state.currentStepIdx, step);

  if (state.currentStepIdx === steps.length - 1) {
    const exp = level.expected || {};
    updateReadout(exp.statevector, exp.probs);
  } else {
    updateReadout(step.statevector, step.probs);
  }
}

function updateStepControls() {
  const steps = state.level.animation_params?.steps || [];
  refs.btnStepPrev.disabled = state.currentStepIdx === 0;
  const isLast = state.currentStepIdx >= steps.length - 1;
  refs.btnStepNext.hidden = isLast;
  refs.btnComplete.hidden = !isLast;
}

async function nextStep() {
  const steps = state.level.animation_params?.steps || [];
  if (state.currentStepIdx >= steps.length - 1) return;
  state.currentStepIdx++;
  await playCurrentStep();
  updateStepControls();
}

async function prevStep() {
  if (state.currentStepIdx === 0) return;
  state.currentStepIdx--;
  const steps = state.level.animation_params?.steps || [];
  if (state.anim?.reset) state.anim.reset();
  for (let i = 0; i <= state.currentStepIdx; i++) {
    if (state.anim.playStep) await state.anim.playStep(i, steps[i]);
  }
  const step = steps[state.currentStepIdx];
  refs.vizStepLabel.textContent = step.label || '—';
  refs.vizStatus.textContent = `step ${state.currentStepIdx + 1} / ${steps.length}`;
  updateStepControls();
}

function onHint() {
  const level = state.level;
  const blanks = level.blanks || {};
  const names = Object.keys(blanks);

  // primo buco non riempito
  const firstEmpty = names.find(n => state.blankValues[n] == null);

  if (firstEmpty) {
    const b = blanks[firstEmpty];
    log('hint', `💡 ${b.prompt}`);
    // scrolla e apri il popup su quel buco per dare un aiuto visivo
    const el = refs.codeTemplate.querySelector(`[data-blank-name="${firstEmpty}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // piccolo pulse per evidenziarlo
      el.animate(
        [
          { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255, 211, 92, 0.6)' },
          { transform: 'scale(1.12)', boxShadow: '0 0 0 12px rgba(255, 211, 92, 0)' },
          { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255, 211, 92, 0)' }
        ],
        { duration: 900, iterations: 2 }
      );
      setTimeout(() => openBlankPopup(firstEmpty, el, null), 200);
    }
    state.hintsUsed++;
    setPetMood('sad', 1200);
    return;
  }

  // tutti riempiti: hint generica
  log('hint', '💡 Tutti i buchi sono stati scelti. Rileggi le opzioni selezionate e premi ESEGUI per verificarle.');
  // evidenzia tutti i buchi già pieni con un pulse
  refs.codeTemplate.querySelectorAll('.code-blank.filled').forEach(el => {
    el.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.08)' },
        { transform: 'scale(1)' }
      ],
      { duration: 600 }
    );
  });
  state.hintsUsed++;
  setPetMood('sad', 1200);
}

function onReset() {
  state.passed = false;
  state.currentStepIdx = 0;
  if (state.anim?.destroy) state.anim.destroy();
  state.anim = null;
  refs.vizPanel.hidden = true;
  refs.exerciseActions.style.opacity = '1';
  refs.btnRun.disabled = false;
  // ripristina blanks
  state.blankValues = {};
  Object.keys(state.level.blanks || {}).forEach(n => state.blankValues[n] = null);
  refs.codeTemplate.querySelectorAll('.code-blank').forEach(el => {
    el.textContent = '___';
    el.classList.remove('filled', 'correct', 'wrong');
  });
  updateReadout(null, null);
  log('info', 'reset. Tutti i buchi ripristinati.');
  setPetMood('idle');
}

function onComplete() {
  refs.completeSub.textContent = state.hintsUsed === 0
    ? 'Primo tentativo, zero hint. Rispetto.'
    : `Completato con ${state.hintsUsed} hint.`;
  refs.completeFood.src = `../assets/food/${state.level.reward_food}`;
  refs.completeOverlay.classList.add('visible');
  refs.petSprite.src = '../assets/pet/transformed.png';
  try {
    const done = JSON.parse(localStorage.getItem('nerd_done') || '[]');
    if (!done.includes(state.level.id)) {
      done.push(state.level.id);
      localStorage.setItem('nerd_done', JSON.stringify(done));
    }
  } catch (_) {}
}

function updateReadout(sv, probs) {
  refs.readoutSv.textContent = sv ? fmtStatevector(sv) : '—';
  refs.readoutProbs.textContent = probs ? fmtProbs(probs) : '—';
}

// ══════════════════════════════════════
// ── Eventi
// ══════════════════════════════════════
function setupEvents() {
  // Phase tabs
  refs.phaseSteps.forEach(s => {
    s.addEventListener('click', () => gotoPhase(Number(s.dataset.phase)));
  });

  // Quiz
  refs.btnQuizCheck.addEventListener('click', checkQuizAnswer);
  refs.btnQuizNext.addEventListener('click', nextQuizQuestion);
  refs.btnQuizRetry.addEventListener('click', retryQuiz);

  // Codice
  refs.btnRun.addEventListener('click', onRun);
  refs.btnHint.addEventListener('click', onHint);
  refs.btnReset.addEventListener('click', onReset);

  // Step controller
  refs.btnStepNext.addEventListener('click', nextStep);
  refs.btnStepPrev.addEventListener('click', prevStep);
  refs.btnComplete.addEventListener('click', onComplete);

  // Soluzione
  refs.btnSolution.addEventListener('click', () => refs.solutionModal.classList.add('visible'));
  refs.solutionClose.addEventListener('click', () => refs.solutionModal.classList.remove('visible'));
  refs.solutionModal.addEventListener('click', (e) => {
    if (e.target === refs.solutionModal) refs.solutionModal.classList.remove('visible');
  });

  // Complete overlay
  refs.completeNext.addEventListener('click', () => {
    const next = state.level.next;
    window.location.href = next ? `level.html?id=${next}` : 'index.html';
  });

  // chiudi popup con click fuori o ESC
  document.addEventListener('click', (e) => {
    if (!refs.blankPopup.hidden &&
        !refs.blankPopup.contains(e.target) &&
        !e.target.classList.contains('code-blank')) {
      hidePopup();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hidePopup();
  });
}

// ══════════════════════════════════════
// ── Pet / logging / helpers
// ══════════════════════════════════════
function setPetMood(mood, revertAfterMs = 0) {
  refs.petCorner.classList.remove('happy', 'sad');
  if (mood === 'happy') {
    refs.petCorner.classList.add('happy');
    refs.petSprite.src = '../assets/pet/happy.png';
  } else if (mood === 'sad') {
    refs.petCorner.classList.add('sad');
    refs.petSprite.src = '../assets/pet/sad.png';
  } else {
    refs.petSprite.src = '../assets/pet/idle_front.png';
  }
  if (revertAfterMs > 0) setTimeout(() => setPetMood('idle'), revertAfterMs);
}

function log(kind, msg) {
  const line = document.createElement('div');
  line.className = `console-line ${kind}`;
  const prefix = document.createElement('span');
  prefix.className = 'prefix';
  prefix.textContent = new Date().toLocaleTimeString('it-IT', { hour12: false });
  line.appendChild(prefix);
  line.appendChild(document.createTextNode(msg));
  refs.consoleBody.appendChild(line);
  refs.consoleBody.scrollTop = refs.consoleBody.scrollHeight;
}

function mdInline(text) {
  if (!text) return '';
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
