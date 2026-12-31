// Ear Training (视唱练耳): Interval Reference, Interval Quiz & Triad Quality Training
import { guitarAudio } from './audio.js';
import { getNoteName, getPitchClass } from './music.js';

const INTERVALS = [
  { semi: 0,  cn: '纯一度', short: 'P1', level: 'basic', consonance: '极协和', feel: '完全重合',     song: '同音反复' },
  { semi: 1,  cn: '小二度', short: 'm2', level: 'all',   consonance: '极不协和', feel: '紧迫压抑',   song: '《大白鲨》主题 / 3-4' },
  { semi: 2,  cn: '大二度', short: 'M2', level: 'basic', consonance: '不协和', feel: '自然上行',     song: '《生日快乐》前两音 / 1-2' },
  { semi: 3,  cn: '小三度', short: 'm3', level: 'inter', consonance: '协和',   feel: '微暗抒情',     song: '《摇篮曲》 / 6-1' },
  { semi: 4,  cn: '大三度', short: 'M3', level: 'basic', consonance: '协和',   feel: '明亮温暖',     song: '《小蜜蜂》/ 1-3' },
  { semi: 5,  cn: '纯四度', short: 'P4', level: 'basic', consonance: '协和',   feel: '庄重开阔',     song: '《婚礼进行曲》/ 5-1' },
  { semi: 6,  cn: '三全音', short: 'TT', level: 'all',   consonance: '极不协和', feel: '悬疑刺耳',   song: '《辛普森一家》/ 4-7' },
  { semi: 7,  cn: '纯五度', short: 'P5', level: 'basic', consonance: '极协和', feel: '空灵有力',     song: '《小星星》/ 1-5' },
  { semi: 8,  cn: '小六度', short: 'm6', level: 'all',   consonance: '协和',   feel: '浪漫忧伤',     song: '《爱的罗曼史》副歌' },
  { semi: 9,  cn: '大六度', short: 'M6', level: 'basic', consonance: '协和',   feel: '欢快舒展',     song: '《NBC 报时》/ 5-3' },
  { semi: 10, cn: '小七度', short: 'm7', level: 'inter', consonance: '不协和', feel: '布鲁斯张力',   song: '《星际迷航》/ 5-4' },
  { semi: 11, cn: '大七度', short: 'M7', level: 'all',   consonance: '不协和', feel: '梦幻爵士感',   song: '《Take On Me》副歌 / 1-7' },
  { semi: 12, cn: '纯八度', short: 'P8', level: 'basic', consonance: '极协和', feel: '同名共振',     song: '《Over the Rainbow》/ 1-i' },
];

const CHORDS = [
  { id: 'maj', cn: '大三和弦', short: 'Major', intervals: [0, 4, 7], feel: '明亮、阳光、稳定', color: '#38bdf8' },
  { id: 'min', cn: '小三和弦', short: 'Minor', intervals: [0, 3, 7], feel: '柔和、忧郁、抒情', color: '#a78bfa' },
  { id: 'aug', cn: '增三和弦', short: 'Aug',   intervals: [0, 4, 8], feel: '悬浮、奇幻、扩张', color: '#fbbf24' },
  { id: 'dim', cn: '减三和弦', short: 'Dim',   intervals: [0, 3, 6], feel: '紧张、不安、欲解决', color: '#fb7185' },
];

function playPair(baseMidi, semi, playStyle) {
  const target = baseMidi + semi;
  if (playStyle === 'harm') {
    guitarAudio.playMidi(baseMidi);
    guitarAudio.playMidi(target);
  } else if (playStyle === 'desc') {
    guitarAudio.playMidi(target);
    setTimeout(() => guitarAudio.playMidi(baseMidi), 480);
  } else {
    guitarAudio.playMidi(baseMidi);
    setTimeout(() => guitarAudio.playMidi(target), 480);
  }
}

function playChord(baseMidi, intervals, arp = true) {
  if (arp) {
    intervals.forEach((iv, i) => {
      setTimeout(() => guitarAudio.playMidi(baseMidi + iv), i * 190);
    });
  } else {
    intervals.forEach((iv) => guitarAudio.playMidi(baseMidi + iv));
  }
}

