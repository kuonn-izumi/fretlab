// Main application controller
import { KEYS, TUNINGS, SCALES, setTuning, getTuningId, setCapo, getCapo, getPitchClass, getMidi, getNoteName, getAllPositionsForPc, formatPitchLabel } from './music.js';
import { guitarAudio, TONE_PRESETS } from './audio.js';
import { renderFretboard } from './fretboard.js';
import { createLearnModule } from './learn.js';
import { createQuizModule } from './quiz.js';
import { createChordsModule } from './chords.js';
import { createPlayAlongModule } from './playalong.js';
import { createBassModule } from './bass.js';
import { createUkuleleModule } from './ukulele.js';
import { createPianoModule } from './piano.js';
import { createStaffModule } from './staff.js';
import { createEarModule } from './ear.js';
import { createToolsModule } from './tools.js';
import { getStatsSummary, clearStats } from './stats.js';
import { LANG_OPTIONS, createTranslator } from './i18n.js';

const PIANO_TABS = new Set(['piano', 'staff', 'ear']);
const PREF_KEY = 'fretlab_prefs_v1';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePrefs(patch) {
  try {
    const next = { ...loadPrefs(), ...patch };
    localStorage.setItem(PREF_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

const savedPrefs = loadPrefs();

const state = {
  tab: 'guitar',
  guitarSub: 'learn',
  lang: savedPrefs.lang || 'zh-CN',
  notation: 'note',     // 'note' (固定调音名) | 'jianpu' (首调简谱)
  keyPc: 0,             // C major default for Jianpu
  accidental: 'sharp',  // 'sharp' | 'flat'
  maxFret: 22,          // 12 / 18 / 20 / 22 / 24
  defaultGuitarTone: savedPrefs.defaultGuitarTone || 'clean',
  defaultPianoTone: savedPrefs.defaultPianoTone || 'piano',
  volume: savedPrefs.volume !== undefined ? savedPrefs.volume : 0.85,
  muted: false,
  explorePc: null,
  exploreNaturalOnly: false,
  scaleId: 'none',
  scaleRootPc: 0,
};

let t = createTranslator(state.lang);

const getSettings = () => ({
  notation: state.notation,
  keyPc: state.keyPc,
  accidental: state.accidental,
  maxFret: state.maxFret,
});

let learnMod = null;
let quizMod = null;
let chordsMod = null;
let playAlongMod = null;
let bassMod = null;
let ukuleleMod = null;
let pianoMod = null;
let staffMod = null;
let earMod = null;
let toolsMod = null;

function renderExplore() {
  const container = document.getElementById('view-explore');
  const settings = getSettings();
  const hl = new Map();

  // Scale overlay (root highlighted in amber, scale tones in cyan)
  const scaleObj = SCALES.find(sc => sc.id === state.scaleId);
  if (scaleObj && scaleObj.intervals.length) {
    const scalePcs = new Set(scaleObj.intervals.map(iv => (state.scaleRootPc + iv) % 12));
    for (let s = 1; s <= 6; s++) {
      for (let f = 0; f <= state.maxFret; f++) {
        const midi = getMidi(s, f);
        const pc = getPitchClass(midi);
        if (scalePcs.has(pc)) {
          const isRoot = pc === state.scaleRootPc;
          hl.set(`${s}-${f}`, {
            color: isRoot ? '#fbbf24' : '#38bdf8',
            label: formatPitchLabel(midi, settings),
            ring: isRoot ? '#ffffff' : undefined,
          });
        }
      }
    }
  }

  if (state.explorePc !== null) {
    for (const pos of getAllPositionsForPc(state.explorePc, state.maxFret)) {
      hl.set(`${pos.string}-${pos.fret}`, {
        color: '#34d399',
        label: formatPitchLabel(getMidi(pos.string, pos.fret), settings),
        pulse: pos.fret === 0 || pos.fret === 12,
      });
    }
  }

  container.innerHTML = `
    <div class="card">
      <div class="explore-head">
        <div>
          <h3>${t('explore_title')}（${state.maxFret}）</h3>
          <p>${t('explore_desc')}</p>
        </div>
        <label class="inline-ctrl">
          <input type="checkbox" id="exp-nat-only" ${state.exploreNaturalOnly ? 'checked' : ''} />
          ${t('explore_nat')}
        </label>
      </div>
      <div class="lesson-controls">
        <label class="inline-ctrl">调弦：
          <select id="exp-tuning-sel">
            ${Object.entries(TUNINGS).map(([id, v]) => `<option value="${id}" ${id === getTuningId() ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
        </label>
        <label class="inline-ctrl">变调夹 (Capo)：
          <select id="exp-capo-sel">
            ${Array.from({ length: 13 }, (_, c) => `<option value="${c}" ${c === getCapo() ? 'selected' : ''}>${c === 0 ? '无 (0品)' : c + ' 品'}</option>`).join('')}
          </select>
        </label>
        <label class="inline-ctrl">音阶叠加：
          <select id="exp-scale-root">
            ${KEYS.map(k => `<option value="${k.pc}" ${k.pc === state.scaleRootPc ? 'selected' : ''}>${k.label}</option>`).join('')}
          </select>
          <select id="exp-scale-id">
            ${SCALES.map(sc => `<option value="${sc.id}" ${sc.id === state.scaleId ? 'selected' : ''}>${sc.label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="note-filter-row">
        <button class="chip ${state.explorePc === null ? 'active' : ''}" data-pc="">${t('explore_clear')}</button>
        ${[0,1,2,3,4,5,6,7,8,9,10,11].map(pc => `
          <button class="chip ${state.explorePc === pc ? 'active' : ''}" data-pc="${pc}">
            ${getNoteName(pc, state.accidental)}
          </button>
        `).join('')}
      </div>
      <div class="fretboard-scroll">
        <div id="explore-fb"></div>
      </div>
    </div>
  `;

  container.querySelector('#exp-nat-only').addEventListener('change', (e) => {
    state.exploreNaturalOnly = e.target.checked;
    renderExplore();
  });
  container.querySelector('#exp-tuning-sel').addEventListener('change', (e) => {
    setTuning(e.target.value);
    renderExplore();
  });
  container.querySelector('#exp-capo-sel').addEventListener('change', (e) => {
    setCapo(Number(e.target.value));
    renderExplore();
  });
  container.querySelector('#exp-scale-root').addEventListener('change', (e) => {
    state.scaleRootPc = Number(e.target.value);
    renderExplore();
  });
  container.querySelector('#exp-scale-id').addEventListener('change', (e) => {
    state.scaleId = e.target.value;
    renderExplore();
  });
  container.querySelectorAll('[data-pc]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.explorePc = btn.dataset.pc === '' ? null : Number(btn.dataset.pc);
      renderExplore();
    });
  });

  renderFretboard(container.querySelector('#explore-fb'), {
    ...settings,
    maxFret: state.maxFret,
    showAllLabels: true,
    showNaturalOnly: state.exploreNaturalOnly,
    highlights: hl,
    onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
  });
}

function renderStats() {
  const container = document.getElementById('view-stats');
  const s = getStatsSummary();

  container.innerHTML = `
    <div class="stats-grid">
      <div class="card stat-card"><small>${t('stats_total')}</small><strong>${s.total}</strong></div>
      <div class="card stat-card"><small>${t('stats_acc')}</small><strong class="txt-cyan">${s.accuracy}%</strong></div>
      <div class="card stat-card"><small>${t('stats_right')}</small><strong class="txt-green">${s.totalRight}</strong></div>
      <div class="card stat-card"><small>${t('stats_streak')}</small><strong class="txt-amber">${s.bestStreak}</strong></div>
    </div>
    <div class="card">
      <div class="explore-head">
        <div>
          <h3>${t('stats_heat_title')}</h3>
          <p><span class="dot dot-green"></span>≥80% &nbsp; <span class="dot dot-amber"></span>50–79% &nbsp; <span class="dot dot-rose"></span>&lt;50%</p>
        </div>
        <button class="btn btn-secondary" id="btn-clear-stats">${t('stats_clear')}</button>
      </div>
      <div class="fretboard-scroll">
        <div id="stats-fb"></div>
      </div>
    </div>
  `;

  container.querySelector('#btn-clear-stats').addEventListener('click', () => {
    if (confirm(t('stats_confirm'))) {
      clearStats();
      renderStats();
    }
  });

  renderFretboard(container.querySelector('#stats-fb'), {
    ...getSettings(),
    maxFret: state.maxFret,
    heatmap: s.heatmap,
    onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
  });
}

function switchGuitarSub(sub) {
  state.guitarSub = sub;
  document.querySelectorAll('.subnav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.gsub === sub);
  });
  document.querySelectorAll('.sub-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `view-${sub}`);
  });
  if (sub === 'learn' && learnMod) learnMod.refresh();
  if (sub === 'quiz' && quizMod) quizMod.refresh();
  if (sub === 'chords' && chordsMod) chordsMod.refresh();
  if (sub === 'explore') renderExplore();
  if (sub === 'stats') renderStats();
}

function updateHeaderContextVisibility() {
  const isFretted = state.tab === 'guitar' || state.tab === 'bass';
  const isTools = state.tab === 'tools';
  const isEar = state.tab === 'ear';

  const fretSel = document.getElementById('fret-count-select');
  if (fretSel) fretSel.classList.toggle('hidden', !isFretted);

  const notWrap = document.querySelector('.seg-control');
  if (notWrap) notWrap.classList.toggle('hidden', isTools || isEar);

  const keyWrap = document.getElementById('jianpu-key-wrap');
  if (keyWrap) keyWrap.classList.toggle('hidden', isTools || isEar || state.notation !== 'jianpu');

  const accBtn = document.getElementById('btn-accidental');
  if (accBtn) accBtn.classList.toggle('hidden', isTools);
}

function switchTab(tab) {
  state.tab = tab;
  // Auto-switch to the user's saved default tone for this instrument group
  const targetTone = tab === 'bass'
    ? 'sf_electric_bass_finger'
    : tab === 'ukulele'
      ? 'ukulele'
      : (PIANO_TABS.has(tab) ? state.defaultPianoTone : state.defaultGuitarTone);
  if (guitarAudio.tone !== targetTone) {
    guitarAudio.setTone(targetTone);
    const toneSelect = document.getElementById('tone-select');
    if (toneSelect) toneSelect.value = targetTone;
  }
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.view-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `view-${tab}`);
  });
  updateHeaderContextVisibility();
  if (tab === 'guitar') switchGuitarSub(state.guitarSub);
  if (tab === 'bass' && bassMod) bassMod.refresh();
  if (tab === 'ukulele' && ukuleleMod) ukuleleMod.refresh();
  if (tab === 'piano' && pianoMod) pianoMod.refresh();
  if (tab === 'staff' && staffMod) staffMod.refresh();
  if (tab === 'ear' && earMod) earMod.refresh();
  if (tab === 'playalong' && playAlongMod) playAlongMod.refresh();
  if (tab === 'tools' && toolsMod) toolsMod.refresh();
}

