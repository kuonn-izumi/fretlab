// Guitar Chords (常用和弦按法图鉴 + 扫弦/分解听声训练)
import { guitarAudio } from './audio.js';
import { getMidi, getPitchClass, getNoteName } from './music.js';

// frets: [6th, 5th, 4th, 3rd, 2nd, 1st] (-1 = mute, 0 = open)
// fingers: [6th..1st] (0 = none/open, 1-4 = index..pinky)
const CHORD_LIB = [
  // 基础大三
  { id: 'C',  cat: 'maj', name: 'C',  full: 'C 大三和弦',  rootPc: 0, frets: [-1,3,2,0,1,0], fingers: [0,3,2,0,1,0], baseFret: 1 },
  { id: 'A',  cat: 'maj', name: 'A',  full: 'A 大三和弦',  rootPc: 9, frets: [-1,0,2,2,2,0], fingers: [0,0,1,2,3,0], baseFret: 1 },
  { id: 'G',  cat: 'maj', name: 'G',  full: 'G 大三和弦',  rootPc: 7, frets: [3,2,0,0,0,3],  fingers: [2,1,0,0,0,3], baseFret: 1 },
  { id: 'E',  cat: 'maj', name: 'E',  full: 'E 大三和弦',  rootPc: 4, frets: [0,2,2,1,0,0],  fingers: [0,2,3,1,0,0], baseFret: 1 },
  { id: 'D',  cat: 'maj', name: 'D',  full: 'D 大三和弦',  rootPc: 2, frets: [-1,-1,0,2,3,2],fingers: [0,0,0,1,3,2], baseFret: 1 },
  { id: 'F',  cat: 'maj', name: 'F',  full: 'F 大三(横按)', rootPc: 5, frets: [1,3,3,2,1,1],  fingers: [1,3,4,2,1,1], baseFret: 1 },

  // 基础小三
  { id: 'Am', cat: 'min', name: 'Am', full: 'A 小三和弦',  rootPc: 9, frets: [-1,0,2,2,1,0], fingers: [0,0,2,3,1,0], baseFret: 1 },
  { id: 'Em', cat: 'min', name: 'Em', full: 'E 小三和弦',  rootPc: 4, frets: [0,2,2,0,0,0],  fingers: [0,2,3,0,0,0], baseFret: 1 },
  { id: 'Dm', cat: 'min', name: 'Dm', full: 'D 小三和弦',  rootPc: 2, frets: [-1,-1,0,2,3,1],fingers: [0,0,0,2,3,1], baseFret: 1 },
  { id: 'Bm', cat: 'min', name: 'Bm', full: 'B 小三(横按)', rootPc: 11,frets: [-1,2,4,4,3,2], fingers: [0,1,3,4,2,1], baseFret: 2 },

  // 属七和弦
  { id: 'G7', cat: 'dom7', name: 'G7', full: 'G 属七和弦', rootPc: 7, frets: [3,2,0,0,0,1],  fingers: [3,2,0,0,0,1], baseFret: 1 },
  { id: 'C7', cat: 'dom7', name: 'C7', full: 'C 属七和弦', rootPc: 0, frets: [-1,3,2,3,1,0], fingers: [0,3,2,4,1,0], baseFret: 1 },
  { id: 'D7', cat: 'dom7', name: 'D7', full: 'D 属七和弦', rootPc: 2, frets: [-1,-1,0,2,1,2],fingers: [0,0,0,2,1,3], baseFret: 1 },
  { id: 'A7', cat: 'dom7', name: 'A7', full: 'A 属七和弦', rootPc: 9, frets: [-1,0,2,0,2,0], fingers: [0,0,2,0,3,0], baseFret: 1 },
  { id: 'E7', cat: 'dom7', name: 'E7', full: 'E 属七和弦', rootPc: 4, frets: [0,2,0,1,0,0],  fingers: [0,2,0,1,0,0], baseFret: 1 },
  { id: 'B7', cat: 'dom7', name: 'B7', full: 'B 属七和弦', rootPc: 11,frets: [-1,2,1,2,0,2], fingers: [0,2,1,3,0,4], baseFret: 1 },

  // 大七 / 小七
  { id: 'Cmaj7', cat: 'ext7', name: 'Cmaj7', full: 'C 大七和弦', rootPc: 0, frets: [-1,3,2,0,0,0], fingers: [0,3,2,0,0,0], baseFret: 1 },
  { id: 'Fmaj7', cat: 'ext7', name: 'Fmaj7', full: 'F 大七和弦', rootPc: 5, frets: [-1,-1,3,2,1,0],fingers: [0,0,3,2,1,0], baseFret: 1 },
  { id: 'Gmaj7', cat: 'ext7', name: 'Gmaj7', full: 'G 大七和弦', rootPc: 7, frets: [3,2,0,0,0,2],  fingers: [3,2,0,0,0,1], baseFret: 1 },
  { id: 'Am7',   cat: 'ext7', name: 'Am7',   full: 'A 小七和弦', rootPc: 9, frets: [-1,0,2,0,1,0], fingers: [0,0,2,0,1,0], baseFret: 1 },
  { id: 'Em7',   cat: 'ext7', name: 'Em7',   full: 'E 小七和弦', rootPc: 4, frets: [0,2,0,0,0,0],  fingers: [0,2,0,0,0,0], baseFret: 1 },
  { id: 'Dm7',   cat: 'ext7', name: 'Dm7',   full: 'D 小七和弦', rootPc: 2, frets: [-1,-1,0,2,1,1],fingers: [0,0,0,2,1,1], baseFret: 1 },
];

