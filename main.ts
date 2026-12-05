// News-image entry for Saturday 5 December 2026.
//
// The program draws a dense newspaper-style poster of the day's world
// news entirely by itself: a pure Node standard-library PNG encoder and
// a small bitmap font render every headline and brief from the story
// data below (each story is listed, with its sources, in sources.txt).
// No network, no files read, no clock, no randomness: two runs always
// write the same bytes.
//
// Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const M = 28; // page margin
const COLW = (W - 2 * M - 24) / 2; // two text columns, 24 px gutter
const COL1 = M;
const COL2 = M + COLW + 24;

const PAPER = [246, 242, 230];
const INK = [22, 22, 24];
const RED = [164, 22, 26];
const WHITE = [250, 248, 240];
const GRAY = [96, 94, 88];
const FAINT = [203, 198, 182];

const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function rect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let j = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[j] = c[0];
      px[j + 1] = c[1];
      px[j + 2] = c[2];
      j += 3;
    }
  }
}

function hline(x1, x2, y, t, c) {
  rect(x1, y, x2 - x1, t, c);
}

// ------------------------------------------------------------------ font
// 5x7 bitmap font. Each glyph is 7 row masks; bit 0 is the LEFT pixel.
const FONT = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '"': [10, 10, 10, 0, 0, 0, 0],
  '$': [4, 30, 5, 14, 20, 15, 4],
  '%': [19, 11, 8, 4, 2, 25, 25],
  '&': [6, 9, 9, 2, 21, 9, 22],
  "'": [4, 4, 2, 0, 0, 0, 0],
  '(': [8, 4, 4, 4, 4, 4, 8],
  ')': [2, 4, 4, 4, 4, 4, 2],
  '*': [0, 21, 14, 21, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  ',': [0, 0, 0, 0, 6, 4, 2],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 6, 6],
  '/': [16, 16, 8, 4, 2, 1, 1],
  '0': [14, 17, 25, 21, 19, 17, 14],
  '1': [4, 6, 4, 4, 4, 4, 14],
  '2': [14, 17, 16, 8, 4, 2, 31],
  '3': [15, 16, 16, 14, 16, 16, 15],
  '4': [8, 12, 10, 9, 31, 8, 8],
  '5': [31, 1, 15, 16, 16, 17, 14],
  '6': [14, 1, 1, 15, 17, 17, 14],
  '7': [31, 16, 8, 8, 4, 4, 4],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 30, 16, 16, 14],
  ':': [0, 6, 6, 0, 6, 6, 0],
  ';': [0, 6, 6, 0, 6, 4, 2],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '?': [14, 17, 16, 8, 4, 0, 4],
  'A': [14, 17, 17, 31, 17, 17, 17],
  'B': [15, 17, 17, 15, 17, 17, 15],
  'C': [30, 1, 1, 1, 1, 1, 30],
  'D': [15, 17, 17, 17, 17, 17, 15],
  'E': [31, 1, 1, 15, 1, 1, 31],
  'F': [31, 1, 1, 15, 1, 1, 1],
  'G': [30, 1, 1, 25, 17, 17, 14],
  'H': [17, 17, 17, 31, 17, 17, 17],
  'I': [14, 4, 4, 4, 4, 4, 14],
  'J': [28, 16, 16, 16, 16, 17, 14],
  'K': [17, 9, 5, 3, 5, 9, 17],
  'L': [1, 1, 1, 1, 1, 1, 31],
  'M': [17, 27, 21, 21, 17, 17, 17],
  'N': [17, 19, 21, 25, 17, 17, 17],
  'O': [14, 17, 17, 17, 17, 17, 14],
  'P': [15, 17, 17, 15, 1, 1, 1],
  'Q': [14, 17, 17, 17, 21, 9, 22],
  'R': [15, 17, 17, 15, 5, 9, 17],
  'S': [30, 1, 1, 14, 16, 16, 15],
  'T': [31, 4, 4, 4, 4, 4, 4],
  'U': [17, 17, 17, 17, 17, 17, 14],
  'V': [17, 17, 17, 17, 17, 10, 4],
  'W': [17, 17, 17, 21, 21, 21, 10],
  'X': [17, 10, 10, 4, 10, 10, 17],
  'Y': [17, 17, 10, 4, 4, 4, 4],
  'Z': [31, 16, 8, 4, 2, 1, 31],
};

function norm(s) {
  return s
    .toUpperCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-');
}

