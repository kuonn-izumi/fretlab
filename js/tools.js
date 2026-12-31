// Tools module: Musical Metronome (subdivisions, patterns, woodblock & voice count), Wake Lock, Cache/Backup & Tuner
import { guitarAudio, TONE_PRESETS } from './audio.js';
import { renderTunerCard } from './tuner.js';

// Subdivision offsets inside a single beat (ratio 0..1)
const RHYTHM_PATTERNS = {
  quarter:   { label: '四分音符',       offsets: [0] },
  eighth:    { label: '八分音符',       offsets: [0, 0.5] },
  triplet:   { label: '三连音',         offsets: [0, 1/3, 2/3] },
  sixteenth: { label: '十六分音符',     offsets: [0, 0.25, 0.5, 0.75] },
  '8_16':    { label: '前八后十六',     offsets: [0, 0.5, 0.75] },
  '16_8':    { label: '前十六后八',     offsets: [0, 0.25, 0.5] },
  swing:     { label: '摇摆 (Swing)',   offsets: [0, 2/3] },
};

const SOUND_MODES = [
  { id: 'click', label: '电子滴答' },
  { id: 'wood',  label: '木鱼击鼓' },
  { id: 'voice', label: '人声报数 (1-2-3-4)' },
];

const TIME_SIGS = [
  { id: '2/4',  label: '2/4',  beats: 2,  secondary: [] },
  { id: '3/4',  label: '3/4',  beats: 3,  secondary: [] },
  { id: '4/4',  label: '4/4',  beats: 4,  secondary: [] },
  { id: '6/8',  label: '6/8',  beats: 6,  secondary: [3] },
  { id: '5/4',  label: '5/4',  beats: 5,  secondary: [3] },
  { id: '7/8',  label: '7/8',  beats: 7,  secondary: [3, 5] },
  { id: '12/8', label: '12/8', beats: 12, secondary: [3, 6, 9] },
];

