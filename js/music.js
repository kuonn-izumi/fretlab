// Music theory & fretboard math engine

export const STANDARD_TUNING_MIDI = [64, 59, 55, 50, 45, 40]; // Strings 1..6: E4, B3, G3, D3, A2, E2

export const TUNINGS = {
  standard:  { label: '标准定弦 (EADGBE)', midi: [64, 59, 55, 50, 45, 40], letters: ['E', 'B', 'G', 'D', 'A', 'E'] },
  drop_d:    { label: 'Drop D (DADGBE)',   midi: [64, 59, 55, 50, 45, 38], letters: ['E', 'B', 'G', 'D', 'A', 'D'] },
  half_down: { label: '降半音 (Eb)',        midi: [63, 58, 54, 49, 44, 39], letters: ['Eb','Bb','Gb','Db','Ab','Eb'] },
  open_g:    { label: 'Open G (DGDGBD)',   midi: [62, 59, 55, 50, 43, 38], letters: ['D', 'B', 'G', 'D', 'G', 'D'] },
  dadgad:    { label: 'DADGAD',            midi: [62, 57, 55, 50, 45, 38], letters: ['D', 'A', 'G', 'D', 'A', 'D'] },
};

export const SCALES = [
  { id: 'none',     label: '无音阶叠加',   intervals: [] },
  { id: 'major',    label: '自然大调',     intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor',    label: '自然小调',     intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'pent_maj', label: '大调五声音阶', intervals: [0, 2, 4, 7, 9] },
  { id: 'pent_min', label: '小调五声音阶', intervals: [0, 3, 5, 7, 10] },
  { id: 'blues',    label: '布鲁斯音阶',   intervals: [0, 3, 5, 6, 7, 10] },
];

let activeTuningId = 'standard';
let activeCapo = 0;

export function setTuning(id) {
  if (TUNINGS[id]) activeTuningId = id;
}
export function getTuningId() { return activeTuningId; }
export function getActiveTuningMidi() { return TUNINGS[activeTuningId].midi; }
export function getActiveStringLetters() { return TUNINGS[activeTuningId].letters; }
export function setCapo(fret) { activeCapo = Math.max(0, Math.min(12, Number(fret) || 0)); }
export function getCapo() { return activeCapo; }

export const STRING_NAMES = ['1弦 (e)', '2弦 (B)', '3弦 (G)', '4弦 (D)', '5弦 (A)', '6弦 (E)'];
export const STRING_LETTERS = ['E', 'B', 'G', 'D', 'A', 'E'];

export const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTES_FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const NATURAL_PCS = new Set([0, 2, 4, 5, 7, 9, 11]); // C D E F G A B

export const KEYS = [
  { pc: 0,  label: 'C' },
  { pc: 1,  label: 'C# / Db' },
  { pc: 2,  label: 'D' },
  { pc: 3,  label: 'Eb' },
  { pc: 4,  label: 'E' },
  { pc: 5,  label: 'F' },
  { pc: 6,  label: 'F# / Gb' },
  { pc: 7,  label: 'G' },
  { pc: 8,  label: 'Ab' },
  { pc: 9,  label: 'A' },
  { pc: 10, label: 'Bb' },
  { pc: 11, label: 'B' },
];

// Scale degree mapping for movable-do Jianpu (major scale reference)
const JIANPU_SHARP = ['1', '#1', '2', '#2', '3', '4', '#4', '5', '#5', '6', '#6', '7'];
const JIANPU_FLAT  = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

export function getMidi(stringNum, fret) {
  // stringNum: 1 (high E) to 6 (low E), adjusted by active tuning & capo
  return TUNINGS[activeTuningId].midi[stringNum - 1] + activeCapo + fret;
}

export function getPitchClass(midi) {
  return ((midi % 12) + 12) % 12;
}

export function getOctave(midi) {
  return Math.floor(midi / 12) - 1;
}

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getNoteName(pc, accidental = 'sharp') {
  const arr = accidental === 'flat' ? NOTES_FLAT : NOTES_SHARP;
  return arr[((pc % 12) + 12) % 12];
}

export function getJianpu(pc, keyPc = 0, accidental = 'sharp') {
  const degree = ((pc - keyPc) % 12 + 12) % 12;
  return accidental === 'flat' ? JIANPU_FLAT[degree] : JIANPU_SHARP[degree];
}

export function formatPitchLabel(midi, { notation = 'note', accidental = 'sharp', keyPc = 0, showOctave = false } = {}) {
  const pc = getPitchClass(midi);
  if (notation === 'jianpu') {
    return getJianpu(pc, keyPc, accidental);
  }
  const base = getNoteName(pc, accidental);
  return showOctave ? `${base}${getOctave(midi)}` : base;
}

export function getAllPositionsForMidi(targetMidi, maxFret = 22) {
  const positions = [];
  const base = TUNINGS[activeTuningId].midi;
  for (let s = 1; s <= 6; s++) {
    const fret = targetMidi - (base[s - 1] + activeCapo);
    if (fret >= 0 && fret <= maxFret) {
      positions.push({ string: s, fret });
    }
  }
  return positions;
}

export function getAllPositionsForPc(targetPc, maxFret = 22, strings = [1, 2, 3, 4, 5, 6]) {
  const positions = [];
  for (const s of strings) {
    for (let f = 0; f <= maxFret; f++) {
      if (getPitchClass(getMidi(s, f)) === targetPc) {
        positions.push({ string: s, fret: f });
      }
    }
  }
  return positions;
}

export function isNaturalMidi(midi) {
  return NATURAL_PCS.has(getPitchClass(midi));
}

// Major CAGED root offsets relative to the root on string 6 (for E-shape) or string 5 (for C/A-shape)
export function getCagedShapesForKey(keyPc, maxFret = 22) {
  // Base fret of key on string 6 (E = 4) and string 5 (A = 9)
  const f6 = (keyPc - 4 + 12) % 12; // root fret on 6th string
  const f5 = (keyPc - 9 + 12) % 12; // root fret on 5th string

  // Normalized shape templates (relative frets to anchor)
  const templates = [
    {
      name: 'C',
      color: '#38bdf8',
      desc: 'C 指型（根音在 5 弦与 2 弦）',
      anchor: f5 === 0 ? 12 : f5,
      // offsets: [string, relFret, isRoot]
      notes: [
        [5, 0, true], [4, -1, false], [3, -3, false], [2, -2, true], [1, -3, false]
      ]
    },
    {
      name: 'A',
      color: '#a78bfa',
      desc: 'A 指型（根音在 5 弦与 3 弦）',
      anchor: f5,
      notes: [
        [5, 0, true], [4, 2, false], [3, 2, true], [2, 2, false], [1, 0, false]
      ]
    },
    {
      name: 'G',
      color: '#34d399',
      desc: 'G 指型（根音在 6 弦、3 弦与 1 弦）',
      anchor: f6 === 0 ? 12 : f6,
      notes: [
        [6, 0, true], [5, -1, false], [4, -3, false], [3, -3, true], [2, -3, false], [1, 0, true]
      ]
    },
    {
      name: 'E',
      color: '#fbbf24',
      desc: 'E 指型（根音在 6 弦、4 弦与 1 弦）',
      anchor: f6,
      notes: [
        [6, 0, true], [5, 2, false], [4, 2, true], [3, 1, false], [2, 0, false], [1, 0, true]
      ]
    },
    {
      name: 'D',
      color: '#fb7185',
      desc: 'D 指型（根音在 4 弦与 2 弦）',
      anchor: (keyPc - 2 + 12) % 12,
      notes: [
        [4, 0, true], [3, 2, false], [2, 3, true], [1, 2, false]
      ]
    }
  ];

  // Expand each shape across octave positions up to maxFret
  const expanded = [];
  for (const tpl of templates) {
    for (const shift of [0, 12]) {
      const a = tpl.anchor + shift;
      const pts = tpl.notes
        .map(([s, rel, isRoot]) => ({ string: s, fret: a + rel, isRoot }))
        .filter(p => p.fret >= 0 && p.fret <= maxFret);
      if (pts.length === tpl.notes.length) {
        const minF = Math.min(...pts.map(p => p.fret));
        const maxF = Math.max(...pts.map(p => p.fret));
        expanded.push({
          name: tpl.name,
          color: tpl.color,
          desc: tpl.desc,
          minFret: minF,
          maxFret: maxF,
          points: pts
        });
      }
    }
  }
  return expanded.sort((a, b) => a.minFret - b.minFret);
}
