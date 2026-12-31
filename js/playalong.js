// Visual Play-Along Practice (可视化跟谱练习): Live Guitar fretboard, Bass fretboard & Piano keyboard
import { guitarAudio } from './audio.js';
import { getNoteName, getPitchClass } from './music.js';
import { renderFretboard } from './fretboard.js';

const GUITAR_TUNING = [64, 59, 55, 50, 45, 40]; // 1..6
const BASS_TUNING   = [43, 38, 33, 28];         // 1..4 (G2, D2, A1, E1)
const BASS_LETTERS  = ['G', 'D', 'A', 'E'];
const UKE_TUNING    = [69, 64, 60, 67];         // 1..4 (A4, E4, C4, G4)
const UKE_LETTERS   = ['A', 'E', 'C', 'G'];
const BLACK_PCS     = new Set([1, 3, 6, 8, 10]);

const SONGS = {
  guitar: [
    {
      id: 'g_twinkle',
      title: '小星星 (单音入门)',
      bpm: 88,
      tip: '集中在 0–5 品，跟着高亮圆点在吉他指板上练习右手拨弦与左手按品。',
      steps: [
        { s: 2, f: 1, beats: 1 }, { s: 2, f: 1, beats: 1 }, { s: 1, f: 3, beats: 1 }, { s: 1, f: 3, beats: 1 },
        { s: 1, f: 5, beats: 1 }, { s: 1, f: 5, beats: 1 }, { s: 1, f: 3, beats: 2 },
        { s: 1, f: 1, beats: 1 }, { s: 1, f: 1, beats: 1 }, { s: 1, f: 0, beats: 1 }, { s: 1, f: 0, beats: 1 },
        { s: 2, f: 3, beats: 1 }, { s: 2, f: 3, beats: 1 }, { s: 2, f: 1, beats: 2 },
      ],
    },
    {
      id: 'g_ode',
      title: '欢乐颂 (贝多芬)',
      bpm: 96,
      tip: '练习 1 弦与 2 弦之间流畅换弦，保持每拍时值均匀。',
      steps: [
        { s: 1, f: 0, beats: 1 }, { s: 1, f: 0, beats: 1 }, { s: 1, f: 1, beats: 1 }, { s: 1, f: 3, beats: 1 },
        { s: 1, f: 3, beats: 1 }, { s: 1, f: 1, beats: 1 }, { s: 1, f: 0, beats: 1 }, { s: 2, f: 3, beats: 1 },
        { s: 2, f: 1, beats: 1 }, { s: 2, f: 1, beats: 1 }, { s: 2, f: 3, beats: 1 }, { s: 1, f: 0, beats: 1 },
        { s: 1, f: 0, beats: 1.5 }, { s: 2, f: 3, beats: 0.5 }, { s: 2, f: 3, beats: 2 },
      ],
    },
    {
      id: 'g_riff',
      title: '经典四音摇滚 Riff (0-3-5)',
      bpm: 108,
      tip: '推荐切换到「过载电吉他」音色，用 4 弦练习食指与无名指位移。',
      steps: [
        { s: 4, f: 0, beats: 1 }, { s: 4, f: 3, beats: 1 }, { s: 4, f: 5, beats: 1.5 },
        { s: 4, f: 0, beats: 1 }, { s: 4, f: 3, beats: 1 }, { s: 4, f: 6, beats: 0.5 }, { s: 4, f: 5, beats: 1.5 },
        { s: 4, f: 0, beats: 1 }, { s: 4, f: 3, beats: 1 }, { s: 4, f: 5, beats: 1.5 },
        { s: 4, f: 3, beats: 1 }, { s: 4, f: 0, beats: 2 },
      ],
    },
  ],
  bass: [
    {
      id: 'b_twinkle',
      title: '小星星 (根音版)',
      bpm: 86,
      tip: '全程在 4 弦 (E) / 3 弦 (A) / 2 弦 (D) / 1 弦 (G) 跟着高亮圆点稳拍演奏。',
      steps: [
        { s: 3, f: 3, beats: 1 }, { s: 3, f: 3, beats: 1 }, { s: 2, f: 5, beats: 1 }, { s: 2, f: 5, beats: 1 },
        { s: 1, f: 2, beats: 1 }, { s: 1, f: 2, beats: 1 }, { s: 2, f: 5, beats: 2 },
        { s: 2, f: 3, beats: 1 }, { s: 2, f: 3, beats: 1 }, { s: 2, f: 2, beats: 1 }, { s: 2, f: 2, beats: 1 },
        { s: 2, f: 0, beats: 1 }, { s: 2, f: 0, beats: 1 }, { s: 3, f: 3, beats: 2 },
      ],
    },
    {
      id: 'b_standby',
      title: 'Stand By Me 风格律动',
      bpm: 100,
      tip: '经典的 1-6-4-5 流行贝斯线条，重音稳踩第 1 拍！',
      steps: [
        { s: 4, f: 5, beats: 1.5 }, { s: 4, f: 5, beats: 0.5 }, { s: 4, f: 4, beats: 0.5 }, { s: 4, f: 2, beats: 1.5 },
        { s: 4, f: 2, beats: 1.5 }, { s: 4, f: 2, beats: 0.5 }, { s: 4, f: 0, beats: 0.5 }, { s: 3, f: 0, beats: 1.5 },
        { s: 3, f: 0, beats: 1.5 }, { s: 3, f: 0, beats: 0.5 }, { s: 3, f: 2, beats: 0.5 }, { s: 3, f: 4, beats: 1.5 },
        { s: 3, f: 4, beats: 1.5 }, { s: 3, f: 2, beats: 0.5 }, { s: 3, f: 0, beats: 0.5 }, { s: 4, f: 5, beats: 1.5 },
      ],
    },
    {
      id: 'b_r5',
      title: '1-6-4-5 根音+五度',
      bpm: 92,
      tip: '贝斯万能伴奏公式：每个和弦用「根音 + 五度」交替支撑。',
      steps: [
        { s: 3, f: 3, beats: 1 }, { s: 2, f: 5, beats: 1 },
        { s: 3, f: 0, beats: 1 }, { s: 2, f: 2, beats: 1 },
        { s: 4, f: 1, beats: 1 }, { s: 3, f: 3, beats: 1 },
        { s: 4, f: 3, beats: 1 }, { s: 3, f: 5, beats: 1 },
      ],
    },
  ],
  ukulele: [
    {
      id: 'u_twinkle',
      title: '小星星 (C大调入门)',
      bpm: 90,
      tip: '标准 High-G 定弦，全程集中在 0–3 品，非常适合尤克里里单音入门。',
      steps: [
        { s: 3, f: 0, beats: 1 }, { s: 3, f: 0, beats: 1 }, { s: 4, f: 0, beats: 1 }, { s: 4, f: 0, beats: 1 },
        { s: 1, f: 0, beats: 1 }, { s: 1, f: 0, beats: 1 }, { s: 4, f: 0, beats: 2 },
        { s: 2, f: 1, beats: 1 }, { s: 2, f: 1, beats: 1 }, { s: 2, f: 0, beats: 1 }, { s: 2, f: 0, beats: 1 },
        { s: 3, f: 2, beats: 1 }, { s: 3, f: 2, beats: 1 }, { s: 3, f: 0, beats: 2 },
      ],
    },
    {
      id: 'u_ode',
      title: '欢乐颂 (右手拨弦)',
      bpm: 96,
      tip: '练习 2 弦 (E) 与 3 弦 (C) 之间的流畅切换。',
      steps: [
        { s: 2, f: 0, beats: 1 }, { s: 2, f: 0, beats: 1 }, { s: 2, f: 1, beats: 1 }, { s: 2, f: 3, beats: 1 },
        { s: 2, f: 3, beats: 1 }, { s: 2, f: 1, beats: 1 }, { s: 2, f: 0, beats: 1 }, { s: 3, f: 2, beats: 1 },
        { s: 3, f: 0, beats: 1 }, { s: 3, f: 0, beats: 1 }, { s: 3, f: 2, beats: 1 }, { s: 2, f: 0, beats: 1 },
        { s: 2, f: 0, beats: 1.5 }, { s: 3, f: 2, beats: 0.5 }, { s: 3, f: 2, beats: 2 },
      ],
    },
  ],
  piano: [
    {
      id: 'p_twinkle',
      title: '小星星 (右手 C 大调)',
      bpm: 90,
      tip: '用右手拇指放在中央 C (C4)，跟着键盘高亮逐个按键即可弹完。',
      steps: [
        { midi: 60, j: '1', beats: 1 }, { midi: 60, j: '1', beats: 1 }, { midi: 67, j: '5', beats: 1 }, { midi: 67, j: '5', beats: 1 },
        { midi: 69, j: '6', beats: 1 }, { midi: 69, j: '6', beats: 1 }, { midi: 67, j: '5', beats: 2 },
        { midi: 65, j: '4', beats: 1 }, { midi: 65, j: '4', beats: 1 }, { midi: 64, j: '3', beats: 1 }, { midi: 64, j: '3', beats: 1 },
        { midi: 62, j: '2', beats: 1 }, { midi: 62, j: '2', beats: 1 }, { midi: 60, j: '1', beats: 2 },
      ],
    },
    {
      id: 'p_ode',
      title: '欢乐颂 (右手五指)',
      bpm: 98,
      tip: '经典的右手 1–5 指位独立性练习。',
      steps: [
        { midi: 64, j: '3', beats: 1 }, { midi: 64, j: '3', beats: 1 }, { midi: 65, j: '4', beats: 1 }, { midi: 67, j: '5', beats: 1 },
        { midi: 67, j: '5', beats: 1 }, { midi: 65, j: '4', beats: 1 }, { midi: 64, j: '3', beats: 1 }, { midi: 62, j: '2', beats: 1 },
        { midi: 60, j: '1', beats: 1 }, { midi: 60, j: '1', beats: 1 }, { midi: 62, j: '2', beats: 1 }, { midi: 64, j: '3', beats: 1 },
        { midi: 64, j: '3', beats: 1.5 }, { midi: 62, j: '2', beats: 0.5 }, { midi: 62, j: '2', beats: 2 },
      ],
    },
    {
      id: 'p_tigers',
      title: '两只老虎 (节奏入门)',
      bpm: 96,
      tip: '感受 1 拍与 2 拍长音的区别，保持拍点稳定。',
      steps: [
        { midi: 60, j: '1', beats: 1 }, { midi: 62, j: '2', beats: 1 }, { midi: 64, j: '3', beats: 1 }, { midi: 60, j: '1', beats: 1 },
        { midi: 60, j: '1', beats: 1 }, { midi: 62, j: '2', beats: 1 }, { midi: 64, j: '3', beats: 1 }, { midi: 60, j: '1', beats: 1 },
        { midi: 64, j: '3', beats: 1 }, { midi: 65, j: '4', beats: 1 }, { midi: 67, j: '5', beats: 2 },
        { midi: 64, j: '3', beats: 1 }, { midi: 65, j: '4', beats: 1 }, { midi: 67, j: '5', beats: 2 },
      ],
    },
  ],
};

