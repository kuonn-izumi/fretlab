// Real-time Microphone Tuner & Pitch Detector (100% offline Web Audio API)
import { getNoteName, getPitchClass, getOctave } from './music.js';

// Normalized autocorrelation pitch detection (robust for guitar & piano fundamentals)
function detectPitch(buf, sampleRate) {
  const size = buf.length;
  let rms = 0;
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / size);
  if (rms < 0.012) return null; // silence gate

  const minPeriod = Math.floor(sampleRate / 1100); // ~C6
  const maxPeriod = Math.floor(sampleRate / 55);   // ~A1
  let bestOffset = -1;
  let bestCorr = 0;

  for (let offset = minPeriod; offset <= maxPeriod; offset++) {
    let corr = 0;
    let norm1 = 0;
    let norm2 = 0;
    for (let i = 0; i < size - offset; i++) {
      const a = buf[i];
      const b = buf[i + offset];
      corr += a * b;
      norm1 += a * a;
      norm2 += b * b;
    }
    const denom = Math.sqrt(norm1 * norm2) || 1;
    const ncorr = corr / denom;
    if (ncorr > bestCorr) {
      bestCorr = ncorr;
      bestOffset = offset;
    }
  }

  if (bestOffset === -1 || bestCorr < 0.72) return null;
  return sampleRate / bestOffset;
}

function freqToMidiFloat(freq) {
  return 69 + 12 * Math.log2(freq / 440);
}

export function renderTunerCard(slot, { getSettings, showToast }) {
  let stream = null;
  let ctx = null;
  let analyser = null;
  let rafId = null;
  let running = false;

  function draw() {
    slot.innerHTML = `
      <div class="card tool-card">
        <div class="explore-head">
          <div>
            <h3>麦克风实时调音器（离线本地识别）</h3>
            <p class="hint-line">音频仅在浏览器本地分析，不会上传任何数据。弹响单音即可显示音名与音分偏差。</p>
          </div>
          <button class="btn ${running ? 'btn-danger' : 'btn-primary'}" id="tuner-toggle">
            ${running ? '⏹ 关闭麦克风' : '🎤 开启调音器'}
          </button>
        </div>

        <div class="tuner-display">
          <div class="tuner-note" id="tuner-note">—</div>
          <div class="tuner-freq" id="tuner-freq">等待音频输入...</div>
          <div class="tuner-meter">
            <div class="tuner-scale">
              <span>-50¢</span><span>-25¢</span><span class="tuner-center">0</span><span>+25¢</span><span>+50¢</span>
            </div>
            <div class="tuner-track">
              <div class="tuner-zone"></div>
              <div class="tuner-needle" id="tuner-needle" style="left:50%;"></div>
            </div>
          </div>
          <div class="tuner-cents" id="tuner-cents">音准偏差：—</div>
        </div>
      </div>
    `;

    slot.querySelector('#tuner-toggle').addEventListener('click', () => {
      if (running) stop();
      else start();
    });
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      running = true;
      draw();
      loop();
    } catch {
      if (showToast) showToast('无法访问麦克风，请检查浏览器权限或确认使用 localhost/HTTPS');
    }
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (ctx) { ctx.close().catch(() => {}); ctx = null; }
    analyser = null;
    draw();
  }

  function loop() {
    if (!running || !analyser) return;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    const freq = detectPitch(buf, ctx.sampleRate);

    const noteEl = slot.querySelector('#tuner-note');
    const freqEl = slot.querySelector('#tuner-freq');
    const needle = slot.querySelector('#tuner-needle');
    const centsEl = slot.querySelector('#tuner-cents');

    if (freq && noteEl) {
      const mFloat = freqToMidiFloat(freq);
      const mRound = Math.round(mFloat);
      const cents = Math.round((mFloat - mRound) * 100);
      const settings = getSettings();
      const name = getNoteName(getPitchClass(mRound), settings.accidental) + getOctave(mRound);
      const inTune = Math.abs(cents) <= 5;

      noteEl.textContent = name;
      noteEl.classList.toggle('in-tune', inTune);
      freqEl.textContent = `${freq.toFixed(1)} Hz`;
      const pct = Math.max(0, Math.min(100, 50 + cents));
      needle.style.left = `${pct}%`;
      needle.classList.toggle('in-tune', inTune);
      centsEl.textContent = inTune ? `音准精准！(${cents >= 0 ? '+' : ''}${cents} ¢)` : `音准偏差：${cents >= 0 ? '+' : ''}${cents} ¢ ${cents < 0 ? '(偏低，拧紧)' : '(偏高，放松)'}`;
    }

    rafId = requestAnimationFrame(loop);
  }

  draw();
}
