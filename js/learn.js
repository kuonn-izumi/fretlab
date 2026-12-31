// Visual fretboard memorization lessons (图文并茂交互教学)
import { renderFretboard } from './fretboard.js';
import { getMidi, getPitchClass, formatPitchLabel, getCagedShapesForKey, KEYS, getNoteName } from './music.js';
import { guitarAudio } from './audio.js';

const LESSONS = [
  { id: 'landmarks', title: '1. 地标音锚定法', badge: '入门必学' },
  { id: 'octaves',   title: '2. 八度几何形状', badge: '核心神技' },
  { id: 'caged',     title: '3. CAGED 根音地图', badge: '全指板串联' },
  { id: 'symmetry',  title: '4. 对称与12品循环', badge: '减半记忆量' },
  { id: 'beadg',     title: '5. BEADG 四度规律', badge: '乐理进阶' },
];

export function createLearnModule(container, getSettings) {
  let activeLesson = 'landmarks';
  let octaveAnchor = { string: 6, fret: 5 }; // A2
  let cagedKeyPc = 7; // G major
  let cagedFilter = 'ALL';

  function render() {
    const settings = getSettings();
    container.innerHTML = `
      <div class="lesson-pills">
        ${LESSONS.map(l => `
          <button class="lesson-pill ${activeLesson === l.id ? 'active' : ''}" data-lesson="${l.id}">
            <span>${l.title}</span>
            <small>${l.badge}</small>
          </button>
        `).join('')}
      </div>
      <div class="card lesson-card">
        <div id="lesson-copy"></div>
        <div id="lesson-controls" class="lesson-controls"></div>
        <div class="fretboard-scroll">
          <div id="lesson-fb"></div>
        </div>
        <div id="lesson-tip" class="lesson-tip"></div>
      </div>
    `;

    container.querySelectorAll('.lesson-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        activeLesson = btn.dataset.lesson;
        render();
      });
    });

    const copyEl = container.querySelector('#lesson-copy');
    const ctrlEl = container.querySelector('#lesson-controls');
    const fbEl = container.querySelector('#lesson-fb');
    const tipEl = container.querySelector('#lesson-tip');

    if (activeLesson === 'landmarks') {
      copyEl.innerHTML = `
        <h3>地标音锚定法（先记 6 弦和 5 弦）</h3>
        <p>不要一上来背 132 个音！利用指板上的<strong>记号圆点（3、5、7、9、12 品）</strong>当做路标，先锁定 6 弦和 5 弦的自然音。记住黄金规则：<strong>B–C 和 E–F 之间只隔 1 品（半音）</strong>，其余自然音之间都隔 1 个品格（全音）。</p>
      `;
      const hl = new Map();
      const markerFrets = [0, 3, 5, 7, 10, 12];
      for (const s of [6, 5]) {
        for (const f of markerFrets) {
          const midi = getMidi(s, f);
          hl.set(`${s}-${f}`, {
            color: s === 6 ? '#38bdf8' : '#a78bfa',
            label: formatPitchLabel(midi, settings),
            ring: f === 12 ? '#fbbf24' : '#e2e8f0',
          });
        }
      }
      renderFretboard(fbEl, {
        ...settings,
        maxFret: settings.maxFret || 22,
        highlights: hl,
        showAllLabels: false,
        onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
      });
      tipEl.innerHTML = `
        <div class="tip-grid">
          <div class="tip-box"><span class="dot dot-cyan"></span><strong>6弦路标：</strong>0(E) · 3(G) · 5(A) · 7(B) · 10(D) · 12(E)</div>
          <div class="tip-box"><span class="dot dot-purple"></span><strong>5弦路标：</strong>0(A) · 3(C) · 5(D) · 7(E) · 10(G) · 12(A)</div>
        </div>
        <p class="hint-line">提示：点击指板上任意位置可以试听电吉他拨弦音。</p>
      `;
    } else if (activeLesson === 'octaves') {
      const { string: s, fret: f } = octaveAnchor;
      const anchorMidi = getMidi(s, f);
      const anchorPc = getPitchClass(anchorMidi);
      const anchorName = formatPitchLabel(anchorMidi, settings);

      copyEl.innerHTML = `
        <h3>八度几何形状法（点击指板切换起点）</h3>
        <p>只要知道低音弦上的一个音，用固定几何形状就能瞬间推算出高八度的同名音：<strong>标准规则是「下 2 弦、右 2 品」</strong>；一旦跨越 <strong>G 弦 → B 弦</strong>（大三度定弦），需要多偏移 1 品，变成<strong>「下 2 弦、右 3 品」</strong>。</p>
      `;

      const hl = new Map();
      const lines = [];
      const chain = [{ string: s, fret: f }];
      let curS = s;
      let curF = f;
      while (curS - 2 >= 1) {
        // Check if crossing between G(3) and B(2)
        const crossesGB = (curS >= 3 && curS - 2 <= 2);
        const nextS = curS - 2;
        const nextF = curF + (crossesGB ? 3 : 2);
        if (nextF > (settings.maxFret || 22)) break;
        chain.push({ string: nextS, fret: nextF, bumped: crossesGB });
        lines.push({
          from: { string: curS, fret: curF },
          to: { string: nextS, fret: nextF },
          color: crossesGB ? '#fbbf24' : '#38bdf8',
          dashed: crossesGB,
        });
        curS = nextS;
        curF = nextF;
      }

      // Highlight anchor & octave chain
      chain.forEach((pt, idx) => {
        const midi = getMidi(pt.string, pt.fret);
        hl.set(`${pt.string}-${pt.fret}`, {
          color: idx === 0 ? '#34d399' : (pt.bumped ? '#fbbf24' : '#38bdf8'),
          label: formatPitchLabel(midi, settings),
          pulse: idx === 0,
        });
      });

      renderFretboard(fbEl, {
        ...settings,
        maxFret: settings.maxFret || 22,
        highlights: hl,
        lines,
        onCellClick: ({ string, fret, midi }) => {
          guitarAudio.playMidi(midi);
          octaveAnchor = { string, fret };
          render();
        },
      });
      tipEl.innerHTML = `
        <div class="tip-grid">
          <div class="tip-box"><span class="dot dot-green"></span>当前起点：<strong>${s}弦 ${f}品 (${anchorName})</strong></div>
          <div class="tip-box"><span class="dot dot-cyan"></span>实线：标准 <strong>右移 +2 品</strong></div>
          <div class="tip-box"><span class="dot dot-amber"></span>虚线：跨 G–B 弦 <strong>右移 +3 品</strong></div>
        </div>
        <p class="hint-line">提示：在 6 弦、5 弦、4 弦上任意点击，观察八度链条如何跟着移动。</p>
      `;
    } else if (activeLesson === 'caged') {
      const shapes = getCagedShapesForKey(cagedKeyPc, settings.maxFret || 22);
      const visibleShapes = cagedFilter === 'ALL' ? shapes : shapes.filter(sh => sh.name === cagedFilter);

      copyEl.innerHTML = `
        <h3>CAGED 根音地图（大调指型串联）</h3>
        <p>整个吉他指板其实是由开放和弦 <strong>C → A → G → E → D</strong> 五个指型首尾相接循环构成的。记住每个指型的<strong>根音（亮环）</strong>，你就能把音阶、和弦和指板音名彻底打通。</p>
      `;
      ctrlEl.innerHTML = `
        <label class="inline-ctrl">选择主调：
          <select id="caged-key-select">
            ${KEYS.map(k => `<option value="${k.pc}" ${k.pc === cagedKeyPc ? 'selected' : ''}>${k.label} 大调</option>`).join('')}
          </select>
        </label>
        <div class="chip-group">
          ${['ALL', 'C', 'A', 'G', 'E', 'D'].map(name => `
            <button class="chip ${cagedFilter === name ? 'active' : ''}" data-shape="${name}">${name === 'ALL' ? '全部显示' : name + ' 指型'}</button>
          `).join('')}
        </div>
      `;
      ctrlEl.querySelector('#caged-key-select').addEventListener('change', (e) => {
        cagedKeyPc = Number(e.target.value);
        render();
      });
      ctrlEl.querySelectorAll('.chip').forEach(btn => {
        btn.addEventListener('click', () => {
          cagedFilter = btn.dataset.shape;
          render();
        });
      });

      const hl = new Map();
      for (const sh of visibleShapes) {
        for (const pt of sh.points) {
          const midi = getMidi(pt.string, pt.fret);
          hl.set(`${pt.string}-${pt.fret}`, {
            color: sh.color,
            label: formatPitchLabel(midi, settings),
            ring: pt.isRoot ? '#ffffff' : undefined,
            pulse: pt.isRoot,
          });
        }
      }
      renderFretboard(fbEl, {
        ...settings,
        maxFret: settings.maxFret || 22,
        highlights: hl,
        onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
      });
      const rootName = getNoteName(cagedKeyPc, settings.accidental);
      tipEl.innerHTML = `
        <p class="hint-line">当前显示 <strong>${rootName} 大调</strong> 的 CAGED 骨架，带白色脉冲光环的圆点就是 <strong>根音 ${rootName}</strong>。点击任意圆点试听。</p>
      `;
    } else if (activeLesson === 'symmetry') {
      copyEl.innerHTML = `
        <h3>1 弦 = 6 弦 & 12 品完全循环</h3>
        <p>最省力的两个“作弊规则”：第一，<strong>1 弦和 6 弦音名完全一样</strong>（只是差两个八度）；第二，<strong>12 品以后所有音名和 0–11 品一模一样</strong>。掌握这两点，你的记忆负担直接减少超过一半。</p>
      `;
      const hl = new Map();
      const lines = [];
      for (const f of [0, 3, 5, 7, 12]) {
        const m6 = getMidi(6, f);
        const m1 = getMidi(1, f);
        hl.set(`6-${f}`, { color: '#38bdf8', label: formatPitchLabel(m6, settings) });
        hl.set(`1-${f}`, { color: '#34d399', label: formatPitchLabel(m1, settings) });
        lines.push({ from: { string: 6, fret: f }, to: { string: 1, fret: f }, color: 'rgba(56,189,248,0.45)', dashed: true });
      }
      renderFretboard(fbEl, {
        ...settings,
        maxFret: settings.maxFret || 22,
        highlights: hl,
        lines,
        onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
      });
      tipEl.innerHTML = `
        <div class="tip-grid">
          <div class="tip-box"><span class="dot dot-cyan"></span>6 弦 0/3/5/7/12 品 = E / G / A / B / E</div>
          <div class="tip-box"><span class="dot dot-green"></span>1 弦 0/3/5/7/12 品 = E / G / A / B / E（完全同步）</div>
        </div>
      `;
    } else if (activeLesson === 'beadg') {
      copyEl.innerHTML = `
        <h3>BEADG 四度规律（横向与纵向串联）</h3>
        <p>吉他除了 G–B 弦以外，相邻两根弦都是<strong>纯四度</strong>。沿着同一品格从 6 弦往上读，音名会遵循经典的 <strong>B → E → A → D → G → C → F</strong> 循环，帮你快速推算任意相邻弦上的音。</p>
      `;
      const hl = new Map();
      const f = 5;
      for (let s = 6; s >= 1; s--) {
        const midi = getMidi(s, f);
        hl.set(`${s}-${f}`, {
          color: s === 2 ? '#fbbf24' : '#38bdf8',
          label: formatPitchLabel(midi, settings),
        });
      }
      const lines = [{ from: { string: 6, fret: f }, to: { string: 1, fret: f }, color: '#a78bfa', dashed: false }];
      renderFretboard(fbEl, {
        ...settings,
        maxFret: settings.maxFret || 22,
        highlights: hl,
        lines,
        onCellClick: ({ midi }) => guitarAudio.playMidi(midi),
      });
      tipEl.innerHTML = `
        <div class="tip-box">以 <strong>5 品</strong> 为例（从 6 弦到 1 弦）：<strong>A → D → G → C → E(B弦-1品!) → A</strong>。记住 G 到 B 弦少一个半音，所以音名提前一位。</div>
      `;
    }
  }

  render();
  return { refresh: render };
}
