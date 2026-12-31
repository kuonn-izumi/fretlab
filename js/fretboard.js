// Reusable interactive SVG fretboard renderer
import { getMidi, formatPitchLabel, getActiveStringLetters, isNaturalMidi } from './music.js';

const INLAY_FRETS = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
const DOUBLE_INLAY_FRETS = new Set([12, 24]);

export function renderFretboard(container, options = {}) {
  const {
    maxFret = 22,
    notation = 'note',
    accidental = 'sharp',
    keyPc = 0,
    showOctave = false,
    showAllLabels = false,
    showNaturalOnly = false,
    highlights = new Map(),   // key: "s-f" -> { label, color, ring, pulse, textColor, badge }
    lines = [],               // [{ from: {string,fret}, to: {string,fret}, color, dashed }]
    dimOutside = null,        // { minFret, maxFret, strings: number[] }
    heatmap = null,           // Map "s-f" -> { right, wrong }
    onCellClick = null,
    compact = false,
  } = options;

  const nutX = 58;
  const openWidth = 42;
  const padRight = 24;
  const padTop = 30;
  const padBottom = 34;
  const stringGap = compact ? 28 : 34;
  const boardHeight = stringGap * 5;
  const totalHeight = padTop + boardHeight + padBottom;

  // Fret widths gently taper for electric guitar realism while staying clickable
  const fretXs = [nutX]; // fretXs[0] = nut right edge (after open col)
  let x = nutX;
  for (let f = 1; f <= maxFret; f++) {
    const w = Math.max(36, 62 - f * 1.15);
    x += w;
    fretXs.push(x);
  }
  const totalWidth = x + padRight;

  const getCellCenterX = (fret) => {
    if (fret === 0) return nutX - openWidth / 2;
    return (fretXs[fret - 1] + fretXs[fret]) / 2;
  };
  const getStringY = (s) => padTop + (s - 1) * stringGap;

  const svgNS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}) => {
    const node = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    return node;
  };

  const svg = el('svg', {
    viewBox: `0 0 ${totalWidth} ${totalHeight}`,
    class: 'fretboard-svg',
    role: 'img',
    'aria-label': '电吉他交互指板',
  });

  // Defs for subtle tech glow
  const defs = el('defs');
  const filter = el('filter', { id: 'glow-cyan', x: '-40%', y: '-40%', width: '180%', height: '180%' });
  const feBlur = el('feGaussianBlur', { stdDeviation: '3', result: 'blur' });
  const feMerge = el('feMerge');
  feMerge.appendChild(el('feMergeNode', { in: 'blur' }));
  feMerge.appendChild(el('feMergeNode', { in: 'SourceGraphic' }));
  filter.appendChild(feBlur);
  filter.appendChild(feMerge);
  defs.appendChild(filter);
  svg.appendChild(defs);

  // Fretboard dark carbon wood background
  svg.appendChild(el('rect', {
    x: nutX,
    y: padTop - 10,
    width: fretXs[maxFret] - nutX,
    height: boardHeight + 20,
    rx: 6,
    fill: '#0f172a',
    stroke: '#1e293b',
    'stroke-width': 1.5,
  }));

  // Inlay markers
  const midY = padTop + boardHeight / 2;
  for (let f = 1; f <= maxFret; f++) {
    const cx = getCellCenterX(f);
    if (INLAY_FRETS.has(f)) {
      svg.appendChild(el('circle', {
        cx, cy: midY, r: 6.5, fill: '#1e293b', stroke: '#334155', 'stroke-width': 1,
      }));
    } else if (DOUBLE_INLAY_FRETS.has(f)) {
      svg.appendChild(el('circle', {
        cx, cy: midY - stringGap * 1.15, r: 6.5, fill: '#1e293b', stroke: '#475569', 'stroke-width': 1,
      }));
      svg.appendChild(el('circle', {
        cx, cy: midY + stringGap * 1.15, r: 6.5, fill: '#1e293b', stroke: '#475569', 'stroke-width': 1,
      }));
    }
  }

  // Nut (0 fret barrier)
  svg.appendChild(el('rect', {
    x: nutX - 4,
    y: padTop - 10,
    width: 6,
    height: boardHeight + 20,
    rx: 2,
    fill: '#94a3b8',
  }));

  // Fret wires & fret numbers
  for (let f = 0; f <= maxFret; f++) {
    if (f >= 1) {
      svg.appendChild(el('line', {
        x1: fretXs[f], y1: padTop - 10,
        x2: fretXs[f], y2: padTop + boardHeight + 10,
        stroke: '#334155',
        'stroke-width': 2,
      }));
    }
    const isMarker = f === 0 || INLAY_FRETS.has(f) || DOUBLE_INLAY_FRETS.has(f);
    const tx = getCellCenterX(f);
    const txt = el('text', {
      x: tx,
      y: padTop + boardHeight + 26,
      'text-anchor': 'middle',
      class: `fret-num ${isMarker ? 'fret-num-marker' : ''}`,
    });
    txt.textContent = f === 0 ? '0' : String(f);
    svg.appendChild(txt);
  }

  // Optional dim overlays outside allowed range
  if (dimOutside) {
    const { minFret = 0, maxFret: rMax = maxFret, strings = [1, 2, 3, 4, 5, 6] } = dimOutside;
    const allowedSet = new Set(strings);
    for (let s = 1; s <= 6; s++) {
      for (let f = 0; f <= maxFret; f++) {
        if (f < minFret || f > rMax || !allowedSet.has(s)) {
          const x1 = f === 0 ? nutX - openWidth : fretXs[f - 1];
          const w = f === 0 ? openWidth - 4 : fretXs[f] - fretXs[f - 1];
          svg.appendChild(el('rect', {
            x: x1,
            y: getStringY(s) - stringGap / 2,
            width: w,
            height: stringGap,
            fill: 'rgba(2, 6, 23, 0.58)',
          }));
        }
      }
    }
  }

  // Heatmap overlay
  if (heatmap) {
    for (const [key, stat] of heatmap.entries()) {
      const total = stat.right + stat.wrong;
      if (total === 0) continue;
      const [s, f] = key.split('-').map(Number);
      if (f > maxFret) continue;
      const acc = stat.right / total;
      const x1 = f === 0 ? nutX - openWidth + 2 : fretXs[f - 1] + 2;
      const w = f === 0 ? openWidth - 8 : fretXs[f] - fretXs[f - 1] - 4;
      const color = acc >= 0.8 ? 'rgba(52, 211, 153, 0.45)' : acc >= 0.5 ? 'rgba(251, 191, 36, 0.45)' : 'rgba(251, 113, 133, 0.55)';
      svg.appendChild(el('rect', {
        x: x1,
        y: getStringY(s) - stringGap / 2 + 3,
        width: w,
        height: stringGap - 6,
        rx: 4,
        fill: color,
      }));
    }
  }

  // Strings (1=thin high E, 6=thick low E)
  for (let s = 1; s <= 6; s++) {
    const y = getStringY(s);
    const strokeWidth = 1.0 + (s - 1) * 0.42;
    svg.appendChild(el('line', {
      x1: nutX - openWidth,
      y1: y,
      x2: fretXs[maxFret],
      y2: y,
      stroke: s >= 4 ? '#cbd5e1' : '#e2e8f0',
      'stroke-opacity': 0.55,
      'stroke-width': strokeWidth,
    }));

    // Left string label
    const lbl = el('text', {
      x: 14,
      y: y + 4,
      'text-anchor': 'middle',
      class: 'string-label',
    });
    lbl.textContent = `${s}${getActiveStringLetters()[s - 1]}`;
    svg.appendChild(lbl);
  }

  // Connector lines (for Octave shapes, etc.)
  for (const line of lines) {
    const x1 = getCellCenterX(line.from.fret);
    const y1 = getStringY(line.from.string);
    const x2 = getCellCenterX(line.to.fret);
    const y2 = getStringY(line.to.string);
    const l = el('line', {
      x1, y1, x2, y2,
      stroke: line.color || '#38bdf8',
      'stroke-width': 2.5,
      'stroke-opacity': 0.9,
      'stroke-dasharray': line.dashed ? '6 4' : 'none',
    });
    svg.appendChild(l);
  }

  // Interactive cells & note markers
  for (let s = 1; s <= 6; s++) {
    const cy = getStringY(s);
    for (let f = 0; f <= maxFret; f++) {
      const cx = getCellCenterX(f);
      const key = `${s}-${f}`;
      const midi = getMidi(s, f);
      const hl = highlights.get(key);
      const isNat = isNaturalMidi(midi);

      const g = el('g', {
        class: `fb-cell ${onCellClick ? 'fb-clickable' : ''}`,
        'data-string': s,
        'data-fret': f,
      });

      // Invisible hit target
      const hitW = f === 0 ? openWidth - 2 : fretXs[f] - fretXs[f - 1];
      g.appendChild(el('rect', {
        x: cx - hitW / 2,
        y: cy - stringGap / 2,
        width: hitW,
        height: stringGap,
        fill: 'transparent',
      }));

      if (hl) {
        const radius = hl.radius || 12.5;
        if (hl.pulse) {
          g.appendChild(el('circle', {
            cx, cy, r: radius + 4,
            fill: 'none',
            stroke: hl.color || '#38bdf8',
            'stroke-width': 2,
            class: 'pulse-ring',
          }));
        }
        g.appendChild(el('circle', {
          cx, cy, r: radius,
          fill: hl.color || '#38bdf8',
          stroke: hl.ring || '#ffffff',
          'stroke-width': hl.ring ? 2 : 1.2,
          filter: hl.glow !== false ? 'url(#glow-cyan)' : 'none',
        }));
        const label = hl.label !== undefined
          ? hl.label
          : formatPitchLabel(midi, { notation, accidental, keyPc, showOctave });
        if (label) {
          const t = el('text', {
            x: cx,
            y: cy + 4,
            'text-anchor': 'middle',
            class: 'fb-note-text',
            fill: hl.textColor || '#020617',
          });
          t.textContent = label;
          g.appendChild(t);
        }
      } else if (showAllLabels && (!showNaturalOnly || isNat)) {
        g.appendChild(el('circle', {
          cx, cy, r: 10.5,
          fill: isNat ? 'rgba(30, 41, 59, 0.92)' : 'rgba(15, 23, 42, 0.85)',
          stroke: isNat ? '#475569' : '#334155',
          'stroke-width': 1,
        }));
        const t = el('text', {
          x: cx,
          y: cy + 3.5,
          'text-anchor': 'middle',
          class: `fb-note-sub ${isNat ? '' : 'fb-note-acc'}`,
        });
        t.textContent = formatPitchLabel(midi, { notation, accidental, keyPc, showOctave });
        g.appendChild(t);
      }

      if (onCellClick) {
        g.addEventListener('click', () => onCellClick({ string: s, fret: f, midi }));
      }
      svg.appendChild(g);
    }
  }

  container.innerHTML = '';
  container.appendChild(svg);
}
