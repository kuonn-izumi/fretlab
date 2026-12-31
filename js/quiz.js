// Quiz engine: Look->Note (看位答音) & Ear->Position (听音辨位 with simple/strict toggle)
import { renderFretboard } from './fretboard.js';
import {
  getMidi, getPitchClass, formatPitchLabel, getNoteName, getJianpu,
  isNaturalMidi, getAllPositionsForMidi, NOTES_SHARP, NOTES_FLAT
} from './music.js';
import { guitarAudio } from './audio.js';
import { recordResult } from './stats.js';

const PRESETS = {
  beginner: { label: '新手', desc: '6/5弦 · 0–12品 · 自然音', strings: [6, 5], minFret: 0, maxFret: 12, naturalOnly: true },
  inter:    { label: '进阶', desc: '全弦 · 0–12品 · 自然音', strings: [1, 2, 3, 4, 5, 6], minFret: 0, maxFret: 12, naturalOnly: true },
  master:   { label: '大师', desc: '全弦 · 0–22品 · 含升降号', strings: [1, 2, 3, 4, 5, 6], minFret: 0, maxFret: 22, naturalOnly: false },
};

export function createQuizModule(container, getSettings, onStatsUpdate) {
  let mode = 'look';         // 'look' | 'ear'
  let presetKey = 'inter';
  let earStrict = false;     // Toggle switch: default false (简单模式: 任意同音高位置都算对)
  let streak = 0;
  let currentQ = null;       // { string, fret, midi, pc }
  let locked = false;
  let feedback = null;       // { ok, msg }

  function pickQuestion() {
    const settings = getSettings();
    const p = PRESETS[presetKey];
    const maxF = Math.min(p.maxFret, settings.maxFret || 22);
    let tries = 0;
    while (tries < 200) {
      tries++;
      const s = p.strings[Math.floor(Math.random() * p.strings.length)];
      const f = p.minFret + Math.floor(Math.random() * (maxF - p.minFret + 1));
      const midi = getMidi(s, f);
      if (p.naturalOnly && !isNaturalMidi(midi)) continue;
      if (currentQ && currentQ.string === s && currentQ.fret === f) continue;
      return { string: s, fret: f, midi, pc: getPitchClass(midi) };
    }
    return { string: 6, fret: 5, midi: 45, pc: 9 };
  }

  function nextQuestion() {
    currentQ = pickQuestion();
    locked = false;
    feedback = null;
    render();
    if (mode === 'ear') {
      setTimeout(() => guitarAudio.playMidi(currentQ.midi), 120);
    }
  }

  function handleLookAnswer(chosenPc) {
    if (locked) return;
    locked = true;
    const settings = getSettings();
    const ok = chosenPc === currentQ.pc;
    if (ok) streak++;
    else streak = 0;

    recordResult({ string: currentQ.string, fret: currentQ.fret, correct: ok, streak });
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    guitarAudio.playMidi(currentQ.midi, 1.2);

    const correctLabel = formatPitchLabel(currentQ.midi, settings);
    feedback = {
      ok,
      msg: ok
        ? `回答正确！${currentQ.string}弦 ${currentQ.fret}品 = ${correctLabel}`
        : `答错了，正确答案是 ${correctLabel}（${currentQ.string}弦 ${currentQ.fret}品）`,
    };
    if (onStatsUpdate) onStatsUpdate();
    render();
    if (ok) setTimeout(() => { if (locked) nextQuestion(); }, 950);
  }

  function handleEarClick({ string, fret, midi }) {
    if (locked) return;
    locked = true;
    const settings = getSettings();
    guitarAudio.playMidi(midi, 1.1);

    const isSamePitch = midi === currentQ.midi;
    const isExactPos = string === currentQ.string && fret === currentQ.fret;
    const ok = earStrict ? isExactPos : isSamePitch;

    if (ok) streak++;
    else streak = 0;

    recordResult({ string: currentQ.string, fret: currentQ.fret, correct: ok, streak });
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');

    const noteLabel = formatPitchLabel(currentQ.midi, settings);
    feedback = {
      ok,
      clicked: { string, fret },
      msg: ok
        ? (earStrict
            ? `精准命中！${currentQ.string}弦 ${currentQ.fret}品 (${noteLabel})`
            : `答对了！${string}弦 ${fret}品 正是 ${noteLabel}`)
        : (earStrict
            ? `未命中限定弦，目标音 ${noteLabel} 在 ${currentQ.string}弦 ${currentQ.fret}品`
            : `不是这个音哦，目标音 ${noteLabel}（如 ${currentQ.string}弦 ${currentQ.fret}品）`),
    };
    if (onStatsUpdate) onStatsUpdate();
    render();
    if (ok) setTimeout(() => { if (locked) nextQuestion(); }, 1100);
  }

  function render() {
    const settings = getSettings();
    const p = PRESETS[presetKey];
    if (!currentQ) currentQ = pickQuestion();

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'look' ? 'active' : ''}" data-mode="look">看位答音</button>
          <button class="mode-btn ${mode === 'ear' ? 'active' : ''}" data-mode="ear">听音辨位</button>
        </div>

        <div class="preset-group">
          ${Object.entries(PRESETS).map(([k, v]) => `
            <button class="chip ${presetKey === k ? 'active' : ''}" data-preset="${k}" title="${v.desc}">${v.label}</button>
          `).join('')}
        </div>

        ${mode === 'ear' ? `
          <label class="toggle-wrap" title="关闭为简单模式（任意同音高位置都算对）；开启则限定在指定弦">
            <input type="checkbox" id="ear-strict-toggle" ${earStrict ? 'checked' : ''} />
            <span class="toggle-slider"></span>
            <span class="toggle-label">${earStrict ? '严格模式 (限定弦)' : '简单模式 (任意同音)'}</span>
          </label>
        ` : ''}

        <div class="streak-badge">连击 <strong>${streak}</strong></div>
      </div>

      <div class="card quiz-stage">
        <div class="prompt-bar">
          ${mode === 'look' ? `
            <div class="prompt-text">
              <span class="prompt-tag">当前题目</span>
              <h2><strong>${currentQ.string} 弦 · ${currentQ.fret} 品</strong> 是什么${settings.notation === 'jianpu' ? '唱名' : '音名'}？</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-secondary" id="btn-play-sound">🔊 听一下</button>
              <button class="btn btn-primary" id="btn-next">下一题 →</button>
            </div>
          ` : `
            <div class="prompt-text">
              <span class="prompt-tag">听音辨位</span>
              <h2>${earStrict
                ? `请在指板 <strong>第 ${currentQ.string} 弦</strong> 找出刚播放的音`
                : `请在指板上点出 <strong>任意一个</strong> 与播放音相同的音高`}</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-accent" id="btn-play-sound">🔊 重播音频</button>
              <button class="btn btn-primary" id="btn-next">下一题 →</button>
            </div>
          `}
        </div>

        ${feedback ? `
          <div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>
        ` : ''}

        <div class="fretboard-scroll">
          <div id="quiz-fb"></div>
        </div>

        ${mode === 'look' ? `
          <div class="answer-grid" id="answer-grid"></div>
        ` : `
          <p class="hint-line">提示：范围预设为「${p.desc}」，点击指板即可作答。${earStrict ? '已开启严格模式，仅目标弦亮起。' : '简单模式下，全指板任意同音高位置（如 3弦0品 / 4弦5品）均算正确。'}</p>
        `}
      </div>
    `;

    // Wire toolbar events
    container.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        nextQuestion();
      });
    });
    container.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        presetKey = btn.dataset.preset;
        nextQuestion();
      });
    });
    const strictToggle = container.querySelector('#ear-strict-toggle');
    if (strictToggle) {
      strictToggle.addEventListener('change', (e) => {
        earStrict = e.target.checked;
        render();
      });
    }
    container.querySelector('#btn-play-sound').addEventListener('click', () => {
      guitarAudio.playMidi(currentQ.midi);
    });
    container.querySelector('#btn-next').addEventListener('click', nextQuestion);

    // Fretboard highlights
    const hl = new Map();
    if (mode === 'look') {
      hl.set(`${currentQ.string}-${currentQ.fret}`, {
        color: feedback ? (feedback.ok ? '#34d399' : '#fb7185') : '#38bdf8',
        label: feedback ? formatPitchLabel(currentQ.midi, settings) : '?',
        pulse: !feedback,
      });
    } else if (feedback) {
      // Show all valid answers on fretboard after answering
      const validPositions = earStrict
        ? [{ string: currentQ.string, fret: currentQ.fret }]
        : getAllPositionsForMidi(currentQ.midi, settings.maxFret || 22);
      for (const pos of validPositions) {
        hl.set(`${pos.string}-${pos.fret}`, {
          color: '#34d399',
          label: formatPitchLabel(currentQ.midi, settings),
        });
      }
      if (!feedback.ok && feedback.clicked) {
        hl.set(`${feedback.clicked.string}-${feedback.clicked.fret}`, {
          color: '#fb7185',
          label: '✗',
        });
      }
    }

    const fbEl = container.querySelector('#quiz-fb');
    renderFretboard(fbEl, {
      ...settings,
      maxFret: settings.maxFret || 22,
      highlights: hl,
      dimOutside: mode === 'ear' && earStrict ? { minFret: p.minFret, maxFret: Math.min(p.maxFret, settings.maxFret || 22), strings: [currentQ.string] } : null,
      onCellClick: mode === 'ear' ? handleEarClick : ({ midi }) => guitarAudio.playMidi(midi),
    });

    // Answer buttons for Look mode
    if (mode === 'look') {
      const grid = container.querySelector('#answer-grid');
      const pcs = p.naturalOnly ? [0, 2, 4, 5, 7, 9, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      grid.innerHTML = pcs.map(pc => {
        const label = settings.notation === 'jianpu'
          ? getJianpu(pc, settings.keyPc, settings.accidental)
          : getNoteName(pc, settings.accidental);
        let cls = 'ans-btn';
        if (feedback && pc === currentQ.pc) cls += ' ans-correct';
        return `<button class="${cls}" data-pc="${pc}" ${locked ? 'disabled' : ''}>${label}</button>`;
      }).join('');
      grid.querySelectorAll('.ans-btn').forEach(btn => {
        btn.addEventListener('click', () => handleLookAnswer(Number(btn.dataset.pc)));
      });
    }
  }

  render();
  return { refresh: render };
}
