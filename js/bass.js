// Bass Guitar module: 4-string / 5-string fretboard memorization, geometry, arpeggios, quiz & groove trainer
import { getPitchClass, formatPitchLabel, getNoteName, getJianpu, isNaturalMidi, KEYS, SCALES } from './music.js';
import { guitarAudio } from './audio.js';

const BASS_TUNINGS = {
  4: { label: '4弦 (E-A-D-G)', midi: [43, 38, 33, 28], letters: ['G', 'D', 'A', 'E'] },
  5: { label: '5弦 (B-E-A-D-G)', midi: [43, 38, 33, 28, 23], letters: ['G', 'D', 'A', 'E', 'B'] },
};

const ARP_SHAPES = [
  { id: 'maj',  label: '大三 (1-3-5)',     intervals: [0, 4, 7, 12] },
  { id: 'min',  label: '小三 (1-b3-5)',    intervals: [0, 3, 7, 12] },
  { id: 'dom7', label: '属七 (1-3-5-b7)',  intervals: [0, 4, 7, 10] },
  { id: 'min7', label: '小七 (1-b3-5-b7)', intervals: [0, 3, 7, 10] },
];

const GROOVES = [
  {
    id: 'r5',
    title: 'Root–5th 摇滚/民谣律动',
    desc: '经典根音 + 五度交替（下 1 弦右 2 品）',
    notes: [
      { s: 4, f: 3 }, { s: 3, f: 5 }, { s: 4, f: 3 }, { s: 3, f: 5 }, // G -> D
      { s: 3, f: 3 }, { s: 2, f: 5 }, { s: 3, f: 3 }, { s: 2, f: 5 }, // C -> G
    ],
  },
  {
    id: 'roct',
    title: 'Root–Octave 放克/迪斯科',
    desc: '根音 + 八度跳跃（下 2 弦右 2 品，全指板不变形）',
    notes: [
      { s: 4, f: 5 }, { s: 2, f: 7 }, { s: 4, f: 5 }, { s: 2, f: 7 }, // A
      { s: 3, f: 5 }, { s: 1, f: 7 }, { s: 3, f: 5 }, { s: 1, f: 7 }, // D
    ],
  },
  {
    id: 'walk',
    title: 'Walking Bass（半音趋近过渡）',
    desc: '2-5-1 爵士行走贝斯：最后一拍用半音滑向下一根音',
    notes: [
      { s: 3, f: 5 }, { s: 2, f: 3 }, { s: 2, f: 5 }, { s: 4, f: 2 }, // Dm -> chromatic F#
      { s: 4, f: 3 }, { s: 3, f: 2 }, { s: 3, f: 5 }, { s: 3, f: 2 }, // G7 -> B
      { s: 3, f: 3 }, { s: 2, f: 2 }, { s: 2, f: 5 }, { s: 2, f: 4 }, // Cmaj7 -> E/G
    ],
  },
];

const INLAYS = new Set([3, 5, 7, 9, 15, 17, 19]);