const CATS = [
  { id: 'all',  label: '全部' },
  { id: 'maj',  label: '基础大三' },
  { id: 'min',  label: '基础小三' },
  { id: 'dom7', label: '属七和弦' },
  { id: 'ext7', label: '大七/小七' },
];

const PROGRESSIONS = [
  {
    id: 'p1645',
    title: '1 - 6 - 4 - 5（流行抒情万能）',
    roman: 'I – vi – IV – V',
    chords: ['C', 'Am', 'F', 'G'],
    tip: 'C → Am 时食指、中指完全不动（保留指），只需动无名指。',
    songs: '经典老歌、流行民谣、副歌铺垫',
  },
  {
    id: 'p1564',
    title: '1 - 5 - 6 - 4（四大和弦）',
    roman: 'I – V – vi – IV',
    chords: ['C', 'G', 'Am', 'F'],
    tip: '全球传唱度最高的进行，听感积极开阔，适合扫弦入门。',
    songs: '绝大多数华语/欧美流行歌',
  },
  {
    id: 'p4536',
    title: '4 - 5 - 3 - 6（王道伤感进行）',
    roman: 'IV – V – iii – vi',
    chords: ['F', 'G', 'Em', 'Am'],
    tip: 'G → Em → Am 是极好的开放和弦转换训练链，中指可作支点。',
    songs: '日式流行、华语抒情神曲',
  },
  {
    id: 'p6415',
    title: '6 - 4 - 1 - 5（史诗/热血进行）',
    roman: 'vi – IV – I – V',
    chords: ['Am', 'F', 'C', 'G'],
    tip: '从 Am 起步带小调情绪，回到 C→G 逐渐推高张力。',
    songs: '摇滚叙事、电影配乐、燃曲',
  },
  {
    id: 'p251',
    title: '2 - 5 - 1（爵士/R&B 终止式）',
    roman: 'ii7 – V7 – Imaj7',
    chords: ['Dm7', 'G7', 'Cmaj7'],
    tip: '强烈推荐用「分解拨弦」听清七音平滑向三音解决的丝滑感。',
    songs: '爵士标准曲、City Pop、R&B',
  },
  {
    id: 'p145',
    title: '1 - 4 - 5（三大件基础）',
    roman: 'I – IV – V',
    chords: ['C', 'F', 'G'],
    tip: '主—下属—属最基础的功能和声，也是布鲁斯和摇滚的骨架。',
    songs: '民谣、乡村、布鲁斯、朋克',
  },
];

const TRANSITION_TIPS = [
  {
    pair: 'C ↔ Am',
    tag: '保留指法',
    desc: '食指（2弦1品）和中指（4弦2品）完全不离开指板，只需移动无名指在 5弦3品 ↔ 3弦2品 之间切换。',
  },
  {
    pair: 'Am ↔ E',
    tag: '同指型平移',
    desc: '手型一模一样！整只手往低音弦方向（上方）整体平移一根弦，瞬间完成转换。',
  },
  {
    pair: 'C ↔ Fmaj7',
    tag: '快速简化',
    desc: '从 C 出发，把中指和无名指同时往下移一根弦（食指不动），不用大横按也能得到温暖的 F 色彩。',
  },
  {
    pair: 'G ↔ Em',
    tag: '支点切换',
    desc: '食指按住 5弦2品 作为轴心不抬起，中指与无名指顺势落入/抬出即可。',
  },
  {
    pair: '先落低音根音',
    tag: '实战技巧',
    desc: '转换慢半拍时，优先按稳最粗的那根根音弦；只要重拍根音准，听感就不会断层。',
  },
  {
    pair: '空弦过渡缓冲',
    tag: '节奏技巧',
    desc: '在每小节最后一拍的“反拍”提前松手轻扫空弦，为左手换下一和弦争取宝贵时间。',
  },
];

