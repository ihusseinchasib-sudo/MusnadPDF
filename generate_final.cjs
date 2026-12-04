const fs = require('fs');
const TextToSVG = require('text-to-svg');
const convertArabic = require('arabic-persian-reshaper').ArabicShaper.convertArabic;

const textToSVG = TextToSVG.loadSync('aref.ttf');

function getPath(text, x, y, size) {
  const shaped = convertArabic(text);
  const rtlText = shaped.split('').reverse().join('');
  const options = { x: x, y: y, fontSize: size, anchor: 'center baseline', attributes: { fill: 'currentColor' } };
  return textToSVG.getPath(rtlText, options);
}

// 1. صلى الله عليه وآله وسلم
// viewBox: 0 0 100 110
const w1 = getPath('اللّٰه', 50, 42, 60); 
const w2 = getPath('صلّى', 75, 68, 42);
const w3 = getPath('عليه', 25, 68, 42);
const w4 = getPath('وآله', 78, 95, 42);
const w5 = getPath('وسلّم', 22, 95, 42);

const svgFull = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110" width="1.2em" height="1.32em" style="vertical-align: middle; margin: 0 0.1em; user-select: none;">
  <g fill="currentColor">
    ${w1}
    ${w2}
    ${w3}
    ${w4}
    ${w5}
  </g>
</svg>`;
fs.writeFileSync('full.svg', svgFull);

// 2. صلى الله عليه وآله (without wasallam, tighter bottom)
// viewBox 0 0 100 90
const v1 = getPath('اللّٰه', 50, 42, 60); 
const v2 = getPath('صلّى', 75, 68, 42);
const v3 = getPath('عليه', 25, 68, 42);
const v4 = getPath('وآله', 50, 95, 42); // centered

const svgShort = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110" width="1.2em" height="1.32em" style="vertical-align: middle; margin: 0 0.1em; user-select: none;">
  <g fill="currentColor">
    ${v1}
    ${v2}
    ${v3}
    ${v4}
  </g>
</svg>`;
fs.writeFileSync('short.svg', svgShort);

