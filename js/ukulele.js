// Ukulele Module (尤克里里): High-G / Low-G tuning, 12 common chords with strum, interactive board & quiz
import { guitarAudio } from './audio.js';
import { getPitchClass, formatPitchLabel, getNoteName, getJianpu, isNaturalMidi, KEYS, SCALES } from './music.js';

const UKE_TUNINGS = {
  high: { label: 'High G (标准 G-C-E-A)', midi: [69, 64, 60, 67], letters: ['A', 'E', 'C', 'G'] }, // 1..4
  low:  { label: 'Low G (低音 G-C-E-A)',  midi: [69, 64, 60, 55], letters: ['A', 'E', 'C', 'G'] },
};

// frets: [4th(G), 3rd(C), 2nd(E), 1st(A)]
const UKE_CHORDS = [
  { id: 'C',     name: 'C',     full: 'C 大三',  rootPc: 0, frets: [0,0,0,3], fingers: [0,0,0,3] },
  { id: 'Am',    name: 'Am',    full: 'A 小三',  rootPc: 9, frets: [2,0,0,0], fingers: [2,0,0,0] },
  { id: 'F',     name: 'F',     full: 'F 大三',  rootPc: 5, frets: [2,0,1,0], fingers: [2,0,1,0] },
  { id: 'G',     name: 'G',     full: 'G 大三',  rootPc: 7, frets: [0,2,3,2], fingers: [0,1,3,2] },
  { id: 'Em',    name: 'Em',    full: 'E 小三',  rootPc: 4, frets: [0,4,3,2], fingers: [0,3,2,1] },
  { id: 'Dm',    name: 'Dm',    full: 'D 小三',  rootPc: 2, frets: [2,2,1,0], fingers: [2,3,1,0] },
  { id: 'D',     name: 'D',     full: 'D 大三',  rootPc: 2, frets: [2,2,2,0], fingers: [1,2,3,0] },
  { id: 'A',     name: 'A',     full: 'A 大三',  rootPc: 9, frets: [2,1,0,0], fingers: [2,1,0,0] },
  { id: 'G7',    name: 'G7',    full: 'G 属七',  rootPc: 7, frets: [0,2,1,2], fingers: [0,2,1,3] },
  { id: 'C7',    name: 'C7',    full: 'C 属七',  rootPc: 0, frets: [0,0,0,1], fingers: [0,0,0,1] },
  { id: 'A7',    name: 'A7',    full: 'A 属七',  rootPc: 9, frets: [0,1,0,0], fingers: [0,1,0,0] },
  { id: 'Fmaj7', name: 'Fmaj7', full: 'F 大七',  rootPc: 5, frets: [5,4,5,3], fingers: [3,2,4,1] },
];

function strumUke(chord, tuningKey, arp = false) {
  const cfg = UKE_TUNINGS[tuningKey];
  const stepMs = arp ? 160 : 30;
  for (let i = 0; i < 4; i++) {
    const f = chord.frets[i];
    const stringNum = 4 - i; // 4 -> 1
    const midi = cfg.midi[stringNum - 1] + f;
    setTimeout(() => guitarAudio.playMidi(midi, arp ? 1.8 : 2.1), i * stepMs);
  }
}

function buildUkeChordSvg(chord, tuningKey) {
  const cfg = UKE_TUNINGS[tuningKey];
  const w = 96;
  const h = 118;
  const left = 18;
  const top = 24;
  const sGap = 20;
  const fGap = 18;
  const maxF = Math.max(...chord.frets);
  const baseF = maxF <= 4 ? 1 : Math.min(...chord.frets.filter(f => f > 0));

  let s = `<svg viewBox="0 0 ${w} ${h}" class="chord-svg" aria-label="${chord.name} 尤克里里和弦">`;
  if (baseF === 1) {
    s += `<rect x="${left - 1}" y="${top - 3}" width="${sGap * 3 + 2}" height="5" rx="1" fill="#e2e8f0"/>`;
  } else {
    s += `<text x="${left - 10}" y="${top + fGap * 0.72}" text-anchor="middle" font-size="10" fill="#fbbf24" font-weight="800">${baseF}</text>`;
  }
  for (let r = 0; r <= 4; r++) {
    s += `<line x1="${left}" y1="${top + r * fGap}" x2="${left + sGap * 3}" y2="${top + r * fGap}" stroke="#475569" stroke-width="1.3"/>`;
  }
  for (let i = 0; i < 4; i++) {
    const x = left + i * sGap;
    s += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + fGap * 4}" stroke="#cbd5e1" stroke-width="1.4"/>`;
  }
  for (let i = 0; i < 4; i++) {
    const f = chord.frets[i];
    const fing = chord.fingers[i];
    const x = left + i * sGap;
    const stringNum = 4 - i;
    const midi = cfg.midi[stringNum - 1] + f;
    const isRoot = getPitchClass(midi) === chord.rootPc;
    if (f === 0) {
      s += `<circle cx="${x}" cy="${top - 12}" r="4" fill="none" stroke="${isRoot ? '#38bdf8' : '#cbd5e1'}" stroke-width="1.6"/>`;
    } else {
      const y = top + (f - baseF + 0.5) * fGap;
      s += `<circle cx="${x}" cy="${y}" r="6.8" fill="${isRoot ? '#38bdf8' : '#e2e8f0'}"/>`;
      if (fing > 0) s += `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#020617">${fing}</text>`;
    }
  }
  s += `</svg>`;
  return s;
}