function strumChord(chord, style = 'strum') {
  const stepMs = style === 'arp' ? 180 : 32;
  let delay = 0;
  for (let i = 0; i < 6; i++) {
    const f = chord.frets[i];
    if (f < 0) continue;
    const stringNum = 6 - i; // 6 down to 1
    const midi = getMidi(stringNum, f);
    setTimeout(() => guitarAudio.playMidi(midi, style === 'arp' ? 2.4 : 2.8), delay);
    delay += stepMs;
  }
}

function buildChordSvg(chord) {
  const w = 112;
  const h = 128;
  const left = 18;
  const top = 26;
  const sGap = 15.2;
  const fGap = 19;
  const baseF = chord.baseFret || 1;
  const showNut = baseF === 1;

  let parts = `<svg viewBox="0 0 ${w} ${h}" class="chord-svg" aria-label="${chord.name} 和弦图">`;
  // Nut or base fret label
  if (showNut) {
    parts += `<rect x="${left - 1}" y="${top - 3}" width="${sGap * 5 + 2}" height="5" rx="1" fill="#e2e8f0"/>`;
  } else {
    parts += `<text x="${left - 10}" y="${top + fGap * 0.72}" text-anchor="middle" font-size="10" fill="#fbbf24" font-weight="800">${baseF}</text>`;
  }

  // Fret lines
  for (let r = 0; r <= 4; r++) {
    const y = top + r * fGap;
    parts += `<line x1="${left}" y1="${y}" x2="${left + sGap * 5}" y2="${y}" stroke="#475569" stroke-width="1.3"/>`;
  }
  // String lines (6..1)
  for (let i = 0; i < 6; i++) {
    const x = left + i * sGap;
    parts += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + fGap * 4}" stroke="#94a3b8" stroke-width="${1.8 - i * 0.16}"/>`;
  }

  // Mute / Open / Finger dots
  for (let i = 0; i < 6; i++) {
    const f = chord.frets[i];
    const fing = chord.fingers[i];
    const x = left + i * sGap;
    const stringNum = 6 - i;
    if (f < 0) {
      parts += `<text x="${x}" y="${top - 10}" text-anchor="middle" font-size="11" fill="#fb7185" font-weight="700">×</text>`;
    } else if (f === 0) {
      const isRoot = getPitchClass(getMidi(stringNum, 0)) === chord.rootPc;
      parts += `<circle cx="${x}" cy="${top - 13}" r="4" fill="none" stroke="${isRoot ? '#38bdf8' : '#cbd5e1'}" stroke-width="1.6"/>`;
    } else {
      const rel = f - baseF + 1;
      const y = top + (rel - 0.5) * fGap;
      const isRoot = getPitchClass(getMidi(stringNum, f)) === chord.rootPc;
      parts += `<circle cx="${x}" cy="${y}" r="6.4" fill="${isRoot ? '#38bdf8' : '#e2e8f0'}"/>`;
      if (fing > 0) {
        parts += `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#020617">${fing}</text>`;
      }
    }
  }
  parts += `</svg>`;
  return parts;
}