function renderBassBoard(el, opts) {
  const {
    strings = 4,
    maxFret = 20,
    settings,
    highlights = new Map(),
    lines = [],
    showAllLabels = false,
    onCellClick = null,
  } = opts;

  const cfg = BASS_TUNINGS[strings];
  const nStrings = strings;
  const nutX = 54;
  const openW = 38;
  const padTop = 28;
  const padBottom = 32;
  const sGap = nStrings === 5 ? 32 : 36;
  const boardH = sGap * (nStrings - 1);
  const totalH = padTop + boardH + padBottom;

  const fretXs = [nutX];
  let x = nutX;
  for (let f = 1; f <= maxFret; f++) {
    x += Math.max(38, 64 - f * 1.15);
    fretXs.push(x);
  }
  const totalW = x + 22;
  const cxOf = (f) => f === 0 ? nutX - openW / 2 : (fretXs[f - 1] + fretXs[f]) / 2;
  const yOf = (s) => padTop + (s - 1) * sGap;

  const ns = 'http://www.w3.org/2000/svg';
  const node = (tag, attrs = {}) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  const svg = node('svg', { viewBox: `0 0 ${totalW} ${totalH}`, class: 'fretboard-svg', role: 'img', 'aria-label': '贝斯交互指板' });

  // Board bg
  svg.appendChild(node('rect', {
    x: nutX, y: padTop - 10, width: fretXs[maxFret] - nutX, height: boardH + 20, rx: 6,
    fill: '#0f172a', stroke: '#1e293b', 'stroke-width': 1.5,
  }));

  // Inlays
  const midY = padTop + boardH / 2;
  for (let f = 1; f <= maxFret; f++) {
    if (INLAYS.has(f)) {
      svg.appendChild(node('circle', { cx: cxOf(f), cy: midY, r: 6.5, fill: '#1e293b', stroke: '#334155' }));
    } else if (f === 12) {
      svg.appendChild(node('circle', { cx: cxOf(f), cy: midY - sGap * 0.9, r: 6.5, fill: '#1e293b', stroke: '#475569' }));
      svg.appendChild(node('circle', { cx: cxOf(f), cy: midY + sGap * 0.9, r: 6.5, fill: '#1e293b', stroke: '#475569' }));
    }
  }

  // Nut
  svg.appendChild(node('rect', { x: nutX - 4, y: padTop - 10, width: 6, height: boardH + 20, rx: 2, fill: '#94a3b8' }));

  // Frets & nums
  for (let f = 0; f <= maxFret; f++) {
    if (f >= 1) {
      svg.appendChild(node('line', { x1: fretXs[f], y1: padTop - 10, x2: fretXs[f], y2: padTop + boardH + 10, stroke: '#334155', 'stroke-width': 2 }));
    }
    const isM = f === 0 || f === 12 || INLAYS.has(f);
    const t = node('text', { x: cxOf(f), y: padTop + boardH + 24, 'text-anchor': 'middle', class: `fret-num ${isM ? 'fret-num-marker' : ''}` });
    t.textContent = String(f);
    svg.appendChild(t);
  }

  // Thicker wound bass strings
  for (let s = 1; s <= nStrings; s++) {
    const y = yOf(s);
    svg.appendChild(node('line', {
      x1: nutX - openW, y1: y, x2: fretXs[maxFret], y2: y,
      stroke: '#cbd5e1', 'stroke-opacity': 0.65, 'stroke-width': 1.8 + (s - 1) * 0.72,
    }));
    const lbl = node('text', { x: 14, y: y + 4, 'text-anchor': 'middle', class: 'string-label' });
    lbl.textContent = `${s}${cfg.letters[s - 1]}`;
    svg.appendChild(lbl);
  }

  // Lines
  for (const ln of lines) {
    svg.appendChild(node('line', {
      x1: cxOf(ln.from.f), y1: yOf(ln.from.s), x2: cxOf(ln.to.f), y2: yOf(ln.to.s),
      stroke: ln.color || '#38bdf8', 'stroke-width': 2.6, 'stroke-dasharray': ln.dashed ? '6 4' : 'none',
    }));
  }

  // Cells
  for (let s = 1; s <= nStrings; s++) {
    const cy = yOf(s);
    for (let f = 0; f <= maxFret; f++) {
      const cx = cxOf(f);
      const midi = cfg.midi[s - 1] + f;
      const hl = highlights.get(`${s}-${f}`);
      const g = node('g', { class: onCellClick ? 'fb-cell fb-clickable' : 'fb-cell' });
      const hitW = f === 0 ? openW - 2 : fretXs[f] - fretXs[f - 1];
      g.appendChild(node('rect', { x: cx - hitW / 2, y: cy - sGap / 2, width: hitW, height: sGap, fill: 'transparent' }));

      if (hl) {
        g.appendChild(node('circle', {
          cx, cy, r: 12.5, fill: hl.color || '#38bdf8',
          stroke: hl.ring || '#fff', 'stroke-width': hl.ring ? 2 : 1.2,
        }));
        const t = node('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'fb-note-text', fill: '#020617' });
        t.textContent = hl.label !== undefined ? hl.label : formatPitchLabel(midi, settings);
        g.appendChild(t);
      } else if (showAllLabels) {
        const nat = isNaturalMidi(midi);
        g.appendChild(node('circle', { cx, cy, r: 10.5, fill: nat ? 'rgba(30,41,59,0.92)' : 'rgba(15,23,42,0.85)', stroke: nat ? '#475569' : '#334155' }));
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

export function createBassModule(container, getSettings) {
  let strings = 4;
  let mode = 'learn';     // 'learn' | 'quiz' | 'groove' | 'explore'
  let lesson = 'geometry'; // 'landmarks' | 'geometry' | 'arp'
  let anchor = { s: 4, f: 5 }; // A1
  let arpId = 'maj';
  let scaleId = 'pent_min';
  let scaleRoot = 9; // A

  // Quiz state
  let quizKind = 'look'; // 'look' | 'ear'
  let currentQ = null;
  let feedback = null;
  let streak = 0;

  // Groove playback
  let grooveTimer = null;
  let playingGrooveId = null;

  function stopGroove() {
    if (grooveTimer) { clearTimeout(grooveTimer); grooveTimer = null; }
    playingGrooveId = null;
  }

  function playGroove(g) {
    stopGroove();
    playingGrooveId = g.id;
    const cfg = BASS_TUNINGS[strings];
    let idx = 0;
    const step = () => {
      if (playingGrooveId !== g.id || idx >= g.notes.length) {
        playingGrooveId = null;
        return;
      }
      const n = g.notes[idx];
      const s = Math.min(strings, n.s);
      const midi = cfg.midi[s - 1] + n.f;
      guitarAudio.playMidi(midi, 0.85);
      // Highlight on groove board
      const hl = new Map([[`${s}-${n.f}`, { color: '#fbbf24', label: formatPitchLabel(midi, getSettings()) }]]);
      const fb = container.querySelector('#bass-fb');
      if (fb) renderBassBoard(fb, { strings, maxFret: 12, settings: getSettings(), highlights: hl });
      idx++;
      grooveTimer = setTimeout(step, 380);
    };
    step();
  }

  function pickQ() {
    const cfg = BASS_TUNINGS[strings];
    for (let i = 0; i < 100; i++) {
      const s = 1 + Math.floor(Math.random() * strings);
      const f = Math.floor(Math.random() * 13);
      const midi = cfg.midi[s - 1] + f;
      if (!isNaturalMidi(midi)) continue;
      return { s, f, midi, pc: getPitchClass(midi) };
    }
    return { s: strings, f: 5, midi: 33, pc: 9 };
  }

  function nextQ() {
    currentQ = pickQ();
    feedback = null;
    render();
    if (quizKind === 'ear') setTimeout(() => guitarAudio.playMidi(currentQ.midi), 120);
  }

  function render() {
    const settings = getSettings();
    const cfg = BASS_TUNINGS[strings];
    const maxF = Math.min(24, settings.maxFret || 22);
    if (mode === 'quiz' && !currentQ) currentQ = pickQ();

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'learn' ? 'active' : ''}" data-bmode="learn">贝斯教学</button>
          <button class="mode-btn ${mode === 'quiz' ? 'active' : ''}" data-bmode="quiz">指板测验</button>
          <button class="mode-btn ${mode === 'groove' ? 'active' : ''}" data-bmode="groove">经典律动</button>
          <button class="mode-btn ${mode === 'explore' ? 'active' : ''}" data-bmode="explore">自由探索</button>
        </div>

        <div class="preset-group">
          <button class="chip ${strings === 4 ? 'active' : ''}" data-bstr="4">4弦 (E-A-D-G)</button>
          <button class="chip ${strings === 5 ? 'active' : ''}" data-bstr="5">5弦 (B-E-A-D-G)</button>
        </div>

        ${mode === 'quiz' ? `<div class="streak-badge">连击 <strong>${streak}</strong></div>` : ''}
      </div>
      <div id="bass-body"></div>
    `;

    container.querySelectorAll('[data-bmode]').forEach(btn => {
      btn.addEventListener('click', () => { stopGroove(); mode = btn.dataset.bmode; if (mode === 'quiz') nextQ(); else render(); });
    });
    container.querySelectorAll('[data-bstr]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopGroove();
        strings = Number(btn.dataset.bstr);
        anchor = { s: strings, f: 5 };
        if (mode === 'quiz') nextQ(); else render();
      });
    });

    const body = container.querySelector('#bass-body');

    if (mode === 'learn') {
      body.innerHTML = `
        <div class="card">
          <div class="lesson-controls">
            <button class="chip ${lesson === 'geometry' ? 'active' : ''}" data-bl="geometry">八度 & 五度形状</button>
            <button class="chip ${lesson === 'landmarks' ? 'active' : ''}" data-bl="landmarks">E/A 弦地标音</button>
            <button class="chip ${lesson === 'arp' ? 'active' : ''}" data-bl="arp">常用琶音指型</button>
            ${lesson === 'arp' ? ARP_SHAPES.map(a => `<button class="chip ${arpId === a.id ? 'active' : ''}" data-arp="${a.id}">${a.label}</button>`).join('') : ''}
          </div>
          <p class="hint-line" id="bass-desc" style="margin-bottom:10px;"></p>
          <div class="fretboard-scroll"><div id="bass-fb"></div></div>
        </div>
      `;
      body.querySelectorAll('[data-bl]').forEach(btn => btn.addEventListener('click', () => { lesson = btn.dataset.bl; render(); }));
      body.querySelectorAll('[data-arp]').forEach(btn => btn.addEventListener('click', () => { arpId = btn.dataset.arp; render(); }));

      const hl = new Map();
      const lines = [];
      const descEl = body.querySelector('#bass-desc');

      if (lesson === 'landmarks') {
        descEl.innerHTML = '贝斯全指板都是<strong>纯四度</strong>（没有吉他的 B 弦偏移！）。先熟记低音 <strong>E 弦与 A 弦</strong>的 0/3/5/7/10/12 品路标音。';
        for (const s of [strings, strings - 1]) {
          for (const f of [0, 3, 5, 7, 10, 12]) {
            const m = cfg.midi[s - 1] + f;
            hl.set(`${s}-${f}`, { color: s === strings ? '#38bdf8' : '#a78bfa', label: formatPitchLabel(m, settings) });
          }
        }
      } else if (lesson === 'geometry') {
        const baseM = cfg.midi[anchor.s - 1] + anchor.f;
        descEl.innerHTML = `点击指板切换根音：<strong>绿色=根音</strong>，<strong>琥珀色=五度（下1弦右2品）</strong>，<strong>青色=八度（下2弦右2品）</strong>，平移到任意弦永远不变形！`;
        hl.set(`${anchor.s}-${anchor.f}`, { color: '#34d399', label: formatPitchLabel(baseM, settings) });
        if (anchor.s - 1 >= 1 && anchor.f + 2 <= maxF) {
          hl.set(`${anchor.s - 1}-${anchor.f + 2}`, { color: '#fbbf24', label: '5th' });
          lines.push({ from: { s: anchor.s, f: anchor.f }, to: { s: anchor.s - 1, f: anchor.f + 2 }, color: '#fbbf24' });
        }
        if (anchor.s - 2 >= 1 && anchor.f + 2 <= maxF) {
          hl.set(`${anchor.s - 2}-${anchor.f + 2}`, { color: '#38bdf8', label: '8va' });
          lines.push({ from: { s: anchor.s, f: anchor.f }, to: { s: anchor.s - 2, f: anchor.f + 2 }, color: '#38bdf8', dashed: true });
        }
      } else {
        const arp = ARP_SHAPES.find(a => a.id === arpId) || ARP_SHAPES[0];
        const rootM = cfg.midi[anchor.s - 1] + anchor.f;
        descEl.innerHTML = `当前演示 <strong>${arp.label}</strong> 贝斯琶音（根音 ${getNoteName(getPitchClass(rootM), settings.accidental)}）。点击指板可换根音试听。`;
        const pcs = new Set(arp.intervals.map(iv => (getPitchClass(rootM) + iv) % 12));
        for (let s = 1; s <= strings; s++) {
          for (let f = Math.max(0, anchor.f - 2); f <= Math.min(maxF, anchor.f + 5); f++) {
            const m = cfg.midi[s - 1] + f;
            const pc = getPitchClass(m);
            if (pcs.has(pc)) {
              hl.set(`${s}-${f}`, { color: pc === getPitchClass(rootM) ? '#fbbf24' : '#38bdf8', label: formatPitchLabel(m, settings) });
            }
          }
        }
      }

      renderBassBoard(body.querySelector('#bass-fb'), {
        strings, maxFret: maxF, settings, highlights: hl, lines,
        onCellClick: ({ string, fret, midi }) => {
          guitarAudio.playMidi(midi);
          if (lesson === 'geometry' || lesson === 'arp') { anchor = { s: string, f: fret }; render(); }
        },
      });
    } else if (mode === 'quiz') {
      body.innerHTML = `
        <div class="card quiz-stage">
          <div class="prompt-bar">
            <div class="prompt-text">
              <div class="note-filter-row" style="margin-bottom:6px;">
                <button class="chip ${quizKind === 'look' ? 'active' : ''}" data-bqk="look">看位答音</button>
                <button class="chip ${quizKind === 'ear' ? 'active' : ''}" data-bqk="ear">听音辨位</button>
              </div>
              <h2>${quizKind === 'look' ? `贝斯 <strong>${currentQ.s}弦 ${currentQ.f}品</strong> 是什么音？` : '请听音并在贝斯指板上点出相同音高'}</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-secondary" id="bq-play">🔊 ${quizKind === 'ear' ? '重播' : '试听'}</button>
              <button class="btn btn-primary" id="bq-next">下一题 →</button>
            </div>
          </div>
          ${feedback ? `<div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>` : ''}
          <div class="fretboard-scroll"><div id="bass-fb"></div></div>
          ${quizKind === 'look' ? `<div class="answer-grid" id="bq-ans"></div>` : ''}
        </div>
      `;
      body.querySelectorAll('[data-bqk]').forEach(btn => btn.addEventListener('click', () => { quizKind = btn.dataset.bqk; nextQ(); }));
      body.querySelector('#bq-play').addEventListener('click', () => guitarAudio.playMidi(currentQ.midi));
      body.querySelector('#bq-next').addEventListener('click', nextQ);

      const hl = new Map();
      if (quizKind === 'look') {
        hl.set(`${currentQ.s}-${currentQ.f}`, { color: feedback ? (feedback.ok ? '#34d399' : '#fb7185') : '#38bdf8', label: feedback ? formatPitchLabel(currentQ.midi, settings) : '?' });
      } else if (feedback) {
        hl.set(`${currentQ.s}-${currentQ.f}`, { color: '#34d399', label: formatPitchLabel(currentQ.midi, settings) });
      }

      renderBassBoard(body.querySelector('#bass-fb'), {
        strings, maxFret: 12, settings, highlights: hl,
        onCellClick: ({ midi }) => {
          guitarAudio.playMidi(midi);
          if (quizKind !== 'ear' || feedback) return;
          const ok = midi === currentQ.midi;
          if (ok) streak++; else streak = 0;
          guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
          feedback = { ok, msg: ok ? `回答正确！正是 ${formatPitchLabel(currentQ.midi, settings)}` : `答错了，目标是 ${currentQ.s}弦 ${currentQ.f}品 (${formatPitchLabel(currentQ.midi, settings)})` };
          render();
          if (ok) setTimeout(() => { if (feedback?.ok) nextQ(); }, 1000);
        },
      });

      if (quizKind === 'look') {
        const grid = body.querySelector('#bq-ans');
        grid.innerHTML = [0,2,4,5,7,9,11].map(pc => {
          const lbl = settings.notation === 'jianpu' ? getJianpu(pc, settings.keyPc, settings.accidental) : getNoteName(pc, settings.accidental);
          return `<button class="ans-btn ${feedback && pc === currentQ.pc ? 'ans-correct' : ''}" data-bpc="${pc}" ${feedback ? 'disabled' : ''}>${lbl}</button>`;
        }).join('');
        grid.querySelectorAll('[data-bpc]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (feedback) return;
            const ok = Number(btn.dataset.bpc) === currentQ.pc;
            if (ok) streak++; else streak = 0;
            guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
            guitarAudio.playMidi(currentQ.midi);
            feedback = { ok, msg: ok ? `回答正确！${formatPitchLabel(currentQ.midi, settings)}` : `答错了，正确答案是 ${formatPitchLabel(currentQ.midi, settings)}` };
            render();
            if (ok) setTimeout(() => { if (feedback?.ok) nextQ(); }, 1000);
          });
        });
      }
    } else if (mode === 'groove') {
      body.innerHTML = `
        <div class="card">
          <h3>贝斯经典律动练习（建议搭配工具箱节拍器）</h3>
          <div class="interval-grid" style="margin-bottom:14px;">
            ${GROOVES.map(g => `
              <div class="interval-card" style="cursor:default;">
                <div class="iv-head"><strong>${g.title}</strong></div>
                <div class="iv-meta" style="margin-bottom:8px;">${g.desc}</div>
                <button class="btn btn-primary btn-sm" data-play-groove="${g.id}">▶ 播放示范</button>
              </div>
            `).join('')}
          </div>
          <div class="fretboard-scroll"><div id="bass-fb"></div></div>
        </div>
      `;
      renderBassBoard(body.querySelector('#bass-fb'), { strings, maxFret: 12, settings, onCellClick: ({ midi }) => guitarAudio.playMidi(midi) });
      body.querySelectorAll('[data-play-groove]').forEach(btn => {
        btn.addEventListener('click', () => {
          const g = GROOVES.find(x => x.id === btn.dataset.playGroove);
          if (g) playGroove(g);
        });
      });
    } else {
      const sc = SCALES.find(x => x.id === scaleId);
      const hl = new Map();
      if (sc && sc.intervals.length) {
        const pcs = new Set(sc.intervals.map(iv => (scaleRoot + iv) % 12));
        for (let s = 1; s <= strings; s++) {
          for (let f = 0; f <= maxF; f++) {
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
              <select id="bexp-root">${KEYS.map(k => `<option value="${k.pc}" ${k.pc === scaleRoot ? 'selected' : ''}>${k.label}</option>`).join('')}</select>
              <select id="bexp-scale">${SCALES.map(x => `<option value="${x.id}" ${x.id === scaleId ? 'selected' : ''}>${x.label}</option>`).join('')}</select>
            </label>
          </div>
          <div class="fretboard-scroll"><div id="bass-fb"></div></div>
        </div>
      `;
      body.querySelector('#bexp-root').addEventListener('change', (e) => { scaleRoot = Number(e.target.value); render(); });
      body.querySelector('#bexp-scale').addEventListener('change', (e) => { scaleId = e.target.value; render(); });
      renderBassBoard(body.querySelector('#bass-fb'), { strings, maxFret: maxF, settings, showAllLabels: true, highlights: hl, onCellClick: ({ midi }) => guitarAudio.playMidi(midi) });
    }
  }

  render();
  return { refresh: render };
}