function refreshActiveView() {
  if (state.tab === 'guitar') switchGuitarSub(state.guitarSub);
  if (state.tab === 'bass' && bassMod) bassMod.refresh();
  if (state.tab === 'ukulele' && ukuleleMod) ukuleleMod.refresh();
  if (state.tab === 'piano' && pianoMod) pianoMod.refresh();
  if (state.tab === 'staff' && staffMod) staffMod.refresh();
  if (state.tab === 'ear' && earMod) earMod.refresh();
  if (state.tab === 'playalong' && playAlongMod) playAlongMod.refresh();
  if (state.tab === 'tools' && toolsMod) toolsMod.refresh();
}

function applyI18n() {
  t = createTranslator(state.lang);
  document.documentElement.lang = state.lang;
  const sub = document.querySelector('.brand small');
  if (sub) sub.textContent = t('subtitle');
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.textContent = t('tab_' + btn.dataset.tab);
  });
  document.querySelectorAll('.subnav-btn').forEach(btn => {
    btn.textContent = t('tab_' + btn.dataset.gsub);
  });
  const noteBtn = document.querySelector('[data-notation="note"]');
  const jianpuBtn = document.querySelector('[data-notation="jianpu"]');
  if (noteBtn) noteBtn.textContent = t('not_note');
  if (jianpuBtn) jianpuBtn.textContent = t('not_jianpu');
  const accBtn = document.getElementById('btn-accidental');
  if (accBtn) accBtn.textContent = state.accidental === 'sharp' ? t('acc_sharp') : t('acc_flat');
  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) muteBtn.textContent = state.muted ? t('sound_off') : t('sound_on');
  const fretSelect = document.getElementById('fret-count-select');
  if (fretSelect) {
    [...fretSelect.options].forEach(opt => { opt.textContent = t('fret_' + opt.value); });
  }
  const toneSelect = document.getElementById('tone-select');
  if (toneSelect) {
    const cur = guitarAudio.tone;
    toneSelect.innerHTML = TONE_PRESETS.map(p => `<option value="${p.id}">${t('tone_' + p.id)}</option>`).join('');
    toneSelect.value = cur;
  }
  const footerSpan = document.querySelector('.footer span');
  if (footerSpan) footerSpan.textContent = t('footer');
  updateHeaderContextVisibility();
}