export function createChordsModule(container, getSettings) {
  let mode = 'lib';        // 'lib' | 'quiz' | 'prog'
  let cat = 'all';
  let playStyle = 'strum'; // 'strum' | 'arp'
  let quizPool = 'basic';  // 'basic' | 'open' | 'all'
  let currentQ = null;
  let feedback = null;
  let streak = 0;
  let playingProgId = null;
  let progTimer = null;

  function stopProg() {
    if (progTimer) {
      clearTimeout(progTimer);
      progTimer = null;
    }
    playingProgId = null;
  }

  function playProgression(prog) {
    stopProg();
    playingProgId = prog.id;
    const stepDur = playStyle === 'arp' ? 1450 : 1200;
    let idx = 0;
    const run = () => {
      if (playingProgId !== prog.id || idx >= prog.chords.length) {
        playingProgId = null;
        document.querySelectorAll('.prog-chord-mini').forEach(el => el.classList.remove('active-chord'));
        return;
      }
      const cid = prog.chords[idx];
      const ch = CHORD_LIB.find(c => c.id === cid);
      document.querySelectorAll('.prog-chord-mini').forEach(el => el.classList.remove('active-chord'));
      const activeEl = container.querySelector(`[data-prog-id="${prog.id}"] [data-pidx="${idx}"]`);
      if (activeEl) activeEl.classList.add('active-chord');
      if (ch) strumChord(ch, playStyle);
      idx++;
      progTimer = setTimeout(run, stepDur);
    };
    run();
  }

  function getQuizList() {
    if (quizPool === 'basic') return CHORD_LIB.filter(c => ['C','G','D','Em','Am'].includes(c.id));
    if (quizPool === 'open')  return CHORD_LIB.filter(c => c.cat === 'maj' || c.cat === 'min');
    return CHORD_LIB;
  }

  function nextQuestion() {
    const list = getQuizList();
    let pick = list[Math.floor(Math.random() * list.length)];
    if (currentQ && pick.id === currentQ.id && list.length > 1) {
      pick = list[(list.indexOf(pick) + 1) % list.length];
    }
    currentQ = pick;
    feedback = null;
    render();
    setTimeout(() => strumChord(currentQ, playStyle), 120);
  }

  function handleAnswer(id) {
    if (!currentQ || feedback) return;
    const ok = id === currentQ.id;
    if (ok) streak++; else streak = 0;
    guitarAudio.playFeedback(ok ? 'correct' : 'wrong');
    setTimeout(() => strumChord(currentQ, playStyle), 220);
    feedback = {
      ok,
      msg: ok ? `回答正确！正是 ${currentQ.full}` : `答错了，正确答案是 ${currentQ.full}`,
    };
    render();
    if (ok) setTimeout(() => { if (feedback?.ok) nextQuestion(); }, 1500);
  }

  function render() {
    const settings = getSettings();
    if (mode === 'quiz' && !currentQ) currentQ = CHORD_LIB[0];

    container.innerHTML = `
      <div class="quiz-toolbar card">
        <div class="mode-switch">
          <button class="mode-btn ${mode === 'lib' ? 'active' : ''}" data-cmode="lib">常用和弦图鉴</button>
          <button class="mode-btn ${mode === 'quiz' ? 'active' : ''}" data-cmode="quiz">和弦听声测验</button>
          <button class="mode-btn ${mode === 'prog' ? 'active' : ''}" data-cmode="prog">进行与转换</button>
        </div>

        <div class="preset-group">
          <button class="chip ${playStyle === 'strum' ? 'active' : ''}" data-cstyle="strum">扫弦播放</button>
          <button class="chip ${playStyle === 'arp' ? 'active' : ''}" data-cstyle="arp">分解拨弦</button>
        </div>

        ${mode === 'lib' ? `
          <div class="preset-group">
            ${CATS.map(c => `<button class="chip ${cat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}
          </div>
        ` : mode === 'quiz' ? `
          <div class="preset-group">
            <button class="chip ${quizPool === 'basic' ? 'active' : ''}" data-qpool="basic">入门5和弦</button>
            <button class="chip ${quizPool === 'open' ? 'active' : ''}" data-qpool="open">大小三全集</button>
            <button class="chip ${quizPool === 'all' ? 'active' : ''}" data-qpool="all">全部含七和弦</button>
          </div>
          <div class="streak-badge">连击 <strong>${streak}</strong></div>
        ` : `
          <span class="hint-line">C 大调示范 · 点击「▶ 播放进行」自动连播并高亮当前和弦</span>
        `}
      </div>
      <div id="chords-body"></div>
    `;

    container.querySelectorAll('[data-cmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopProg();
        mode = btn.dataset.cmode;
        if (mode === 'quiz') nextQuestion();
        else render();
      });
    });
    container.querySelectorAll('[data-cstyle]').forEach(btn => {
      btn.addEventListener('click', () => { playStyle = btn.dataset.cstyle; render(); });
    });
    container.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => { cat = btn.dataset.cat; render(); });
    });
    container.querySelectorAll('[data-qpool]').forEach(btn => {
      btn.addEventListener('click', () => { quizPool = btn.dataset.qpool; nextQuestion(); });
    });

    const body = container.querySelector('#chords-body');

    if (mode === 'lib') {
      const list = cat === 'all' ? CHORD_LIB : CHORD_LIB.filter(c => c.cat === cat);
      body.innerHTML = `
        <div class="card">
          <h3>常用吉他和弦指法（点击卡片试听）</h3>
          <p><strong>蓝色圆点</strong> 为根音，圆点内数字 <code>1/2/3/4</code> 对应 食/中/无名/小指，<code>×</code> 表示不弹，<code>○</code> 表示空弦。</p>
          <div class="chord-grid">
            ${list.map(ch => {
              const tones = [...new Set(ch.frets.map((f, i) => f >= 0 ? getNoteName(getPitchClass(getMidi(6 - i, f)), settings.accidental) : null).filter(Boolean))];
              return `
                <button class="chord-card" data-play-chord="${ch.id}">
                  <div class="chord-title"><strong>${ch.name}</strong><small>${ch.full}</small></div>
                  ${buildChordSvg(ch)}
                  <div class="chord-tones">${tones.join(' · ')}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-play-chord]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ch = CHORD_LIB.find(c => c.id === btn.dataset.playChord);
          if (ch) strumChord(ch, playStyle);
        });
      });
    } else if (mode === 'prog') {
      body.innerHTML = `
        <div class="card">
          <h3>常用和弦进行（C 大调级数示范）</h3>
          <p>点击任意进行的「播放进行」即可按顺序自动连播，方便感受级数之间的张力与解决；也可以单独点击某一个和弦试听。</p>
          <div class="prog-list">
            ${PROGRESSIONS.map(p => `
              <div class="prog-card" data-prog-id="${p.id}">
                <div class="prog-head">
                  <div>
                    <strong>${p.title}</strong>
                    <small>${p.roman} · ${p.songs}</small>
                  </div>
                  <button class="btn btn-primary btn-sm" data-play-prog="${p.id}">▶ 播放进行</button>
                </div>
                <div class="prog-chords-row">
                  ${p.chords.map((cid, idx) => {
                    const ch = CHORD_LIB.find(c => c.id === cid);
                    return `
                      <button class="prog-chord-mini" data-pidx="${idx}" data-single-cid="${cid}">
                        <strong>${cid}</strong>
                        ${ch ? buildChordSvg(ch) : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
                <div class="prog-tip">💡 转换要点：${p.tip}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3>新手和弦转换黄金技巧</h3>
          <div class="interval-grid">
            ${TRANSITION_TIPS.map(t => `
              <div class="interval-card" style="cursor:default;">
                <div class="iv-head">
                  <strong style="color:#38bdf8">${t.pair}</strong>
                  <span class="iv-badge">${t.tag}</span>
                </div>
                <div class="iv-meta" style="line-height:1.55;">${t.desc}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-play-prog]').forEach(btn => {
        btn.addEventListener('click', () => {
          const prog = PROGRESSIONS.find(p => p.id === btn.dataset.playProg);
          if (prog) playProgression(prog);
        });
      });
      body.querySelectorAll('[data-single-cid]').forEach(btn => {
        btn.addEventListener('click', () => {
          stopProg();
          const ch = CHORD_LIB.find(c => c.id === btn.dataset.singleCid);
          if (ch) strumChord(ch, playStyle);
        });
      });
    } else {
      const list = getQuizList();
      body.innerHTML = `
        <div class="card quiz-stage">
          <div class="prompt-bar">
            <div class="prompt-text">
              <span class="prompt-tag">吉他和弦听辨</span>
              <h2>请判断刚播放的是哪一个吉他和弦？</h2>
            </div>
            <div class="prompt-actions">
              <button class="btn btn-accent" id="chd-replay">🔊 重播和弦</button>
              <button class="btn btn-primary" id="chd-next">下一题 →</button>
            </div>
          </div>
          ${feedback ? `
            <div class="feedback-banner ${feedback.ok ? 'fb-ok' : 'fb-bad'}">${feedback.msg}</div>
            <div class="chord-reveal">
              <div class="chord-card" style="cursor:default;max-width:170px;">
                <div class="chord-title"><strong>${currentQ.name}</strong><small>${currentQ.full}</small></div>
                ${buildChordSvg(currentQ)}
              </div>
            </div>
          ` : ''}
          <div class="answer-grid" style="grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));">
            ${list.map(ch => `
              <button class="ans-btn ${feedback && ch.id === currentQ.id ? 'ans-correct' : ''}" data-ans-cid="${ch.id}" ${feedback ? 'disabled' : ''}>
                ${ch.name}
              </button>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelector('#chd-replay').addEventListener('click', () => strumChord(currentQ, playStyle));
      body.querySelector('#chd-next').addEventListener('click', nextQuestion);
      body.querySelectorAll('[data-ans-cid]').forEach(btn => {
        btn.addEventListener('click', () => handleAnswer(btn.dataset.ansCid));
      });
    }
  }

  render();
  return { refresh: render };
}