function textWidthPx(text, scale) {
  const t = norm(text);
  return t.length === 0 ? 0 : t.length * 6 * scale - scale;
}

function drawText(text, x, y, scale, color, bold) {
  const t = norm(text);
  const extra = bold ? Math.max(1, Math.floor(scale / 4)) : 0;
  for (let i = 0; i < t.length; i++) {
    const g = FONT[t[i]] || FONT[' '];
    const gx = x + i * 6 * scale;
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let c = 0; c < 5; c++) {
        if ((row >> c) & 1) rect(gx + c * scale, y + r * scale, scale + extra, scale, color);
      }
    }
  }
  return textWidthPx(t, scale);
}

function drawCentered(text, y, scale, color, bold) {
  const w = textWidthPx(text, scale);
  drawText(text, Math.round((W - w) / 2), y, scale, color, bold);
}

function wrapText(text, widthPx, scale) {
  const words = norm(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const trial = line === '' ? w : line + ' ' + w;
    if (textWidthPx(trial, scale) <= widthPx || line === '') {
      line = trial;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

// Wrapped paragraph built from coloured segments (briefs: a red head
// followed by black body text, flowing across both styles).
function drawSegments(segments, x, y, widthPx, scale, lineHeight) {
  const tokens = [];
  for (const seg of segments) {
    for (const w of norm(seg.text).split(' ')) {
      if (w !== '') tokens.push({ w, color: seg.color, bold: seg.bold === true });
    }
  }
  const spaceW = 6 * scale;
  const lines = [];
  let cur = [];
  let curW = 0;
  for (const t of tokens) {
    const ww = textWidthPx(t.w, scale);
    const add = cur.length === 0 ? ww : curW + spaceW + ww;
    if (add <= widthPx || cur.length === 0) {
      cur.push(t);
      curW = add;
    } else {
      lines.push(cur);
      cur = [t];
      curW = ww;
    }
  }
  if (cur.length > 0) lines.push(cur);
  lines.forEach((ln, i) => {
    let cx = x;
    for (const t of ln) {
      drawText(t.w, cx, y + i * lineHeight, scale, t.color, t.bold);
      cx += textWidthPx(t.w, scale) + spaceW;
    }
  });
  return lines.length * lineHeight;
}

// ------------------------------------------------------------ the stories
// Every text below is a story reported on 5 December 2026 (or late
// 4 December); sources.txt lists the reports behind each one.
const MAIN_HEAD_1 = '26 DIE IN FUJIAN';
const MAIN_HEAD_2 = 'TUNNEL FIRE';
const MAIN_SUB = '22 DIED AT THE SCENE, FOUR IN HOSPITAL, 10 MORE HURT';
const MAIN_BODY =
  "A truck fire late Friday filled Fujian's Jikeng Tunnel with smoke, trapping the vehicles behind it.";

const LEFT_STORIES = [
  {
    h: 'F-16 DOWN NEAR HORMUZ',
    s: 'Pilot rescued by a drone boat off Oman; Trump says cause unclear.',
  },
  {
    h: 'BLAST KILLS 5 AT NUCLEAR CENTER',
    s: 'Gunpowder charge detonates at the Sarov arms lab. No radiation leak.',
  },
  {
    h: '30 HOSTAGES SEIZED AT MINE',
    s: "Separatists storm Barrick's Reko Diq copper-gold site in Balochistan.",
  },
];

const RIGHT_STORIES = [
  {
    h: 'PAPUA UNREST TOLL HITS 62',
    s: 'Riots after the independence anniversary displace thousands more.',
  },
  {
    h: 'BITCOIN CRASHES ON QUANTUM SCARE',
    s: 'Encryption warnings spark a 16% one-day plunge, down below $43,000.',
  },
  {
    h: 'CHINA TESTED A WEAPON IN ORBIT',
    s: 'A satellite fired at a ground-launched missile in a first-known test.',
  },
];

const LEFT_BRIEFS = [
  ['US JOBS SHOCK:', 'Payrolls fall 6,000 in November, defying forecasts.'],
  ['BOLTON SENTENCED:', 'Ex-aide gets six months over classified files.'],
  ['NVIDIA FILING DELAYED:', 'Board probes CEO Huang on chip exports.'],
  ['TUNISIA BOAT:', '23 migrants, four of them children, die off the coast.'],
];

const RIGHT_BRIEFS = [
  ['HASAN EXECUTION:', 'Courts refuse to stop Saturday firing squad.'],
  ['UKRAINE:', 'EU says Russian strikes may amount to war crimes.'],
  ['SEMERU ERUPTS:', 'Seven eruptions in a day; ash climbs 1,000 metres.'],
  ['CHESS:', 'Gukesh draws game nine; Sindarov still leads 5.5-3.5.'],
];

// ---------------------------------------------------------------- layout
rect(0, 0, W, 10, RED); // top band
drawCentered('THE WORLD IN ONE DAY', 22, 3, INK, true);
hline(M, W - M, 54, 2, INK);
drawCentered('SATURDAY, 5 DECEMBER 2026', 64, 6, INK, true);
drawCentered("THE DAY'S WORLD NEWS IN A SINGLE IMAGE", 114, 2, INK, false);
drawCentered('S&P 500 -1.47% - NASDAQ -2.37% - NIKKEI -2.70% - GOLD $3,783 - BRENT $91.63', 134, 2, GRAY, false);
hline(M, W - M, 160, 2, INK);

// Main story: tag, giant headline, red toll line, summary.
const tagText = 'TOP STORY - CHINA';
rect(M, 174, textWidthPx(tagText, 2) + 20, 24, RED);
drawText(tagText, M + 10, 179, 2, WHITE, true);
drawText(MAIN_HEAD_1, M, 208, 9, INK, true);
drawText(MAIN_HEAD_2, M, 280, 9, INK, true);
drawText(MAIN_SUB, M, 356, 3, RED, true);
wrapText(MAIN_BODY, W - 2 * M, 3).forEach((ln, i) => {
  drawText(ln, M, 388 + i * 26, 3, INK, false);
});
hline(M, W - M, 450, 3, INK);

// Secondary stories in two columns, red bar beside each headline.
function drawStory(x, y, headline, summary) {
  rect(x, y + 2, 5, 60, RED);
  const hl = wrapText(headline, COLW - 14, 4);
  hl.forEach((ln, i) => drawText(ln, x + 14, y + i * 32, 4, INK, true));
  const sy = y + hl.length * 32 + 8;
  const sl = wrapText(summary, COLW - 14, 2);
  sl.forEach((ln, i) => drawText(ln, x + 14, sy + i * 17, 2, INK, false));
  return sy + sl.length * 17 + 14;
}

let ly = 466;
for (const s of LEFT_STORIES) ly = drawStory(COL1, ly, s.h, s.s);
let ry = 466;
for (const s of RIGHT_STORIES) ry = drawStory(COL2, ry, s.h, s.s);

// Faint rules down the gutter between the two columns.
rect(M + COLW + 11, 466, 2, 340, FAINT);
rect(M + COLW + 11, 866, 2, 140, FAINT);

// Briefs: red head + black body, two tight lines each.
hline(M, W - M, 822, 2, INK);
drawText('IN BRIEF', M, 834, 3, RED, true);

function drawBrief(x, y, head, body) {
  return drawSegments(
    [
      { text: head, color: RED, bold: true },
      { text: body, color: INK, bold: false },
    ],
    x,
    y,
    COLW,
    2,
    16,
  );
}

let by1 = 866;
for (const b of LEFT_BRIEFS) by1 += drawBrief(COL1, by1, b[0], b[1]) + 6;
let by2 = 866;
for (const b of RIGHT_BRIEFS) by2 += drawBrief(COL2, by2, b[0], b[1]) + 6;

// ------------------------------------------------------------ PNG encode
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    const off = y * (1 + W * 3);
    raw[off] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), off + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- output
const png = encodePng();
if (png.length > 1048576) throw new Error(`entry.png is ${png.length} bytes, over the 1 MiB cap`);
if (png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) {
  throw new Error('encoded output does not start with the PNG signature');
}
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
// Clear stale artifacts a previous run may have left in the output dir,
// so only this run's fresh entry.png remains. The output dir itself is
// never removed.
rmSync(join(outDir, 'dossier.json'), { force: true });
rmSync(join(outDir, 'game'), { recursive: true, force: true });
rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
writeFileSync(join(outDir, 'entry.png'), png);
const written = statSync(join(outDir, 'entry.png')).size;
if (written !== png.length) throw new Error(`wrote ${written} bytes, expected ${png.length}`);
console.log(`wrote entry.png (${png.length} bytes, ${W}x${H}) to ${outDir}`);
