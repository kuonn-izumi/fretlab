// Staff (五线谱) learning & quiz module for Treble (高音), Bass (低音), Alto (中音) clefs
import { formatPitchLabel, getNoteName, getJianpu, getPitchClass } from './music.js';
import { guitarAudio } from './audio.js';

const DIATONIC_TO_SEMITONE = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

// Diatonic index = octave * 7 + step (C0=0, C4=28)
// bottomLineStep: diatonic index of the 1st (bottom) line of the staff
const CLEFS = {
  treble: { name: '高音谱号 (Treble)', symbol: '𝄞', bottomLine: 30, refNote: 'E4', minStep: 26, maxStep: 40, desc: '下加一线 = 中央 C (C4)，第 2 线 = G4' },
  bass:   { name: '低音谱号 (Bass)',   symbol: '𝄢', bottomLine: 18, refNote: 'G2', minStep: 14, maxStep: 28, desc: '上加一线 = 中央 C (C4)，第 4 线 = F3' },
  alto:   { name: '中音谱号 (Alto)',   symbol: '𝄡', bottomLine: 24, refNote: 'F3', minStep: 20, maxStep: 34, desc: '第 3 线（正中）= 中央 C (C4)' },
};

function diatonicToMidi(step, accidental = 0) {
  const oct = Math.floor(step / 7);
  const idx = ((step % 7) + 7) % 7;
  return (oct + 1) * 12 + DIATONIC_TO_SEMITONE[idx] + accidental;
}