function renderUkeBoard(el, { tuningKey, settings, highlights = new Map(), showAllLabels = false, onCellClick = null }) {
  const cfg = UKE_TUNINGS[tuningKey];
  const maxF = 15;
  const sGap = 36;
  const nutX = 52;
  const openW = 36;
  const padTop = 26;
  const boardH = sGap * 3;
  const totalH = padTop + boardH + 30;
  const fretXs = [nutX];
  let x = nutX;
  for (let f = 1; f <= maxF; f++) { x += Math.max(40, 66 - f * 1.3); fretXs.push(x); }
  const totalW = x + 22;
  const cxOf = (f) => f === 0 ? nutX - openW / 2 : (fretXs[f - 1] + fretXs[f]) / 2;
  const yOf = (s) => padTop + (s - 1) * sGap;

  const ns = 'http://www.w3.org/2000/svg';
  const node = (tag, attrs = {}) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  const svg = node('svg', { viewBox: `0 0 ${totalW} ${totalH}`, class: 'fretboard-svg' });
  svg.appendChild(node('rect', { x: nutX, y: padTop - 10, width: fretXs[maxF] - nutX, height: boardH + 20, rx: 6, fill: '#1c1917', stroke: '#44403c', 'stroke-width': 1.5 }));
  [5, 7, 10, 15].forEach(f => svg.appendChild(node('circle', { cx: cxOf(f), cy: padTop + boardH / 2, r: 6, fill: '#44403c' })));
  svg.appendChild(node('circle', { cx: cxOf(12), cy: padTop + boardH / 2 - sGap * 0.8, r: 6, fill: '#57534e' }));
  svg.appendChild(node('circle', { cx: cxOf(12), cy: padTop + boardH / 2 + sGap * 0.8, r: 6, fill: '#57534e' }));
  svg.appendChild(node('rect', { x: nutX - 4, y: padTop - 10, width: 6, height: boardH + 20, rx: 2, fill: '#e7e5e4' }));

  for (let f = 0; f <= maxF; f++) {
    if (f >= 1) svg.appendChild(node('line', { x1: fretXs[f], y1: padTop - 10, x2: fretXs[f], y2: padTop + boardH + 10, stroke: '#57534e', 'stroke-width': 2 }));
    const t = node('text', { x: cxOf(f), y: padTop + boardH + 24, 'text-anchor': 'middle', class: `fret-num ${[0,5,7,10,12,15].includes(f) ? 'fret-num-marker' : ''}` });
    t.textContent = String(f);
    svg.appendChild(t);
  }
  for (let s = 1; s <= 4; s++) {
    const y = yOf(s);
    svg.appendChild(node('line', { x1: nutX - openW, y1: y, x2: fretXs[maxF], y2: y, stroke: '#f5f5f4', 'stroke-opacity': 0.72, 'stroke-width': 1.4 + (s === 3 ? 0.8 : 0.2) }));
    const lbl = node('text', { x: 14, y: y + 4, 'text-anchor': 'middle', class: 'string-label' });
    lbl.textContent = `${s}${cfg.letters[s - 1]}`;
    svg.appendChild(lbl);
  }
  for (let s = 1; s <= 4; s++) {
    const cy = yOf(s);
    for (let f = 0; f <= maxF; f++) {
      const cx = cxOf(f);
      const midi = cfg.midi[s - 1] + f;
      const hl = highlights.get(`${s}-${f}`);
      const g = node('g', { class: onCellClick ? 'fb-cell fb-clickable' : 'fb-cell' });
      const hitW = f === 0 ? openW - 2 : fretXs[f] - fretXs[f - 1];
      g.appendChild(node('rect', { x: cx - hitW / 2, y: cy - sGap / 2, width: hitW, height: sGap, fill: 'transparent' }));
      if (hl) {
        g.appendChild(node('circle', { cx, cy, r: 12.5, fill: hl.color || '#fbbf24', stroke: '#fff', 'stroke-width': 1.5 }));
        const t = node('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'fb-note-text', fill: '#020617' });
        t.textContent = hl.label !== undefined ? hl.label : formatPitchLabel(midi, settings);
        g.appendChild(t);
      } else if (showAllLabels) {
        const nat = isNaturalMidi(midi);
        g.appendChild(node('circle', { cx, cy, r: 10.5, fill: nat ? 'rgba(41,37,36,0.92)' : 'rgba(28,25,23,0.8)', stroke: nat ? '#78716c' : '#44403c' }));
        const t = node('text', { x: cx, y: cy + 3.5, 'text-anchor': 'middle', class: `fb-note-sub ${nat ? '' : 'fb-note-acc'}` });
        t.textContent = formatPitchLabel(midi, settings);
        g.appendChild(t);
      }
      if (onCellClick) g.addEventListener('click', () => onCellClick({ string: s, fret: f, midi }));
      svg.appendChild(g);
    }
  }
  el.innerHTML = '';
  el.appendChild(svg);
}

export function createUkuleleModule(container, getSettings) {
  let mode = 'chords'; // 'chords' | 'board' | 'quiz'
  let tuningKey = 'high';
  let arp = false;
  let scaleId = 'major';
  let scaleRoot = 0;
  let currentQ = null;
  let feedback = null;
  let streak = 0;

  function pickQ() {
    const cfg = UKE_TUNINGS[tuningKey];
    for (let i = 0; i < 80; i++) {
      const s = 1 + Math.floor(Math.random() * 4);
      const f = Math.floor(Math.random() * 13);
      const midi = cfg.midi[s - 1] + f;
      if (!isNaturalMidi(midi)) continue;
      return { s, f, midi, pc: getPitchClass(midi) };
    }
    return { s: 1, f: 3, midi: 72, pc: 0 };
  }

  function nextQ() { currentQ = pickQ(); feedback = null; render(); }

  function render() {
    const settings = getSettings();
    const cfg = UKE_TUNINGS[tuningKey];
    if (mode === 'quiz' && !currentQ) currentQ = pickQ();

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'chords' ? 'active' : ''}" data-umode="chords">常用和弦</button>
          <button class="mode-btn ${mode === 'board' ? 'active' : ''}" data-umode="board">指板与音阶</button>
          <button class="mode-btn ${mode === 'quiz' ? 'active' : ''}" data-umode="quiz">随机测验</button>
        </div>
        <div class="preset-group">
          <button class="chip ${tuningKey === 'high' ? 'active' : ''}" data-ut="high">High G 标准</button>
          <button class="chip ${tuningKey === 'low' ? 'active' : ''}" data-ut="low">Low G 低音</button>
        </div>
        ${mode === 'chords' ? `
          <div class="preset-group">
            <button class="chip ${!arp ? 'active' : ''}" data-uarp="0">扫弦</button>
            <button class="chip ${arp ? 'active' : ''}" data-uarp="1">分解</button>
          </div>
        ` : mode === 'quiz' ? `<div class="streak-badge">连击 <strong>${streak}</strong></div>` : ''}
      </div>
      <div id="uke-body"></div>
    `;

    container.querySelectorAll('[data-umode]').forEach(btn => btn.addEventListener('click', () => { mode = btn.dataset.umode; if (mode === 'quiz') nextQ(); else render(); }));
    container.querySelectorAll('[data-ut]').forEach(btn => btn.addEventListener('click', () => { tuningKey = btn.dataset.ut; render(); }));
    container.querySelectorAll('[data-uarp]').forEach(btn => btn.addEventListener('click', () => { arp = btn.dataset.uarp === '1'; render(); }));

    const body = container.querySelector('#uke-body');

    if (mode === 'chords') {
      body.innerHTML = `
        <div class="card">
          <h3>尤克里里常用和弦（点击卡片试听）</h3>
          <p class="hint-line">标准 G–C–E–A 四弦定弦，蓝色圆点为根音，数字 <code>1/2/3/4</code> 为推荐指法。</p>
          <div class="chord-grid">
            ${UKE_CHORDS.map(ch => `
              <button class="chord-card" data-play-uke="${ch.id}">
                <div class="chord-title"><strong>${ch.name}</strong><small>${ch.full}</small></div>
                ${buildUkeChordSvg(ch, tuningKey)}
              </button>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-play-uke]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ch = UKE_CHORDS.find(c => c.id === btn.dataset.playUke);
          if (ch) strumUke(ch, tuningKey, arp);
        });
      });
    } else if (mode === 'board') {
      const sc = SCALES.find(x => x.id === scaleId);
      const hl = new Map();
      if (sc && sc.intervals.length) {
        const pcs = new Set(sc.intervals.map(iv => (scaleRoot + iv) % 12));
        for (let s = 1; s <= 4; s++) {
          for (let f = 0; f <= 15; f++) {
            const m = cfg.midi[s - 1] + f;
            const pc = getPitchClass(m);
            if (pcs.has(pc)) hl.set(`${s}-${f}`, { color: pc === scaleRoot ? '#fbbf24' : '#38bdf8', label: formatPitchLabel(m, settings) });
          }
        }
      }
      body.innerHTML = `
        <div class="card">
          <div class="lesson-controls">
            <label class="inline-ctrl">音阶叠加：
              <select id="uke-root">${KEYS.map(k => `<option value="${k.pc}" ${k.pc === scaleRoot ? 'selected' : ''}>${k.label}</option>`).join('')}</select>
              <select id="uke-scale">${SCALES.map(x => `<option value="${x.id}" ${x.id === scaleId ? 'selected' : ''}>${x.label}</option>`).join('')}</select>
            </label>
          </div>
          <div class="fretboard-scroll"><div id="uke-fb"></div></div>
        </div>
      `;
      body.querySelector('#uke-root').addEventListener('change', (e) => { scaleRoot = Number(e.target.value); render(); });
      body.querySelector('#uke-scale').addEventListener('change', (e) => { scaleId = e.target.value; render(); });
      renderUkeBoard(body.querySelector('#uke-fb'), { tuningKey, settings, showAllLabels: true, highlights: hl, onCellClick: ({ midi }) => guitarAudio.playMidi(midi) });
    } else {
      body.innerHTML = `
        <div class="card quiz-stage">
          <div class="prompt-bar">
            <div class="prompt-text">
              <h2>尤克里里 <strong>${currentQ.s}弦 ${currentQ.f}品</strong> 是什么音？</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-secondary" id="uq-play">🔊 听一下</button>
              <button class="btn btn-primary" id="uq-next">下一题 →</button>
            </div>
          </div>
          ${feedback ? `<div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>` : ''}
          <div class="fretboard-scroll"><div id="uke-fb"></div></div>
          <div class="answer-grid" id="uq-ans"></div>
        </div>
      `;
      body.querySelector('#uq-play').addEventListener('click', () => guitarAudio.playMidi(currentQ.midi));
      body.querySelector('#uq-next').addEventListener('click', nextQ);
      const hl = new Map([[`${currentQ.s}-${currentQ.f}`, { color: feedback ? (feedback.ok ? '#34d399' : '#fb7185') : '#fbbf24', label: feedback ? formatPitchLabel(currentQ.midi, settings) : '?' }]]);
      renderUkeBoard(body.querySelector('#uke-fb'), { tuningKey, settings, highlights: hl, onCellClick: ({ midi }) => guitarAudio.playMidi(midi) });

      const grid = body.querySelector('#uq-ans');
      grid.innerHTML = [0,2,4,5,7,9,11].map(pc => {
        const lbl = settings.notation === 'jianpu' ? getJianpu(pc, settings.keyPc, settings.accidental) : getNoteName(pc, settings.accidental);
        return `<button class="ans-btn ${feedback && pc === currentQ.pc ? 'ans-correct' : ''}" data-upc="${pc}" ${feedback ? 'disabled' : ''}>${lbl}</button>`;
      }).join('');
      grid.querySelectorAll('[data-upc]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (feedback) return;
          const ok = Number(btn.dataset.upc) === currentQ.pc;
          if (ok) streak++; else streak = 0;
          guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
          guitarAudio.playMidi(currentQ.midi);
          feedback = { ok, msg: ok ? `回答正确！${formatPitchLabel(currentQ.midi, settings)}` : `答错了，正确答案是 ${formatPitchLabel(currentQ.midi, settings)}` };
          render();
          if (ok) setTimeout(() => { if (feedback?.ok) nextQ(); }, 1000);
        });
      });
    }
  }

  render();
  return { refresh: render };
}
