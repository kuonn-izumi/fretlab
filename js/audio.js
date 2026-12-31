// Web Audio API Karplus-Strong plucked string synthesizer + FX Chain
// (Procedural Room Reverb + Subtle Chorus + Per-string Pluck Position modeling)
import { midiToFreq } from './music.js';

export const TONE_PRESETS = [
  { id: 'clean',                      label: '清音电吉他 (合成)' },
  { id: 'jazz',                       label: '爵士暖音 (合成)' },
  { id: 'overdrive',                  label: '过载电吉他 (合成)' },
  { id: 'acoustic',                   label: '原声木吉他 (合成)' },
  { id: 'ukulele',                    label: '尤克里里 (合成)' },
  { id: 'piano',                      label: '标准钢琴 (合成)' },
  { id: 'synth',                      label: '纯净听音 (合成)' },
  { id: 'sf_electric_guitar_clean',   label: '★ 清音电吉他 (真琴采样)', sf: 'electric_guitar_clean' },
  { id: 'sf_electric_guitar_jazz',    label: '★ 爵士电吉他 (真琴采样)', sf: 'electric_guitar_jazz' },
  { id: 'sf_overdriven_guitar',       label: '★ 过载电吉他 (真琴采样)', sf: 'overdriven_guitar' },
  { id: 'sf_acoustic_guitar_steel',   label: '★ 钢弦木吉他 (真琴采样)', sf: 'acoustic_guitar_steel' },
  { id: 'sf_acoustic_guitar_nylon',   label: '★ 尼龙弦木吉他 (真琴采样)', sf: 'acoustic_guitar_nylon' },
  { id: 'sf_acoustic_grand_piano',    label: '★ 真实大钢琴 (真琴采样)', sf: 'acoustic_grand_piano' },
  { id: 'sf_electric_bass_finger',    label: '★ 指弹电贝斯 (真琴采样)', sf: 'electric_bass_finger' },
];

class GuitarAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.reverbNode = null;
    this.reverbWet = null;
    this.chorusDelay = null;
    this.chorusWet = null;
    this.muted = false;
    this.tone = 'clean';
    this.volume = 0.85;  // 0.0 .. 1.5 master volume multiplier
    this.bassComp = 1.8; // 1.0 (off) .. 2.8 (strong bass register compensation for piano/synth)
    this.bufferCache = new Map();
    this.sfCache = new Map();   // toneId -> Soundfont instrument
    this.sfLoading = new Set(); // toneId currently loading
    this.sfActiveOD = [];       // recent overdriven guitar voices for fast damping
    this.onStatus = null;       // optional UI callback (msg)
    this.driveCurve = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      // Force explicit dual-channel stereo output for both L and R headphones
      this.masterGain.channelCount = 2;
      this.masterGain.channelCountMode = 'explicit';
      this.masterGain.channelInterpretation = 'speakers';

      // Soft limiter-like compressor to keep polyphony clean
      const comp = this.ctx.createDynamicsCompressor();
      comp.channelCount = 2;
      comp.channelCountMode = 'explicit';
      comp.channelInterpretation = 'speakers';
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      // Procedural room/spring reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this._createRoomIR(1.6, 2.4);
      this.reverbWet = this.ctx.createGain();
      this.reverbWet.gain.value = 0.24;
      this.reverbNode.connect(this.reverbWet);
      this.reverbWet.connect(this.masterGain);

      // Subtle chorus (modulated short delay)
      this.chorusDelay = this.ctx.createDelay(0.05);
      this.chorusDelay.delayTime.value = 0.018;
      const lfo = this.ctx.createOscillator();
      const lfoDepth = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.85;
      lfoDepth.gain.value = 0.0045;
      lfo.connect(lfoDepth);
      lfoDepth.connect(this.chorusDelay.delayTime);
      lfo.start();

      this.chorusWet = this.ctx.createGain();
      this.chorusWet.gain.value = 0.22;
      this.chorusDelay.connect(this.chorusWet);
      this.chorusWet.connect(this.masterGain);

      this.driveCurve = this._makeSoftClipCurve(2.9);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  setTone(toneId) {
    this.tone = toneId;
    const preset = TONE_PRESETS.find(t => t.id === toneId);
    if (preset && preset.sf) {
      this._ensureSoundfont(preset);
    }
  }

  _ensureSoundfont(preset) {
    if (this.sfCache.has(preset.id) || this.sfLoading.has(preset.id)) return;
    if (typeof window === 'undefined' || !window.Soundfont) {
      if (this.onStatus) this.onStatus('采样引擎未加载（离线或网络受限），已自动使用本地合成音色');
      return;
    }
    this.init();
    this.sfLoading.add(preset.id);
    if (this.onStatus) this.onStatus(`正在加载真实采样：${preset.label.replace('★ ', '')}（首次加载后自动离线缓存）...`);
    window.Soundfont.instrument(this.ctx, preset.sf, {
      soundfont: 'FluidR3_GM',
      format: 'mp3',
      destination: this.masterGain,
      nameToUrl: (name, soundfont, format) =>
        `https://fastly.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/${soundfont}/${name}-${format}.js`,
    }).then((inst) => {
      this.sfCache.set(preset.id, inst);
      this.sfLoading.delete(preset.id);
      if (this.onStatus) this.onStatus(`已就绪：${preset.label.replace('★ ', '')}`);
      if (this.tone === preset.id) {
        inst.play(preset.sf.includes('bass') ? 40 : (preset.sf.includes('piano') ? 60 : 52), this.ctx.currentTime, { duration: 2.2, gain: 1.1 });
      }
    }).catch(() => {
      this.sfLoading.delete(preset.id);
      if (this.onStatus) this.onStatus(`采样加载失败（可能离线或网络超时），已回退到本地合成音色`);
    });
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1.5, Number(val)));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setBassComp(val) {
    this.bassComp = Math.max(1.0, Math.min(2.8, Number(val) || 1.8));
  }

  _makeSoftClipCurve(amount) {
    const n = 2048;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * amount);
    }
    return curve;
  }

  _createRoomIR(seconds, decayRate) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decayRate);
        const white = (Math.random() * 2 - 1) * env;
        // Gently darken reverb tail like a warm guitar room / spring tank
        lp = lp * 0.45 + white * 0.55;
        data[i] = lp;
      }
    }
    return ir;
  }

  _createKarplusStrongBuffer(midi, freq, duration, params) {
    const sr = this.ctx.sampleRate;
    const length = Math.floor(sr * duration);
    const buffer = this.ctx.createBuffer(2, length, sr);
    const data = buffer.getChannelData(0);
    const dataR = buffer.getChannelData(1);

    const period = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(period);

    // String thickness modeling: low wound strings (midi < 55) are warmer/thicker
    const lowFactor = Math.max(0, Math.min(1, (64 - midi) / 24)); // 1 at E2, 0 at E4+
    const pluckSmooth = Math.min(0.8, (params.pluckSmooth ?? 0.35) + lowFactor * 0.18);

    // Generate pick excitation burst
    let prevNoise = 0;
    const rawBurst = new Float32Array(period);
    for (let i = 0; i < period; i++) {
      const white = Math.random() * 2 - 1;
      prevNoise = prevNoise * pluckSmooth + white * (1 - pluckSmooth);
      rawBurst[i] = prevNoise * (params.pluckGain ?? 1.0);
    }

    // Apply pluck-position comb filter (neck vs bridge pickup character)
    const pluckPos = Math.max(1, Math.min(period - 1, Math.floor(period * (params.pluckPos ?? 0.28))));
    for (let i = 0; i < period; i++) {
      ring[i] = rawBurst[i] - 0.55 * rawBurst[(i - pluckPos + period) % period];
    }

    // Natural sustain & brightness scaled by string register
    const decay = Math.pow(params.baseDecay ?? 0.9965, Math.max(0.5, 210 / freq) * 0.22 + 0.78);
    const damp = Math.min(0.9988, Math.max(0.986, decay));
    const brightness = Math.max(0.32, Math.min(0.72, (params.brightness ?? 0.52) - lowFactor * 0.08));

    let idx = 0;
    for (let i = 0; i < length; i++) {
      const nextIdx = (idx + 1) % period;
      const sample = ring[idx];
      data[i] = sample;
      ring[idx] = damp * (sample * brightness + ring[nextIdx] * (1 - brightness));
      idx = nextIdx;
    }

    // Smooth fade-out tail
    const fadeLen = Math.min(length, Math.floor(sr * 0.14));
    for (let i = 0; i < fadeLen; i++) {
      data[length - 1 - i] *= i / fadeLen;
    }
    // Mirror L into R so guitar pluck is guaranteed dual-channel stereo
    dataR.set(data);
    return buffer;
  }

  _getPluckBuffer(midi, tone, duration) {
    const key = `${tone}-${midi}`;
    if (this.bufferCache.has(key)) return this.bufferCache.get(key);

    const freq = midiToFreq(midi);
    const presetMap = {
      clean:     { baseDecay: 0.9968, brightness: 0.54, pluckSmooth: 0.36, pluckPos: 0.26, pluckGain: 1.05 },
      jazz:      { baseDecay: 0.9970, brightness: 0.42, pluckSmooth: 0.52, pluckPos: 0.42, pluckGain: 1.05 },
      overdrive: { baseDecay: 0.9975, brightness: 0.48, pluckSmooth: 0.28, pluckPos: 0.18, pluckGain: 1.18 },
      acoustic:  { baseDecay: 0.9964, brightness: 0.64, pluckSmooth: 0.16, pluckPos: 0.22, pluckGain: 1.05 },
      ukulele:   { baseDecay: 0.9935, brightness: 0.44, pluckSmooth: 0.48, pluckPos: 0.30, pluckGain: 1.12 },
    };
    const buf = this._createKarplusStrongBuffer(midi, freq, duration, presetMap[tone] || presetMap.clean);
    if (this.bufferCache.size > 180) {
      const firstKey = this.bufferCache.keys().next().value;
      this.bufferCache.delete(firstKey);
    }
    this.bufferCache.set(key, buf);
    return buf;
  }

  playMidi(midi, duration) {
    if (this.muted) return;
    this.init();

    const now = this.ctx.currentTime;
    const freq = midiToFreq(midi);
    const tone = this.tone;

    // Route to real recorded SoundFont instrument if selected & loaded
    const preset = TONE_PRESETS.find(t => t.id === tone);
    if (preset && preset.sf) {
      const inst = this.sfCache.get(tone);
      if (inst) {
        const bassFactor = Math.max(0, Math.min(1, (60 - midi) / 36));
        const isOD = preset.sf === 'overdriven_guitar';
        // Boost SoundFont samples to match synthesized tone loudness
        const sfGain = preset.sf.includes('piano')
          ? (2.25 + bassFactor * (this.bassComp - 1) * 1.15)
          : (isOD ? 1.75 : 2.20);
        const sfDur = duration || (isOD ? 1.55 : 3.2);

        if (isOD) {
          // Prune expired voices; damp older voices if clicking rapidly (>250ms apart = single note choke)
          const nowMs = performance.now();
          this.sfActiveOD = this.sfActiveOD.filter(v => nowMs - v.t < 2000);
          const sameBurst = this.sfActiveOD.some(v => nowMs - v.t < 220);
          if (!sameBurst) {
            // New pluck: smoothly choke previous distorted notes so they don't turn muddy
            for (const v of this.sfActiveOD) {
              try { v.node.stop(now + 0.06); } catch {}
            }
            this.sfActiveOD = [];
          } else if (this.sfActiveOD.length >= 4) {
            const oldest = this.sfActiveOD.shift();
            try { oldest.node.stop(now + 0.06); } catch {}
          }
          const node = inst.play(midi, now, { duration: sfDur, gain: sfGain, release: 0.14 });
          if (node) this.sfActiveOD.push({ node, t: nowMs });
        } else {
          inst.play(midi, now, { duration: sfDur, gain: sfGain });
        }
        return;
      }
      // Still loading or offline -> trigger load & fall back smoothly to matching synth tone
      this._ensureSoundfont(preset);
    }
    const effectiveTone = (preset && preset.sf)
      ? (preset.sf.includes('piano') ? 'piano' : preset.sf.includes('overdrive') ? 'overdrive' : preset.sf.includes('jazz') ? 'jazz' : preset.sf.includes('acoustic') ? 'acoustic' : 'clean')
      : tone;

    if (effectiveTone === 'piano') {
      // Spec-compliant envelope (no setTargetAtTime + exponentialRamp conflict!)
      // Plus register-aware harmonics (2f..7f) so A0-C2 ring loud and clear like a real piano.
      const bassFactor = Math.max(0, Math.min(1, (60 - midi) / 36)); // 0 at C4+, 1 near A0
      const dur = duration || (3.2 + bassFactor * 1.4);

      const partials = [
        { mult: 1.0,   amp: 0.70 - bassFactor * 0.15, decay: dur,        type: 'triangle' },
        { mult: 2.001, amp: 0.48 + bassFactor * 0.35, decay: dur * 0.88, type: 'sine' },
        { mult: 3.003, amp: 0.28 + bassFactor * 0.32, decay: dur * 0.76, type: 'sine' },
        { mult: 4.008, amp: 0.16 + bassFactor * 0.24, decay: dur * 0.62, type: 'sine' },
        { mult: 5.015, amp: bassFactor * 0.20,        decay: dur * 0.50, type: 'sine' },
        { mult: 6.024, amp: bassFactor * 0.15,        decay: dur * 0.42, type: 'sine' },
        { mult: 7.035, amp: bassFactor * 0.10,        decay: dur * 0.34, type: 'sine' },
      ];

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const startCutoff = Math.min(6800, Math.max(2200, 2200 + freq * 5.0 + bassFactor * 800));
      lp.frequency.setValueAtTime(startCutoff, now);
      lp.frequency.exponentialRampToValueAtTime(Math.max(1100, freq * (2.8 + bassFactor * 4.5)), now + 1.5);

      const presence = this.ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 650;
      presence.gain.value = 4.0;
      presence.Q.value = 0.8;

      const master = this.ctx.createGain();
      const compMult = 1 + bassFactor * (this.bassComp - 1) * 1.45;
      const peakGain = (0.95 + bassFactor * 0.45) * compMult;
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(peakGain, now + 0.008);
      master.gain.linearRampToValueAtTime(peakGain * 0.58, now + 0.18);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);

      for (const p of partials) {
        if (p.amp <= 0.001) continue;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult, now);
        g.gain.setValueAtTime(p.amp, now);
        g.gain.linearRampToValueAtTime(p.amp * 0.55, now + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
        osc.connect(g);
        g.connect(lp);
        osc.start(now);
        osc.stop(now + dur + 0.08);
      }

      lp.connect(presence);
      presence.connect(master);
      master.connect(this.masterGain);
      master.connect(this.reverbNode);

      this.reverbWet.gain.setTargetAtTime(0.28, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.06, now, 0.05);
      return;
    }

    if (effectiveTone === 'synth') {
      const bassFactor = Math.max(0, Math.min(1, (60 - midi) / 36));
      const dur = duration || (3.0 + bassFactor * 0.9);
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 3, now);

      const g1 = this.ctx.createGain();
      const g2 = this.ctx.createGain();
      const g3 = this.ctx.createGain();
      g1.gain.value = 0.78;
      g2.gain.value = 0.28 + bassFactor * 0.48;
      g3.gain.value = 0.08 + bassFactor * 0.34;

      const compMult = 1 + bassFactor * (this.bassComp - 1) * 1.45;
      const peakGain = (0.95 + bassFactor * 0.45) * compMult;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + 0.015);
      env.gain.linearRampToValueAtTime(peakGain * 0.62, now + 0.20);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc1.connect(g1); osc2.connect(g2); osc3.connect(g3);
      g1.connect(env); g2.connect(env); g3.connect(env);
      env.connect(this.masterGain);
      env.connect(this.reverbNode);

      this.reverbWet.gain.setTargetAtTime(0.24, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.08, now, 0.05);

      osc1.start(now); osc2.start(now); osc3.start(now);
      osc1.stop(now + dur + 0.08); osc2.stop(now + dur + 0.08); osc3.stop(now + dur + 0.08);
      return;
    }

    const dur = duration || (effectiveTone === 'ukulele' ? 2.1 : effectiveTone === 'acoustic' ? 3.4 : effectiveTone === 'jazz' ? 3.2 : effectiveTone === 'overdrive' ? 3.0 : 3.2);
    const src = this.ctx.createBufferSource();
    src.buffer = this._getPluckBuffer(midi, effectiveTone, dur);

    const outGain = this.ctx.createGain();
    outGain.gain.setValueAtTime(1.0, now);

    if (effectiveTone === 'overdrive') {
      const preGain = this.ctx.createGain();
      preGain.gain.value = 2.6;
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.driveCurve;
      shaper.oversample = '2x';
      const cab = this.ctx.createBiquadFilter();
      cab.type = 'lowpass';
      cab.frequency.value = 2650;
      cab.Q.value = 1.15;
      outGain.gain.value = 0.40;

      src.connect(preGain);
      preGain.connect(shaper);
      shaper.connect(cab);
      cab.connect(outGain);

      this.reverbWet.gain.setTargetAtTime(0.24, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.08, now, 0.05);
    } else if (effectiveTone === 'jazz') {
      const neckLp = this.ctx.createBiquadFilter();
      neckLp.type = 'lowpass';
      neckLp.frequency.value = 1850;
      neckLp.Q.value = 0.8;
      const warm = this.ctx.createBiquadFilter();
      warm.type = 'peaking';
      warm.frequency.value = 280;
      warm.gain.value = 4.2;
      outGain.gain.value = 0.95;

      src.connect(neckLp);
      neckLp.connect(warm);
      warm.connect(outGain);

      this.reverbWet.gain.setTargetAtTime(0.22, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.14, now, 0.05);
    } else if (effectiveTone === 'acoustic') {
      const body = this.ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = 190;
      body.gain.value = 4.8;
      body.Q.value = 1.2;
      const air = this.ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 3200;
      air.gain.value = 3.0;
      outGain.gain.value = 0.86;

      src.connect(body);
      body.connect(air);
      air.connect(outGain);

      this.reverbWet.gain.setTargetAtTime(0.26, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.16, now, 0.05);
    } else if (effectiveTone === 'ukulele') {
      // Warm nylon string resonance with bright compact island body
      const body = this.ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = 460;
      body.gain.value = 5.5;
      body.Q.value = 1.6;
      const nylon = this.ctx.createBiquadFilter();
      nylon.type = 'lowpass';
      nylon.frequency.value = 2600;
      nylon.Q.value = 0.8;
      outGain.gain.value = 1.05;

      src.connect(body);
      body.connect(nylon);
      nylon.connect(outGain);

      this.reverbWet.gain.setTargetAtTime(0.22, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.10, now, 0.05);
    } else {
      // Clean electric with shimmering pickup warmth + subtle chorus & spring-like reverb
      const pickup = this.ctx.createBiquadFilter();
      pickup.type = 'lowpass';
      pickup.frequency.value = 3600;
      pickup.Q.value = 0.9;
      const warm = this.ctx.createBiquadFilter();
      warm.type = 'peaking';
      warm.frequency.value = 320;
      warm.gain.value = 3.2;
      outGain.gain.value = 0.92;

      src.connect(pickup);
      pickup.connect(warm);
      warm.connect(outGain);

      this.reverbWet.gain.setTargetAtTime(0.28, now, 0.05);
      this.chorusWet.gain.setTargetAtTime(0.24, now, 0.05);
    }

    // Dry + FX send
    outGain.connect(this.masterGain);
    outGain.connect(this.reverbNode);
    outGain.connect(this.chorusDelay);
    src.start(now);
  }

  playFeedback(type = 'correct') {
    if (this.muted) return;
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.masterGain);

    if (type === 'correct') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(145, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }
}

export const guitarAudio = new GuitarAudioEngine();