function initHeaderControls() {
  const keyWrap = document.getElementById('jianpu-key-wrap');
  const keySelect = document.getElementById('jianpu-key-select');
  keySelect.innerHTML = KEYS.map(k => `<option value="${k.pc}" ${k.pc === state.keyPc ? 'selected' : ''}>1 = ${k.label}</option>`).join('');

  document.querySelectorAll('[data-notation]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.notation = btn.dataset.notation;
      document.querySelectorAll('[data-notation]').forEach(b => b.classList.toggle('active', b === btn));
      keyWrap.classList.toggle('hidden', state.notation !== 'jianpu');
      refreshActiveView();
    });
  });

  keySelect.addEventListener('change', (e) => {
    state.keyPc = Number(e.target.value);
    refreshActiveView();
  });

  const accBtn = document.getElementById('btn-accidental');
  accBtn.addEventListener('click', () => {
    state.accidental = state.accidental === 'sharp' ? 'flat' : 'sharp';
    accBtn.textContent = state.accidental === 'sharp' ? t('acc_sharp') : t('acc_flat');
    refreshActiveView();
  });

  const fretSelect = document.getElementById('fret-count-select');
  if (fretSelect) {
    fretSelect.value = String(state.maxFret);
    fretSelect.addEventListener('change', (e) => {
      state.maxFret = Number(e.target.value);
      refreshActiveView();
    });
  }

  // Initialize default guitar tone & master volume
  guitarAudio.setTone(state.defaultGuitarTone);
  guitarAudio.setVolume(state.volume);

  const volSlider = document.getElementById('master-vol-slider');
  const volVal = document.getElementById('master-vol-val');
  if (volSlider) {
    volSlider.value = String(state.volume);
    if (volVal) volVal.textContent = `${Math.round(state.volume * 100)}%`;
    volSlider.addEventListener('input', (e) => {
      state.volume = Number(e.target.value);
      guitarAudio.setVolume(state.volume);
      if (volVal) volVal.textContent = `${Math.round(state.volume * 100)}%`;
      savePrefs({ volume: state.volume });
    });
  }

  const toneSelect = document.getElementById('tone-select');
  if (toneSelect) {
    toneSelect.innerHTML = TONE_PRESETS.map(p => `<option value="${p.id}">${t('tone_' + p.id)}</option>`).join('');
    toneSelect.value = guitarAudio.tone;
    toneSelect.addEventListener('change', (e) => {
      const chosen = e.target.value;
      guitarAudio.setTone(chosen);
      if (PIANO_TABS.has(state.tab)) {
        state.defaultPianoTone = chosen;
        savePrefs({ defaultPianoTone: chosen });
        showToast(t('toast_default_piano'));
      } else {
        state.defaultGuitarTone = chosen;
        savePrefs({ defaultGuitarTone: chosen });
        showToast(t('toast_default_guitar'));
      }
      guitarAudio.playMidi(PIANO_TABS.has(state.tab) ? 60 : 52);
    });
  }

  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.innerHTML = LANG_OPTIONS.map(l => `<option value="${l.id}">${l.label}</option>`).join('');
    langSelect.value = state.lang;
    langSelect.addEventListener('change', (e) => {
      state.lang = e.target.value;
      savePrefs({ lang: state.lang });
      applyI18n();
      refreshActiveView();
    });
  }

  const muteBtn = document.getElementById('btn-mute');
  muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    guitarAudio.setMuted(state.muted);
    muteBtn.textContent = state.muted ? t('sound_off') : t('sound_on');
    muteBtn.classList.toggle('muted', state.muted);
  });

  applyI18n();

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('.subnav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchGuitarSub(btn.dataset.gsub));
  });
}