export function createToolsModule(container, { getSettings, showToast }) {
  // Metronome state
  let bpm = 90;
  let timeSigId = '4/4';
  let beatsPerBar = 4;
  let patternId = 'quarter';
  let soundMode = 'wood'; // 'click' | 'wood' | 'voice'
  let running = false;
  let currentBeat = 0;
  let barCount = 0;
  let autoInc = false;
  let autoIncBars = 4;
  let autoIncStep = 5;
  let nextBeatTime = 0;
  let timerId = null;
  let tapTimes = [];

  // Wake Lock state
  let wakeLock = null;
  let wakeSupported = 'wakeLock' in navigator;

  function speakCount(beatNum) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const lang = document.documentElement.lang || 'zh-CN';
      const wordsZh = ['一', '二', '三', '四', '五', '六'];
      const wordsEn = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
      const u = new SpeechSynthesisUtterance(
        lang.startsWith('zh') ? (wordsZh[beatNum - 1] || String(beatNum)) : (wordsEn[beatNum - 1] || String(beatNum))
      );
      u.lang = lang.startsWith('zh') ? 'zh-CN' : 'en-US';
      u.rate = Math.min(2.2, Math.max(1.1, bpm / 65));
      u.pitch = beatNum === 1 ? 1.18 : 0.98;
      u.volume = 0.95;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore if speech synthesis is blocked
    }
  }

  function scheduleSubClick(time, level) {
    // level: 'accent' (beat 1), 'beat' (other main beats), 'sub' (subdivisions)
    guitarAudio.init();
    const ctx = guitarAudio.ctx;

    if (soundMode === 'voice' && level !== 'sub') {
      // Still play a tiny subtle tick under voice so timing stays razor-sharp
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'sine';
      tick.frequency.setValueAtTime(level === 'accent' ? 1200 : 880, time);
      tg.gain.setValueAtTime(0.001, time);
      tg.gain.linearRampToValueAtTime(0.14, time + 0.002);
      tg.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      tick.connect(tg);
      tg.connect(guitarAudio.masterGain);
      tick.start(time);
      tick.stop(time + 0.035);
      return;
    }

    if (soundMode === 'wood') {
      // Warm woodblock / rimshot percussion using filtered resonant triangle
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = level === 'accent' ? 980 : level === 'beat' ? 660 : 490;
      osc.frequency.setValueAtTime(baseFreq * 1.18, time);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.018);
      filter.type = 'bandpass';
      filter.frequency.value = baseFreq * 1.3;
      filter.Q.value = 3.2;

      const amp = level === 'accent' ? 0.95 : level === 'secondary' ? 0.72 : level === 'beat' ? 0.50 : 0.28;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(amp, time + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(guitarAudio.masterGain);
      osc.start(time);
      osc.stop(time + 0.075);
      return;
    }

    // Crisp electronic click with clear 3-tier hierarchy
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = level === 'accent' ? 'square' : 'sine';
    osc.frequency.setValueAtTime(level === 'accent' ? 1480 : level === 'beat' ? 920 : 620, time);
    const amp = level === 'accent' ? 0.42 : level === 'beat' ? 0.34 : 0.16;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (level === 'accent' ? 0.08 : 0.05));
    osc.connect(gain);
    gain.connect(guitarAudio.masterGain);
    osc.start(time);
    osc.stop(time + 0.09);
  }

  function updateBeatUI(beatIdx) {
    container.querySelectorAll('.beat-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === beatIdx);
    });
    const barEl = container.querySelector('#met-bar-count');
    if (barEl) barEl.textContent = `第 ${barCount + 1} 小节 · ${RHYTHM_PATTERNS[patternId].label}`;
    const bpmEl = container.querySelector('#met-bpm-val');
    if (bpmEl) bpmEl.textContent = String(bpm);
    const slider = container.querySelector('#met-bpm-slider');
    if (slider) slider.value = String(bpm);
  }

  function scheduler() {
    const ctx = guitarAudio.ctx;
    const lookahead = 0.12;
    while (nextBeatTime < ctx.currentTime + lookahead) {
      const beatIdx = currentBeat;
      const secPerBeat = 60.0 / bpm;
      const pat = RHYTHM_PATTERNS[patternId] || RHYTHM_PATTERNS.quarter;

      // Schedule main beat & all subdivision ticks inside this beat
      const sig = TIME_SIGS.find(s => s.id === timeSigId) || TIME_SIGS[2];
      const isSecondary = sig.secondary.includes(beatIdx);
      pat.offsets.forEach((ratio, idx) => {
        const subTime = nextBeatTime + ratio * secPerBeat;
        const level = idx === 0
          ? (beatIdx === 0 ? 'accent' : (isSecondary ? 'secondary' : 'beat'))
          : 'sub';
        scheduleSubClick(subTime, level);
      });

      const delayMs = Math.max(0, (nextBeatTime - ctx.currentTime) * 1000);
      setTimeout(() => {
        if (!running) return;
        updateBeatUI(beatIdx);
        if (soundMode === 'voice') speakCount(beatIdx + 1);
      }, delayMs);

      nextBeatTime += secPerBeat;
      currentBeat++;
      if (currentBeat >= beatsPerBar) {
        currentBeat = 0;
        barCount++;
        if (autoInc && barCount > 0 && barCount % autoIncBars === 0 && bpm < 220) {
          bpm = Math.min(220, bpm + autoIncStep);
        }
      }
    }
  }

  function startMetronome() {
    guitarAudio.init();
    running = true;
    currentBeat = 0;
    barCount = 0;
    nextBeatTime = guitarAudio.ctx.currentTime + 0.05;
    timerId = setInterval(scheduler, 25);
    render();
  }

  function stopMetronome() {
    running = false;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    render();
  }

  async function toggleWakeLock() {
    if (!wakeSupported) {
      if (showToast) showToast('当前浏览器不支持屏幕常亮 (Wake Lock API)');
      return;
    }
    try {
      if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
        if (showToast) showToast('已关闭屏幕常亮');
      } else {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; render(); });
        if (showToast) showToast('已开启屏幕常亮（练琴时不自动息屏）');
      }
    } catch {
      if (showToast) showToast('未能开启屏幕常亮，请确认页面在前台或为 HTTPS/localhost');
    }
    render();
  }

  function handleTapTempo() {
    const now = performance.now();
    if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes = [];
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      const avgMs = sum / (tapTimes.length - 1);
      bpm = Math.max(40, Math.min(220, Math.round(60000 / avgMs)));
      const bpmEl = container.querySelector('#met-bpm-val');
      if (bpmEl) bpmEl.textContent = String(bpm);
      const slider = container.querySelector('#met-bpm-slider');
      if (slider) slider.value = String(bpm);
    }
  }

  function render() {
    container.innerHTML = `
      <div class="tools-grid">
        <div class="card tool-card">
          <div class="explore-head">
            <div>
              <h3>高精度节拍器（Web Audio 时钟）</h3>
              <p id="met-bar-count" class="hint-line">准备就绪 · 支持节奏型、首拍重音与人声报数</p>
            </div>
            <div class="bpm-readout"><strong id="met-bpm-val">${bpm}</strong><small>BPM</small></div>
          </div>

          <div class="beat-dots-row">
            ${Array.from({ length: beatsPerBar }, (_, i) => `
              <span class="beat-dot ${i === 0 ? 'accent' : ''}">${i + 1}</span>
            `).join('')}
          </div>

          <div class="met-controls">
            <button class="btn btn-secondary btn-sm" id="met-minus">-5</button>
            <input type="range" id="met-bpm-slider" min="40" max="220" value="${bpm}" style="flex:1;accent-color:#38bdf8;" />
            <button class="btn btn-secondary btn-sm" id="met-plus">+5</button>
          </div>

          <div class="note-filter-row" style="margin-top:12px;">
            ${TIME_SIGS.map(sig => `
              <button class="chip ${timeSigId === sig.id ? 'active' : ''}" data-timesig="${sig.id}">${sig.label}</button>
            `).join('')}
            <button class="btn btn-secondary btn-sm" id="met-tap">点按测速 (Tap)</button>
            <button class="btn ${running ? 'btn-danger' : 'btn-primary'}" id="met-toggle">
              ${running ? '⏹ 停止' : '▶ 开始'}
            </button>
          </div>

          <div class="lesson-controls" style="margin-top:10px;">
            <label class="inline-ctrl">节奏型：
              <select id="met-pattern-sel">
                ${Object.entries(RHYTHM_PATTERNS).map(([id, p]) => `
                  <option value="${id}" ${id === patternId ? 'selected' : ''}>${p.label}</option>
                `).join('')}
              </select>
            </label>
            <label class="inline-ctrl">音色：
              <select id="met-sound-sel">
                ${SOUND_MODES.map(m => `<option value="${m.id}" ${m.id === soundMode ? 'selected' : ''}>${m.label}</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="met-auto-row">
            <label class="inline-ctrl">
              <input type="checkbox" id="met-auto-inc" ${autoInc ? 'checked' : ''} />
              渐进加速：每
              <select id="met-inc-bars">
                ${[2, 4, 8].map(n => `<option value="${n}" ${n === autoIncBars ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
              小节 +5 BPM
            </label>
          </div>
        </div>

        <div class="card tool-card">
          <h3>屏幕常亮 & PC 快捷键</h3>
          <div class="wake-row">
            <div>
              <strong>屏幕常亮 (Wake Lock)</strong>
              <p class="hint-line">${wakeSupported ? (wakeLock ? '当前已锁定常亮，练琴时不自动息屏。' : '在手机看谱或练指板时防止自动息屏。') : '当前浏览器不支持 Wake Lock API'}</p>
            </div>
            <button class="btn ${wakeLock ? 'btn-primary' : 'btn-secondary'}" id="btn-wakelock" ${wakeSupported ? '' : 'disabled'}>
              ${wakeLock ? '☀ 常亮中' : '开启常亮'}
            </button>
          </div>

          <div class="shortcut-list">
            <div class="sc-item"><kbd>Space</kbd><span>重播当前题目音频</span></div>
            <div class="sc-item"><kbd>→</kbd> / <kbd>Enter</kbd><span>直接跳转下一题</span></div>
            <div class="sc-item"><kbd>1</kbd> – <kbd>7</kbd><span>在答题界面快捷选择前 7 个选项</span></div>
          </div>
        </div>
      </div>

      <div class="tools-grid" style="margin-top:14px;">
        <div id="tools-tuner-slot"></div>
        <div class="card tool-card">
          <h3>离线采样缓存 & 进度备份</h3>
          <p class="hint-line">管理本地缓存的真琴采样，或在 Windows 与 Android 之间导出/导入学习热力图与偏好设置。</p>
          <div class="backup-actions">
            <button class="btn btn-primary btn-sm" id="btn-precache-sf">⬇ 一键预缓存真琴采样</button>
            <button class="btn btn-secondary btn-sm" id="btn-clear-sf-cache">清理采样缓存</button>
          </div>
          <p class="hint-line" id="sf-cache-status" style="margin:6px 0 12px;">缓存状态：检测中...</p>
          <div class="backup-actions" style="border-top:1px solid var(--border);padding-top:12px;">
            <button class="btn btn-secondary btn-sm" id="btn-export-data">📤 导出进度 (JSON)</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              📥 导入进度
              <input type="file" id="input-import-data" accept="application/json" style="display:none;" />
            </label>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#met-toggle').addEventListener('click', () => {
      if (running) stopMetronome();
      else startMetronome();
    });
    container.querySelector('#met-bpm-slider').addEventListener('input', (e) => {
      bpm = Number(e.target.value);
      container.querySelector('#met-bpm-val').textContent = String(bpm);
    });
    container.querySelector('#met-minus').addEventListener('click', () => {
      bpm = Math.max(40, bpm - 5);
      container.querySelector('#met-bpm-val').textContent = String(bpm);
      container.querySelector('#met-bpm-slider').value = String(bpm);
    });
    container.querySelector('#met-plus').addEventListener('click', () => {
      bpm = Math.min(220, bpm + 5);
      container.querySelector('#met-bpm-val').textContent = String(bpm);
      container.querySelector('#met-bpm-slider').value = String(bpm);
    });
    container.querySelector('#met-tap').addEventListener('click', handleTapTempo);
    container.querySelectorAll('[data-timesig]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sig = TIME_SIGS.find(s => s.id === btn.dataset.timesig);
        if (sig) {
          timeSigId = sig.id;
          beatsPerBar = sig.beats;
          currentBeat = 0;
          render();
        }
      });
    });
    container.querySelector('#met-pattern-sel').addEventListener('change', (e) => {
      patternId = e.target.value;
    });
    container.querySelector('#met-sound-sel').addEventListener('change', (e) => {
      soundMode = e.target.value;
    });
    container.querySelector('#met-auto-inc').addEventListener('change', (e) => {
      autoInc = e.target.checked;
    });
    container.querySelector('#met-inc-bars').addEventListener('change', (e) => {
      autoIncBars = Number(e.target.value);
    });
    container.querySelector('#btn-wakelock').addEventListener('click', toggleWakeLock);

    // Mount Microphone Tuner
    renderTunerCard(container.querySelector('#tools-tuner-slot'), { getSettings, showToast });

    // Cache Manager status & actions
    const cacheStatusEl = container.querySelector('#sf-cache-status');
    const refreshCacheStatus = async () => {
      if (!('caches' in window)) {
        if (cacheStatusEl) cacheStatusEl.textContent = '当前环境不支持 Cache API';
        return;
      }
      try {
        const cache = await caches.open('fretlab-soundfonts-v1');
        const keys = await cache.keys();
        if (cacheStatusEl) cacheStatusEl.textContent = `已离线缓存 ${keys.length} 个采样资源文件`;
      } catch {
        if (cacheStatusEl) cacheStatusEl.textContent = '暂无缓存记录';
      }
    };
    refreshCacheStatus();

    container.querySelector('#btn-precache-sf').addEventListener('click', () => {
      const sfPresets = TONE_PRESETS.filter(p => p.sf);
      if (showToast) showToast(`开始预加载 ${sfPresets.length} 套真琴采样...`);
      sfPresets.forEach((p, idx) => {
        setTimeout(() => guitarAudio._ensureSoundfont(p), idx * 450);
      });
      setTimeout(refreshCacheStatus, 4000);
    });

    container.querySelector('#btn-clear-sf-cache').addEventListener('click', async () => {
      if ('caches' in window) {
        await caches.delete('fretlab-soundfonts-v1');
        guitarAudio.sfCache.clear();
        refreshCacheStatus();
        if (showToast) showToast('已清理真琴采样离线缓存');
      }
    });

    // JSON Backup Export / Import
    container.querySelector('#btn-export-data').addEventListener('click', () => {
      const payload = {
        app: 'FRET//LAB',
        exportedAt: new Date().toISOString(),
        stats: localStorage.getItem('fretlab_stats_v1'),
        prefs: localStorage.getItem('fretlab_prefs_v1'),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fretlab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (showToast) showToast('已导出学习进度备份文件');
    });

    container.querySelector('#input-import-data').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          if (data.stats) localStorage.setItem('fretlab_stats_v1', data.stats);
          if (data.prefs) localStorage.setItem('fretlab_prefs_v1', data.prefs);
          if (showToast) showToast('导入成功！刷新页面后应用全部设置');
        } catch {
          if (showToast) showToast('文件格式无效，请选择正确的 JSON 备份');
        }
      };
      reader.readAsText(file);
    });
  }

  render();
  return { refresh: render };
}