export function createStaffModule(container, getSettings) {
  let clefKey = 'treble';
  let mode = 'learn'; // 'learn' | 'quiz'
  let includeAcc = false;
  let currentNote = null; // { step, acc, midi, pc }
  let feedback = null;
  let streak = 0;

  function pickNote() {
    const c = CLEFS[clefKey];
    let step = c.minStep + Math.floor(Math.random() * (c.maxStep - c.minStep + 1));
    if (currentNote && step === currentNote.step) step = step < c.maxStep ? step + 1 : step - 1;
    const acc = includeAcc ? [-1, 0, 0, 1][Math.floor(Math.random() * 4)] : 0;
    const midi = diatonicToMidi(step, acc);
    return { step, acc, midi, pc: getPitchClass(midi) };
  }

  function nextQuestion() {
    currentNote = pickNote();
    feedback = null;
    render();
    guitarAudio.playMidi(currentNote.midi);
  }

  function handleAnswer(chosenPc) {
    if (!currentNote || feedback) return;
    const settings = getSettings();
    const ok = chosenPc === currentNote.pc;
    if (ok) streak++;
    else streak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    guitarAudio.playMidi(currentNote.midi);
    const lbl = formatPitchLabel(currentNote.midi, { ...settings, showOctave: true });
    feedback = {
      ok,
      msg: ok ? `回答正确！该音是 ${lbl}` : `答错了，正确答案是 ${lbl}`,
    };
    render();
    if (ok) setTimeout(() => { if (feedback?.ok) nextQuestion(); }, 1000);
  }

  function renderStaffSvg(el, note, settings) {
    const c = CLEFS[clefKey];
    const lineGap = 16;
    const halfGap = lineGap / 2;
    const topY = 58;
    const bottomY = topY + lineGap * 4;
    const svgW = 540;
    const svgH = 200;

    const stepToY = (step) => bottomY - (step - c.bottomLine) * halfGap;

    const svgNS = 'http://www.w3.org/2000/svg';
    const node = (tag, attrs = {}) => {
      const n = document.createElementNS(svgNS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };

    const svg = node('svg', { viewBox: `0 0 ${svgW} ${svgH}`, class: 'staff-svg' });

    // Background card
    svg.appendChild(node('rect', { x: 0, y: 0, width: svgW, height: svgH, rx: 12, fill: '#f8fafc' }));

    // 5 staff lines
    for (let i = 0; i < 5; i++) {
      const y = topY + i * lineGap;
      svg.appendChild(node('line', { x1: 28, y1: y, x2: svgW - 28, y2: y, stroke: '#1e293b', 'stroke-width': 1.8 }));
    }

    // Clef glyph
    const clefText = node('text', {
      x: 42,
      y: clefKey === 'treble' ? topY + lineGap * 3.45 : clefKey === 'bass' ? topY + lineGap * 2.55 : topY + lineGap * 2.95,
      'font-size': clefKey === 'treble' ? 88 : clefKey === 'bass' ? 62 : 70,
      fill: '#0f172a',
      'font-family': '"Segoe UI Symbol", "Apple Symbols", serif',
    });
    clefText.textContent = c.symbol;
    svg.appendChild(clefText);

    // Draw note + ledger lines
    if (note) {
      const nx = 290;
      const ny = stepToY(note.step);

      // Ledger lines below
      for (let s = c.bottomLine - 2; s >= note.step; s -= 2) {
        const ly = stepToY(s);
        svg.appendChild(node('line', { x1: nx - 22, y1: ly, x2: nx + 22, y2: ly, stroke: '#0f172a', 'stroke-width': 2 }));
      }
      // Ledger lines above
      for (let s = c.bottomLine + 10; s <= note.step; s += 2) {
        const ly = stepToY(s);
        svg.appendChild(node('line', { x1: nx - 22, y1: ly, x2: nx + 22, y2: ly, stroke: '#0f172a', 'stroke-width': 2 }));
      }

      // Accidental
      if (note.acc !== 0) {
        const accTxt = node('text', { x: nx - 28, y: ny + 8, 'font-size': 28, fill: '#0284c7', 'font-weight': 700 });
        accTxt.textContent = note.acc > 0 ? '♯' : '♭';
        svg.appendChild(accTxt);
      }

      // Notehead
      const head = node('ellipse', {
        cx: nx, cy: ny, rx: 12, ry: 8.5,
        transform: `rotate(-18 ${nx} ${ny})`,
        fill: feedback ? (feedback.ok ? '#059669' : '#e11d48') : '#0f172a',
        class: 'piano-key',
      });
      head.addEventListener('click', () => guitarAudio.playMidi(note.midi));
      svg.appendChild(head);

      // Stem
      const stemUp = note.step < c.bottomLine + 4;
      svg.appendChild(node('line', {
        x1: stemUp ? nx + 11 : nx - 11,
        y1: ny,
        x2: stemUp ? nx + 11 : nx - 11,
        y2: stemUp ? ny - 46 : ny + 46,
        stroke: feedback ? (feedback.ok ? '#059669' : '#e11d48') : '#0f172a',
        'stroke-width': 2.2,
      }));

      // Learn mode label beside note
      if (mode === 'learn' || feedback) {
        const lbl = node('text', { x: nx + 38, y: ny + 6, 'font-size': 20, 'font-weight': 800, fill: '#0284c7' });
        lbl.textContent = formatPitchLabel(note.midi, { ...settings, showOctave: true });
        svg.appendChild(lbl);
      }
    }

    // In learn mode, draw clickable reference dots along the right side of the staff
    if (mode === 'learn') {
      const hint = node('text', { x: svgW - 18, y: svgH - 12, 'text-anchor': 'end', 'font-size': 11, fill: '#64748b' });
      hint.textContent = '点击音符试听 · 下方按钮切换学习位置';
      svg.appendChild(hint);
    }

    el.innerHTML = '';
    el.appendChild(svg);
  }

  function render() {
    const settings = getSettings();
    const c = CLEFS[clefKey];
    if (!currentNote) currentNote = mode === 'learn' ? { step: 28, acc: 0, midi: 60, pc: 0 } : pickNote();

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'learn' ? 'active' : ''}" data-smode="learn">图解学习</button>
          <button class="mode-btn ${mode === 'quiz' ? 'active' : ''}" data-smode="quiz">读谱测验</button>
        </div>
        <div class="preset-group">
          ${Object.entries(CLEFS).map(([k, v]) => `
            <button class="chip ${k === clefKey ? 'active' : ''}" data-clef="${k}">${v.name}</button>
          `).join('')}
        </div>
        <label class="inline-ctrl">
          <input type="checkbox" id="staff-acc-chk" ${includeAcc ? 'checked' : ''} /> 含升降号
        </label>
        ${mode === 'quiz' ? `<div class="streak-badge">连击 <strong>${streak}</strong></div>` : ''}
      </div>

      <div class="card">
        <div class="prompt-bar">
          <div class="prompt-text">
            <h3>${c.name} — ${mode === 'learn' ? '音位对照' : '这个音符是什么音？'}</h3>
            <p class="hint-line">${c.desc}</p>
          </div>
          <div class="prompt-actions">
            <button class="btn btn-secondary" id="staff-play">🔊 听音</button>
            ${mode === 'quiz' ? `<button class="btn btn-primary" id="staff-next">下一题 →</button>` : ''}
          </div>
        </div>
        ${feedback ? `<div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>` : ''}
        <div class="staff-wrap" id="staff-svg-wrap"></div>

        ${mode === 'learn' ? `
          <div class="note-filter-row" id="staff-step-btns"></div>
        ` : `
          <div class="answer-grid" id="staff-ans"></div>
        `}
      </div>
    `;

    container.querySelectorAll('[data-smode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.smode;
        if (mode === 'quiz') nextQuestion();
        else { feedback = null; currentNote = { step: 28, acc: 0, midi: 60, pc: 0 }; render(); }
      });
    });
    container.querySelectorAll('[data-clef]').forEach(btn => {
      btn.addEventListener('click', () => {
        clefKey = btn.dataset.clef;
        if (mode === 'quiz') nextQuestion();
        else { currentNote = { step: 28, acc: 0, midi: 60, pc: 0 }; render(); }
      });
    });
    container.querySelector('#staff-acc-chk').addEventListener('change', (e) => {
      includeAcc = e.target.checked;
      if (mode === 'quiz') nextQuestion();
    });
    container.querySelector('#staff-play').addEventListener('click', () => guitarAudio.playMidi(currentNote.midi));
    const nextBtn = container.querySelector('#staff-next');
    if (nextBtn) nextBtn.addEventListener('click', nextQuestion);

    renderStaffSvg(container.querySelector('#staff-svg-wrap'), currentNote, settings);

    if (mode === 'learn') {
      const bar = container.querySelector('#staff-step-btns');
      const items = [];
      for (let s = c.minStep; s <= c.maxStep; s++) {
        const midi = diatonicToMidi(s, 0);
        const oct = Math.floor(s / 7);
        const lbl = LETTERS[((s % 7) + 7) % 7] + oct;
        items.push(`<button class="chip ${currentNote.step === s ? 'active' : ''}" data-step="${s}">${lbl}</button>`);
      }
      bar.innerHTML = items.join('');
      bar.querySelectorAll('[data-step]').forEach(btn => {
        btn.addEventListener('click', () => {
          const step = Number(btn.dataset.step);
          const midi = diatonicToMidi(step, 0);
          currentNote = { step, acc: 0, midi, pc: getPitchClass(midi) };
          guitarAudio.playMidi(midi);
          render();
        });
      });
    } else {
      const grid = container.querySelector('#staff-ans');
      const pcs = includeAcc ? [0,1,2,3,4,5,6,7,8,9,10,11] : [0,2,4,5,7,9,11];
      grid.innerHTML = pcs.map(pc => {
        const label = settings.notation === 'jianpu'
          ? getJianpu(pc, settings.keyPc, settings.accidental)
          : getNoteName(pc, settings.accidental);
        const cls = feedback && pc === currentNote.pc ? 'ans-btn ans-correct' : 'ans-btn';
        return `<button class="${cls}" data-pc="${pc}" ${feedback ? 'disabled' : ''}>${label}</button>`;
      }).join('');
      grid.querySelectorAll('.ans-btn').forEach(btn => {
        btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.pc)));
      });
    }
  }

  render();
  return { refresh: render };
}