function showToast(msg) {
  let el = document.getElementById('toast-banner');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-banner';
    el.className = 'toast-banner';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 3200);
}

document.addEventListener('DOMContentLoaded', () => {
  guitarAudio.onStatus = showToast;
  initHeaderControls();
  learnMod = createLearnModule(document.getElementById('view-learn'), getSettings);
  quizMod = createQuizModule(document.getElementById('view-quiz'), getSettings, () => {
    if (state.tab === 'stats') renderStats();
  });
  chordsMod = createChordsModule(document.getElementById('view-chords'), getSettings);
  playAlongMod = createPlayAlongModule(document.getElementById('view-playalong'), getSettings);
  bassMod = createBassModule(document.getElementById('view-bass'), getSettings);
  ukuleleMod = createUkuleleModule(document.getElementById('view-ukulele'), getSettings);
  pianoMod = createPianoModule(document.getElementById('view-piano'), getSettings);
  staffMod = createStaffModule(document.getElementById('view-staff'), getSettings);
  earMod = createEarModule(document.getElementById('view-ear'), getSettings);
  toolsMod = createToolsModule(document.getElementById('view-tools'), { getSettings, showToast });
  renderExplore();
  renderStats();

  // Global PC Keyboard Shortcuts (Space = replay, ArrowRight/Enter = next, 1-7 = answer)
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const activePanel = document.querySelector('.view-panel.active');
    if (!activePanel) return;

    if (e.code === 'Space') {
      const replayBtn = activePanel.querySelector('#btn-play-sound, #piano-replay, #staff-play, #iv-replay, #ch-replay, #chd-replay');
      if (replayBtn) {
        e.preventDefault();
        replayBtn.click();
      }
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      const nextBtn = activePanel.querySelector('#btn-next, #piano-next, #staff-next, #iv-next, #ch-next, #chd-next');
      if (nextBtn) {
        e.preventDefault();
        nextBtn.click();
      }
    } else if (e.key >= '1' && e.key <= '7') {
      const idx = Number(e.key) - 1;
      const ansBtns = activePanel.querySelectorAll('.answer-grid .ans-btn:not(:disabled)');
      if (ansBtns[idx]) {
        ansBtns[idx].click();
      }
    }
  });

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