export function createEarModule(container, getSettings) {
  let mode = 'learn';       // 'learn' | 'quiz' | 'chord'
  let playStyle = 'asc';    // 'asc' | 'desc' | 'harm'
  let level = 'basic';      // 'basic' | 'inter' | 'all'
  let rootMidi = 60;        // C4 for reference playback
  let chordArp = true;

  // Interval quiz state
  let currentQ = null;
  let feedback = null;
  let streak = 0;

  // Chord quiz state
  let currentChordQ = null;
  let chordFeedback = null;
  let chordStreak = 0;

  function getPool() {
    if (level === 'basic') return INTERVALS.filter(i => i.level === 'basic');
    if (level === 'inter') return INTERVALS.filter(i => i.level === 'basic' || i.level === 'inter');
    return INTERVALS;
  }

  function nextIntervalQ() {
    const pool = getPool();
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (currentQ && pick.semi === currentQ.item.semi && pool.length > 1) {
      pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    }
    const base = 52 + Math.floor(Math.random() * 14); // E3..F4
    currentQ = { base, item: pick };
    feedback = null;
    render();
    setTimeout(() => playPair(base, pick.semi, playStyle), 120);
  }

  function nextChordQ() {
    let pick = CHORDS[Math.floor(Math.random() * CHORDS.length)];
    if (currentChordQ && pick.id === currentChordQ.item.id) {
      pick = CHORDS[(CHORDS.indexOf(pick) + 1) % CHORDS.length];
    }
    const base = 52 + Math.floor(Math.random() * 12);
    currentChordQ = { base, item: pick };
    chordFeedback = null;
    render();
    setTimeout(() => playChord(base, pick.intervals, chordArp), 120);
  }

  function handleIntervalAnswer(semi) {
    if (!currentQ || feedback) return;
    const ok = semi === currentQ.item.semi;
    if (ok) streak++; else streak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    setTimeout(() => playPair(currentQ.base, currentQ.item.semi, playStyle), 220);
    feedback = {
      ok,
      msg: ok
        ? `回答正确！${currentQ.item.cn} (${currentQ.item.short}) · ${currentQ.item.feel}`
        : `答错了，正确答案是 ${currentQ.item.cn} (${currentQ.item.short}) · 记忆点：${currentQ.item.song}`,
    };
    render();
    if (ok) setTimeout(() => { if (feedback?.ok) nextIntervalQ(); }, 1350);
  }

  function handleChordAnswer(id) {
    if (!currentChordQ || chordFeedback) return;
    const ok = id === currentChordQ.item.id;
    if (ok) chordStreak++; else chordStreak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    setTimeout(() => playChord(currentChordQ.base, currentChordQ.item.intervals, chordArp), 220);
    chordFeedback = {
      ok,
      msg: ok
        ? `回答正确！${currentChordQ.item.cn}（${currentChordQ.item.feel}）`
        : `答错了，正确答案是 ${currentChordQ.item.cn}（${currentChordQ.item.feel}）`,
    };
    render();
    if (ok) setTimeout(() => { if (chordFeedback?.ok) nextChordQ(); }, 1350);
  }

  function render() {
    const settings = getSettings();
    if (mode === 'quiz' && !currentQ) currentQ = { base: 60, item: INTERVALS[4] };
    if (mode === 'chord' && !currentChordQ) currentChordQ = { base: 60, item: CHORDS[0] };

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'learn' ? 'active' : ''}" data-emode="learn">音程图鉴</button>
          <button class="mode-btn ${mode === 'quiz' ? 'active' : ''}" data-emode="quiz">音程辨别</button>
          <button class="mode-btn ${mode === 'chord' ? 'active' : ''}" data-emode="chord">三和弦听辨</button>
        </div>

        ${mode !== 'chord' ? `
          <div class="preset-group">
            <button class="chip ${playStyle === 'asc' ? 'active' : ''}" data-pstyle="asc">上行</button>
            <button class="chip ${playStyle === 'desc' ? 'active' : ''}" data-pstyle="desc">下行</button>
            <button class="chip ${playStyle === 'harm' ? 'active' : ''}" data-pstyle="harm">和声(同时)</button>
          </div>
        ` : `
          <div class="preset-group">
            <button class="chip ${chordArp ? 'active' : ''}" data-carp="1">分解播放</button>
            <button class="chip ${!chordArp ? 'active' : ''}" data-carp="0">柱式同时</button>
          </div>
        `}

        ${mode === 'quiz' ? `
          <div class="preset-group">
            <button class="chip ${level === 'basic' ? 'active' : ''}" data-lvl="basic">基础</button>
            <button class="chip ${level === 'inter' ? 'active' : ''}" data-lvl="inter">进阶</button>
            <button class="chip ${level === 'all' ? 'active' : ''}" data-lvl="all">全音程</button>
          </div>
          <div class="streak-badge">连击 <strong>${streak}</strong></div>
        ` : mode === 'chord' ? `
          <div class="streak-badge">连击 <strong>${chordStreak}</strong></div>
        ` : `
          <label class="inline-ctrl">根音：
            <select id="ear-root-sel">
              ${[55,57,59,60,62,64,65,67].map(m => `<option value="${m}" ${m === rootMidi ? 'selected' : ''}>${getNoteName(getPitchClass(m), settings.accidental)}${Math.floor(m/12)-1}</option>`).join('')}
            </select>
          </label>
        `}
      </div>

      <div id="ear-body"></div>
    `;

    container.querySelectorAll('[data-emode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.emode;
        if (mode === 'quiz') nextIntervalQ();
        else if (mode === 'chord') nextChordQ();
        else render();
      });
    });
    container.querySelectorAll('[data-pstyle]').forEach(btn => {
      btn.addEventListener('click', () => { playStyle = btn.dataset.pstyle; render(); });
    });
    container.querySelectorAll('[data-carp]').forEach(btn => {
      btn.addEventListener('click', () => { chordArp = btn.dataset.carp === '1'; render(); });
    });
    container.querySelectorAll('[data-lvl]').forEach(btn => {
      btn.addEventListener('click', () => { level = btn.dataset.lvl; nextIntervalQ(); });
    });
    const rootSel = container.querySelector('#ear-root-sel');
    if (rootSel) rootSel.addEventListener('change', (e) => { rootMidi = Number(e.target.value); });

    const body = container.querySelector('#ear-body');

    if (mode === 'learn') {
      body.innerHTML = `
        <div class="card">
          <h3>常见音程听感速查表（点击卡片即可试听）</h3>
          <p>建议先熟悉 <strong>纯四度 / 纯五度 / 大三度 / 纯八度</strong> 这几个“锚点音程”，再结合经典的旋律开头记忆其他音程。</p>
          <div class="interval-grid">
            ${INTERVALS.map(iv => `
              <button class="interval-card" data-semi="${iv.semi}">
                <div class="iv-head">
                  <strong>${iv.cn} <small>${iv.short}</small></strong>
                  <span class="iv-badge">${iv.semi} 半音</span>
                </div>
                <div class="iv-meta">${iv.consonance} · ${iv.feel}</div>
                <div class="iv-song">🎵 ${iv.song}</div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-semi]').forEach(btn => {
        btn.addEventListener('click', () => playPair(rootMidi, Number(btn.dataset.semi), playStyle));
      });
    } else if (mode === 'quiz') {
      const pool = getPool();
      body.innerHTML = `
        <div class="card quiz-stage">
          <div class="prompt-bar">
            <div class="prompt-text">
              <span class="prompt-tag">音程听辨</span>
              <h2>请辨别刚播放的两个音构成什么音程？</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-accent" id="iv-replay">🔊 重播音程</button>
              <button class="btn btn-primary" id="iv-next">下一题 →</button>
            </div>
          </div>
          ${feedback ? `<div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>` : ''}
          <div class="answer-grid" style="grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));">
            ${pool.map(iv => `
              <button class="ans-btn ${feedback && iv.semi === currentQ.item.semi ? 'ans-correct' : ''}" data-ans-semi="${iv.semi}" ${feedback ? 'disabled' : ''}>
                <div>${iv.cn}</div>
                <small style="font-size:11px;opacity:0.75;">${iv.short} · ${iv.semi}半音</small>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelector('#iv-replay').addEventListener('click', () => playPair(currentQ.base, currentQ.item.semi, playStyle));
      body.querySelector('#iv-next').addEventListener('click', nextIntervalQ);
      body.querySelectorAll('[data-ans-semi]').forEach(btn => {
        btn.addEventListener('click', () => handleIntervalAnswer(Number(btn.dataset.ansSemi)));
      });
    } else {
      body.innerHTML = `
        <div class="card quiz-stage">
          <div class="prompt-bar">
            <div class="prompt-text">
              <span class="prompt-tag">和弦色彩听辨</span>
              <h2>请判断刚播放的三和弦性质</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-accent" id="ch-replay">🔊 重播和弦</button>
              <button class="btn btn-primary" id="ch-next">下一题 →</button>
            </div>
          </div>
          ${chordFeedback ? `<div class="feedback-banner ${chordFeedback.ok ? 'fb-ok' : 'fb-bad'}">${chordFeedback.msg}</div>` : ''}
          <div class="interval-grid" style="grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));">
            ${CHORDS.map(ch => `
              <button class="interval-card chord-ans-btn ${chordFeedback && ch.id === currentChordQ.item.id ? 'chord-correct' : ''}" data-cid="${ch.id}" ${chordFeedback ? 'disabled' : ''}>
                <div class="iv-head">
                  <strong style="color:${ch.color}">${ch.cn}</strong>
                  <span class="iv-badge">${ch.short}</span>
                </div>
                <div class="iv-meta">${ch.feel}</div>
              </button>
            `).join('')}
          </div>
          <p class="hint-line" style="margin-top:14px;">点击下方试听参考（以当前根音示范）：</p>
          <div class="note-filter-row" style="margin-top:8px;">
            ${CHORDS.map(ch => `
              <button class="chip" data-demo-cid="${ch.id}">🔊 ${ch.cn} (${ch.short})</button>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelector('#ch-replay').addEventListener('click', () => playChord(currentChordQ.base, currentChordQ.item.intervals, chordArp));
      body.querySelector('#ch-next').addEventListener('click', nextChordQ);
      body.querySelectorAll('[data-cid]').forEach(btn => {
        btn.addEventListener('click', () => handleChordAnswer(btn.dataset.cid));
      });
      body.querySelectorAll('[data-demo-cid]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ch = CHORDS.find(c => c.id === btn.dataset.demoCid);
          if (ch) playChord(rootMidi, ch.intervals, chordArp);
        });
      });
    }
  }

  render();
  return { refresh: render };
}