function stepToMidi(inst, step) {
  if (inst === 'piano') return step.midi;
  const arr = inst === 'bass' ? BASS_TUNING : inst === 'ukulele' ? UKE_TUNING : GUITAR_TUNING;
  return arr[step.s - 1] + step.f;
}

function renderMiniBassBoard(el, activeStepObj, settings, isUke = false) {
  const maxF = 12;
  const sGap = 34;
  const nutX = 52;
  const openW = 36;
  const padTop = 26;
  const boardH = sGap * 3;
  const totalH = padTop + boardH + 30;
  const fretXs = [nutX];
  let x = nutX;
  for (let f = 1; f <= maxF; f++) { x += Math.max(42, 66 - f * 1.3); fretXs.push(x); }
  const totalW = x + 22;
  const cxOf = (f) => f === 0 ? nutX - openW / 2 : (fretXs[f - 1] + fretXs[f]) / 2;
  const yOf = (s) => padTop + (s - 1) * sGap;
  const letters = isUke ? UKE_LETTERS : BASS_LETTERS;
  const tuning = isUke ? UKE_TUNING : BASS_TUNING;

  const ns = 'http://www.w3.org/2000/svg';
  const node = (tag, attrs = {}) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const svg = node('svg', { viewBox: `0 0 ${totalW} ${totalH}`, class: 'fretboard-svg' });
  svg.appendChild(node('rect', { x: nutX, y: padTop - 10, width: fretXs[maxF] - nutX, height: boardH + 20, rx: 6, fill: isUke ? '#1c1917' : '#0f172a', stroke: isUke ? '#44403c' : '#1e293b', 'stroke-width': 1.5 }));
  (isUke ? [5, 7, 10] : [3, 5, 7, 9]).forEach(f => svg.appendChild(node('circle', { cx: cxOf(f), cy: padTop + boardH / 2, r: 6, fill: isUke ? '#44403c' : '#1e293b' })));
  svg.appendChild(node('rect', { x: nutX - 4, y: padTop - 10, width: 6, height: boardH + 20, rx: 2, fill: isUke ? '#e7e5e4' : '#94a3b8' }));

  for (let f = 0; f <= maxF; f++) {
    if (f >= 1) svg.appendChild(node('line', { x1: fretXs[f], y1: padTop - 10, x2: fretXs[f], y2: padTop + boardH + 10, stroke: isUke ? '#57534e' : '#334155', 'stroke-width': 2 }));
    const t = node('text', { x: cxOf(f), y: padTop + boardH + 24, 'text-anchor': 'middle', class: `fret-num ${[0,3,5,7,9,10,12].includes(f) ? 'fret-num-marker' : ''}` });
    t.textContent = String(f);
    svg.appendChild(t);
  }
  for (let s = 1; s <= 4; s++) {
    const y = yOf(s);
    svg.appendChild(node('line', { x1: nutX - openW, y1: y, x2: fretXs[maxF], y2: y, stroke: isUke ? '#f5f5f4' : '#cbd5e1', 'stroke-opacity': 0.68, 'stroke-width': isUke ? (1.4 + (s === 3 ? 0.8 : 0.2)) : (1.8 + (s - 1) * 0.7) }));
    const lbl = node('text', { x: 14, y: y + 4, 'text-anchor': 'middle', class: 'string-label' });
    lbl.textContent = `${s}${letters[s - 1]}`;
    svg.appendChild(lbl);
  }
  if (activeStepObj) {
    const cx = cxOf(activeStepObj.f);
    const cy = yOf(activeStepObj.s);
    const midi = tuning[activeStepObj.s - 1] + activeStepObj.f;
    const col = isUke ? '#fbbf24' : '#38bdf8';
    svg.appendChild(node('circle', { cx, cy, r: 16, fill: 'none', stroke: col, 'stroke-width': 2, class: 'pulse-ring' }));
    svg.appendChild(node('circle', { cx, cy, r: 13, fill: col, stroke: '#fff', 'stroke-width': 2 }));
    const t = node('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'fb-note-text', fill: '#020617' });
    t.textContent = getNoteName(getPitchClass(midi), settings.accidental);
    svg.appendChild(t);
  }
  el.innerHTML = '';
  el.appendChild(svg);
}

function renderMiniPianoBoard(el, activeMidi, settings) {
  const min = 55; // G3
  const max = 79; // G5
  const whites = [];
  for (let m = min; m <= max; m++) if (!BLACK_PCS.has(getPitchClass(m))) whites.push(m);
  const wW = 46;
  const wH = 148;
  const bW = 28;
  const bH = 92;
  const ns = 'http://www.w3.org/2000/svg';
  const node = (tag, attrs = {}) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const svg = node('svg', { viewBox: `0 0 ${whites.length * wW} ${wH + 2}`, class: 'piano-svg', style: 'min-width:560px;' });
  const wIdx = new Map();
  whites.forEach((m, i) => {
    wIdx.set(m, i);
    const isHit = m === activeMidi;
    const rect = node('rect', {
      x: i * wW, y: 1, width: wW - 1, height: wH, rx: 4,
      fill: isHit ? '#38bdf8' : (m === 60 ? '#e0f2fe' : '#f8fafc'),
      stroke: '#0f172a', 'stroke-width': 1, class: 'piano-key',
    });
    rect.addEventListener('click', () => guitarAudio.playMidi(m));
    svg.appendChild(rect);
    const t = node('text', { x: i * wW + wW / 2, y: wH - 12, 'text-anchor': 'middle', class: 'piano-label-w', style: 'font-size:11px;', fill: isHit ? '#020617' : '#334155' });
    t.textContent = getNoteName(getPitchClass(m), settings.accidental) + (getPitchClass(m) === 0 ? Math.floor(m / 12) - 1 : '');
    svg.appendChild(t);
  });
  for (let m = min; m <= max; m++) {
    if (!BLACK_PCS.has(getPitchClass(m))) continue;
    const pi = wIdx.get(m - 1);
    if (pi === undefined) continue;
    const isHit = m === activeMidi;
    const rect = node('rect', {
      x: (pi + 1) * wW - bW / 2, y: 1, width: bW, height: bH, rx: 3,
      fill: isHit ? '#38bdf8' : '#0f172a', stroke: '#334155', 'stroke-width': 1, class: 'piano-key',
    });
    rect.addEventListener('click', () => guitarAudio.playMidi(m));
    svg.appendChild(rect);
  }
  el.innerHTML = '';
  el.appendChild(svg);
}

export function createPlayAlongModule(container, getSettings) {
  let inst = 'guitar'; // 'guitar' | 'bass' | 'piano'
  let songIdx = 0;
  let speed = 1.0;
  let playing = false;
  let activeStep = 0;
  let timer = null;

  function stop() {
    playing = false;
    if (timer) { clearTimeout(timer); timer = null; }
  }

  function renderVisualBoard() {
    const settings = getSettings();
    const song = SONGS[inst][songIdx];
    const st = song.steps[activeStep] || song.steps[0];
    const boardEl = container.querySelector('#pa-visual-board');
    if (!boardEl) return;

    if (inst === 'guitar') {
      const midi = stepToMidi('guitar', st);
      const hl = new Map([[`${st.s}-${st.f}`, {
        color: '#38bdf8',
        label: getNoteName(getPitchClass(midi), settings.accidental),
        pulse: true,
      }]]);
      renderFretboard(boardEl, {
        ...settings,
        maxFret: 12,
        highlights: hl,
        onCellClick: ({ midi: m }) => guitarAudio.playMidi(m),
      });
    } else if (inst === 'bass') {
      renderMiniBassBoard(boardEl, st, settings, false);
    } else if (inst === 'ukulele') {
      renderMiniBassBoard(boardEl, st, settings, true);
    } else {
      renderMiniPianoBoard(boardEl, st.midi, settings);
    }
  }

  function updateActiveHighlight() {
    container.querySelectorAll('.pa-step').forEach((el, i) => el.classList.toggle('active', i === activeStep));
    const cur = container.querySelector('.pa-step.active');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    renderVisualBoard();
  }

  function playSong() {
    stop();
    const song = SONGS[inst][songIdx];
    playing = true;
    let idx = 0;
    const tick = () => {
      if (!playing || idx >= song.steps.length) {
        stop();
        render();
        return;
      }
      activeStep = idx;
      const st = song.steps[idx];
      const sec = (60 / (song.bpm * speed)) * st.beats;
      guitarAudio.playMidi(stepToMidi(inst, st), Math.max(0.5, sec * 1.15));
      updateActiveHighlight();
      idx++;
      timer = setTimeout(tick, sec * 1000);
    };
    tick();
  }

  function render() {
    const settings = getSettings();
    const list = SONGS[inst];
    if (songIdx >= list.length) songIdx = 0;
    const song = list[songIdx];
    if (activeStep >= song.steps.length) activeStep = 0;

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${inst === 'guitar' ? 'active' : ''}" data-painst="guitar">吉他跟谱</button>
          <button class="mode-btn ${inst === 'bass' ? 'active' : ''}" data-painst="bass">贝斯跟谱</button>
          <button class="mode-btn ${inst === 'ukulele' ? 'active' : ''}" data-painst="ukulele">尤克里里跟谱</button>
          <button class="mode-btn ${inst === 'piano' ? 'active' : ''}" data-painst="piano">钢琴跟谱</button>
        </div>

        <div class="preset-group">
          ${[0.6, 0.8, 1.0].map(sp => `
            <button class="chip ${speed === sp ? 'active' : ''}" data-pasp="${sp}">${sp}× 速度</button>
          `).join('')}
        </div>

        <div class="prompt-actions">
          <button class="btn ${playing ? 'btn-danger' : 'btn-primary'} btn-sm" id="pa-play-btn">
            ${playing ? '⏹ 停止' : '▶ 自动跟谱示范'}
          </button>
        </div>
      </div>

      <div class="card">
        <div class="note-filter-row" style="margin-bottom:10px;">
          ${list.map((s, i) => `
            <button class="chip ${i === songIdx ? 'active' : ''}" data-pasong="${i}">${s.title}</button>
          `).join('')}
        </div>
        <h3>${song.title} <small style="color:var(--text-muted);font-weight:500;">(${Math.round(song.bpm * speed)} BPM)</small></h3>
        <p class="hint-line" style="margin-bottom:10px;">💡 ${song.tip}</p>

        <div class="fretboard-scroll" style="margin-bottom:12px;">
          <div id="pa-visual-board"></div>
        </div>

        <div class="pa-track">
          ${song.steps.map((st, i) => {
            const midi = stepToMidi(inst, st);
            const noteLbl = getNoteName(getPitchClass(midi), settings.accidental);
            const mainLbl = inst === 'piano' ? `${st.j}` : `${st.s}弦${st.f}品`;
            return `
              <button class="pa-step ${i === activeStep ? 'active' : ''}" data-paidx="${i}">
                <span class="pa-num">${i + 1}</span>
                <strong>${mainLbl}</strong>
                <small>${noteLbl} · ${st.beats}拍</small>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-painst]').forEach(btn => {
      btn.addEventListener('click', () => {
        stop();
        inst = btn.dataset.painst;
        songIdx = 0;
        activeStep = 0;
        render();
      });
    });
    container.querySelectorAll('[data-pasong]').forEach(btn => {
      btn.addEventListener('click', () => {
        stop();
        songIdx = Number(btn.dataset.pasong);
        activeStep = 0;
        render();
      });
    });
    container.querySelectorAll('[data-pasp]').forEach(btn => {
      btn.addEventListener('click', () => {
        speed = Number(btn.dataset.pasp);
        if (playing) playSong();
        else render();
      });
    });
    container.querySelector('#pa-play-btn').addEventListener('click', () => {
      if (playing) { stop(); render(); }
      else playSong();
    });
    container.querySelectorAll('[data-paidx]').forEach(btn => {
      btn.addEventListener('click', () => {
        stop();
        activeStep = Number(btn.dataset.paidx);
        guitarAudio.playMidi(stepToMidi(inst, song.steps[activeStep]));
        updateActiveHighlight();
      });
    });

    renderVisualBoard();
  }

  render();
  return { refresh: render };
}
