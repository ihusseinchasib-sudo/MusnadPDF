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

// In Amiri, let's create a tightly packed calligraphy block.
// viewBox 0 0 100 110
const w1 = getPath('اللّٰه', 50, 42, 55); 
const w2 = getPath('صلّى', 75, 68, 38);
const w3 = getPath('عليه', 25, 68, 38);
const w4 = getPath('وآله', 78, 92, 38);
const w5 = getPath('وسلّم', 22, 92, 38);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 105" width="1.2em" height="1.26em" style="vertical-align: middle; margin: 0 0.1em; user-select: none;">
  <g fill="currentColor">
    ${w1}
    ${w2}
    ${w3}
    ${w4}
    ${w5}
  </g>
</svg>`;

fs.writeFileSync('salawat_tight.svg', svg);
