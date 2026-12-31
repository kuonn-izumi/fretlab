// Interactive Piano / Keyboard module (61 / 76 / 88 keys) with Explore & Quiz modes
import { formatPitchLabel, getNoteName, getJianpu, getPitchClass } from './music.js';
import { guitarAudio } from './audio.js';

const KEY_LAYOUTS = {
  61: { label: '61键 (C2–C7)', min: 36, max: 96 },
  76: { label: '76键 (E1–G7)', min: 28, max: 103 },
  88: { label: '88键 (A0–C8)', min: 21, max: 108 },
};

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

export function createPianoModule(container, getSettings) {
  let layoutKey = 61;
  let mode = 'explore'; // 'explore' | 'quiz-look' | 'quiz-ear'
  let showLabels = true;
  let currentQ = null;
  let feedback = null;
  let streak = 0;

  function pickQuestion() {
    const lay = KEY_LAYOUTS[layoutKey];
    // Keep quiz in comfortable audible range
    const lo = Math.max(lay.min, 48); // C3
    const hi = Math.min(lay.max, 84); // C6
    let midi = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (currentQ && midi === currentQ.midi) midi = Math.min(hi, midi + 2);
    return { midi, pc: getPitchClass(midi) };
  }

  function nextQuestion() {
    currentQ = pickQuestion();
    feedback = null;
    render();
    if (mode === 'quiz-ear') {
      setTimeout(() => guitarAudio.playMidi(currentQ.midi), 120);
    }
  }

  function handleKeyClick(midi) {
    guitarAudio.playMidi(midi);
    if (mode !== 'quiz-ear' || !currentQ || feedback) return;
    const settings = getSettings();
    const ok = getPitchClass(midi) === currentQ.pc && midi === currentQ.midi;
    if (ok) streak++;
    else streak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    const lbl = formatPitchLabel(currentQ.midi, { ...settings, showOctave: true });
    feedback = {
      ok,
      clicked: midi,
      msg: ok ? `回答正确！正是 ${lbl}` : `不是这个键，目标音是 ${lbl}`,
    };
    render();
    if (ok) setTimeout(() => { if (feedback?.ok) nextQuestion(); }, 1000);
  }

  function handleLookAnswer(pc) {
    if (!currentQ || feedback) return;
    const settings = getSettings();
    const ok = pc === currentQ.pc;
    if (ok) streak++;
    else streak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    guitarAudio.playMidi(currentQ.midi);
    const lbl = formatPitchLabel(currentQ.midi, { ...settings, showOctave: true });
    feedback = {
      ok,
      msg: ok ? `回答正确！亮起的是 ${lbl}` : `答错了，正确答案是 ${lbl}`,
    };
    render();
    if (ok) setTimeout(() => { if (feedback?.ok) nextQuestion(); }, 1000);
  }

  function renderKeyboard(el, settings) {
    const { min, max } = KEY_LAYOUTS[layoutKey];
    const whites = [];
    for (let m = min; m <= max; m++) {
      if (!BLACK_PCS.has(getPitchClass(m))) whites.push(m);
    }
    const wWidth = layoutKey === 88 ? 24 : layoutKey === 76 ? 25 : 27;
    const wHeight = 152;
    const bWidth = Math.round(wWidth * 0.68);
    const bHeight = 96;
    const totalW = whites.length * wWidth;

    const svgNS = 'http://www.w3.org/2000/svg';
    const node = (tag, attrs = {}) => {
      const n = document.createElementNS(svgNS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };

    const svg = node('svg', { viewBox: `0 0 ${totalW} ${wHeight + 2}`, class: 'piano-svg' });

    const whiteIndex = new Map();
    whites.forEach((m, i) => {
      whiteIndex.set(m, i);
      const isTarget = mode === 'quiz-look' && currentQ?.midi === m;
      const isCorrectReveal = feedback && currentQ?.midi === m && mode === 'quiz-ear';
      const isWrong = feedback && !feedback.ok && feedback.clicked === m;
      let fill = '#f8fafc';
      if (isTarget) fill = '#38bdf8';
      else if (isCorrectReveal) fill = '#34d399';
      else if (isWrong) fill = '#fb7185';
      else if (m === 60) fill = '#e0f2fe'; // C4 subtle highlight

      const rect = node('rect', {
        x: i * wWidth, y: 1, width: wWidth - 1, height: wHeight, rx: 3,
        fill, stroke: '#0f172a', 'stroke-width': 1, class: 'piano-key',
      });
      rect.addEventListener('click', () => handleKeyClick(m));
      svg.appendChild(rect);

      if (showLabels && mode === 'explore') {
        const pc = getPitchClass(m);
        const t = node('text', {
          x: i * wWidth + wWidth / 2, y: wHeight - 10,
          'text-anchor': 'middle', class: 'piano-label-w',
          fill: m === 60 ? '#0284c7' : '#334155',
        });
        t.textContent = formatPitchLabel(m, { ...settings, showOctave: pc === 0 });
        svg.appendChild(t);
      }
      if (isTarget && !feedback) {
        const t = node('text', {
          x: i * wWidth + wWidth / 2, y: wHeight - 16,
          'text-anchor': 'middle', class: 'piano-label-w', fill: '#020617',
        });
        t.textContent = '?';
        svg.appendChild(t);
      }
    });

    for (let m = min; m <= max; m++) {
      if (!BLACK_PCS.has(getPitchClass(m))) continue;
      const prevIdx = whiteIndex.get(m - 1);
      if (prevIdx === undefined) continue;
      const isTarget = mode === 'quiz-look' && currentQ?.midi === m;
      const isCorrectReveal = feedback && currentQ?.midi === m && mode === 'quiz-ear';
      const isWrong = feedback && !feedback.ok && feedback.clicked === m;
      let fill = '#0f172a';
      if (isTarget) fill = '#38bdf8';
      else if (isCorrectReveal) fill = '#34d399';
      else if (isWrong) fill = '#fb7185';

      const x = (prevIdx + 1) * wWidth - bWidth / 2;
      const rect = node('rect', {
        x, y: 1, width: bWidth, height: bHeight, rx: 3,
        fill, stroke: '#334155', 'stroke-width': 1, class: 'piano-key',
      });
      rect.addEventListener('click', () => handleKeyClick(m));
      svg.appendChild(rect);

      if (showLabels && mode === 'explore') {
        const t = node('text', {
          x: x + bWidth / 2, y: bHeight - 10,
          'text-anchor': 'middle', class: 'piano-label-b',
          fill: isTarget ? '#020617' : '#f8fafc',
        });
        t.textContent = formatPitchLabel(m, settings);
        svg.appendChild(t);
      } else if (isTarget && !feedback) {
        const t = node('text', {
          x: x + bWidth / 2, y: bHeight - 10,
          'text-anchor': 'middle', class: 'piano-label-b',
          fill: '#020617',
        });
        t.textContent = '?';
        svg.appendChild(t);
      }
    }

    el.innerHTML = '';
    el.appendChild(svg);
  }

  function render() {
    const settings = getSettings();
    if (mode !== 'explore' && !currentQ) currentQ = pickQuestion();

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'explore' ? 'active' : ''}" data-pmode="explore">自由探索</button>
          <button class="mode-btn ${mode === 'quiz-look' ? 'active' : ''}" data-pmode="quiz-look">看键答音</button>
          <button class="mode-btn ${mode === 'quiz-ear' ? 'active' : ''}" data-pmode="quiz-ear">听音找键</button>
        </div>
        <div class="preset-group">
          ${Object.entries(KEY_LAYOUTS).map(([k, v]) => `
            <button class="chip ${Number(k) === layoutKey ? 'active' : ''}" data-keys="${k}">${v.label}</button>
          `).join('')}
        </div>
        ${mode === 'explore' ? `
          <label class="inline-ctrl"><input type="checkbox" id="piano-lbl-chk" ${showLabels ? 'checked' : ''} /> 显示音名</label>
        ` : `<div class="streak-badge">连击 <strong>${streak}</strong></div>`}
        <label class="inline-ctrl" title="提升 C4 以下低音区的音量（适配笔记本/手机外放）">
          低音补偿
          <input type="range" id="piano-bass-comp" min="1.0" max="2.8" step="0.1" value="${guitarAudio.bassComp.toFixed(1)}" style="width:82px;accent-color:#38bdf8;" />
          <span id="piano-bass-val" style="min-width:34px;color:#38bdf8;font-weight:700;">${Math.round(guitarAudio.bassComp * 100)}%</span>
        </label>
      </div>

      <div class="card">
        <div class="prompt-bar">
          <div class="prompt-text">
            <h3>${mode === 'explore'
              ? `钢琴 / 电子琴键盘（${KEY_LAYOUTS[layoutKey].label}）`
              : mode === 'quiz-look'
                ? '蓝键高亮的是什么音？'
                : '请听音并在键盘上点出对应琴键'}</h3>
            <p class="hint-line">${mode === 'explore'
              ? '浅蓝色标记为中央 C (C4)。点击任意琴键发声，建议在顶部音色选择「标准钢琴」。'
              : '测验范围集中在常用中音区 (C3–C6)，点击即可确认音高。'}</p>
          </div>
          ${mode !== 'explore' ? `
            <div class="prompt-actions">
              <button class="btn btn-secondary" id="piano-replay">🔊 ${mode === 'quiz-ear' ? '重播音频' : '听一下'}</button>
              <button class="btn btn-primary" id="piano-next">下一题 →</button>
            </div>
          ` : ''}
        </div>
        ${feedback ? `<div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>` : ''}
        <div class="fretboard-scroll"><div id="piano-board"></div></div>
        ${mode === 'quiz-look' ? `<div class="answer-grid" id="piano-ans"></div>` : ''}
      </div>
    `;

    container.querySelectorAll('[data-pmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.pmode;
        if (mode !== 'explore') nextQuestion();
        else { feedback = null; render(); }
      });
    });
    container.querySelectorAll('[data-keys]').forEach(btn => {
      btn.addEventListener('click', () => {
        layoutKey = Number(btn.dataset.keys);
        if (mode !== 'explore') nextQuestion();
        else render();
      });
    });
    const lblChk = container.querySelector('#piano-lbl-chk');
    if (lblChk) lblChk.addEventListener('change', (e) => { showLabels = e.target.checked; render(); });
    const bassSlider = container.querySelector('#piano-bass-comp');
    const bassVal = container.querySelector('#piano-bass-val');
    if (bassSlider) {
      bassSlider.addEventListener('input', (e) => {
        guitarAudio.setBassComp(e.target.value);
        if (bassVal) bassVal.textContent = `${Math.round(guitarAudio.bassComp * 100)}%`;
      });
    }
    const replay = container.querySelector('#piano-replay');
    if (replay) replay.addEventListener('click', () => guitarAudio.playMidi(currentQ.midi));
    const nextBtn = container.querySelector('#piano-next');
    if (nextBtn) nextBtn.addEventListener('click', nextQuestion);

    renderKeyboard(container.querySelector('#piano-board'), settings);

    if (mode === 'quiz-look') {
      const grid = container.querySelector('#piano-ans');
      grid.innerHTML = [0,1,2,3,4,5,6,7,8,9,10,11].map(pc => {
        const label = settings.notation === 'jianpu'
          ? getJianpu(pc, settings.keyPc, settings.accidental)
          : getNoteName(pc, settings.accidental);
        const cls = feedback && pc === currentQ.pc ? 'ans-btn ans-correct' : 'ans-btn';
        return `<button class="${cls}" data-pc="${pc}" ${feedback ? 'disabled' : ''}>${label}</button>`;
      }).join('');
      grid.querySelectorAll('.ans-btn').forEach(btn => {
        btn.addEventListener('click', () => handleLookAnswer(Number(btn.dataset.pc)));
      });
    }
  }

  render();
  return { refresh: render };
}
