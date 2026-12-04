const fs = require('fs');
const TextToSVG = require('text-to-svg');
const convertArabic = require('arabic-persian-reshaper').ArabicShaper.convertArabic;

const textToSVG = TextToSVG.loadSync('amiri.ttf');

function getPath(text, x, y, size) {
  const shaped = convertArabic(text);
  const rtlText = shaped.split('').reverse().join('');
  const options = { x: x, y: y, fontSize: size, anchor: 'center baseline', attributes: { fill: 'currentColor' } };
  return textToSVG.getPath(rtlText, options);
}

const w1 = getPath('اللّٰه', 60, 50, 45); 
const w2 = getPath('صلّى', 90, 85, 30);
const w3 = getPath('عليه', 30, 85, 30);
const w4 = getPath('وآله', 90, 115, 30);
const w5 = getPath('وسلّم', 30, 115, 30);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 135" width="1.2em" height="1.35em" style="vertical-align: middle; margin: 0 0.1em; user-select: none;">
  <g fill="currentColor">
    ${w1}
    ${w2}
    ${w3}
    ${w4}
    ${w5}
  </g>
</svg>`;

fs.writeFileSync('test-out.svg', svg);
console.log('SVG generated.');
