import fs from 'fs';
let code = fs.readFileSync('src/components/DestructPanel.tsx', 'utf8');

// Remove label
const labelStart = `<label className="flex items-center gap-3 mt-2 cursor-pointer select-none">`;
const labelEnd = `        </label>`;

const startIdx = code.indexOf(labelStart);
if (startIdx !== -1) {
  const endIdx = code.indexOf(labelEnd, startIdx);
  if (endIdx !== -1) {
    code = code.substring(0, startIdx) + code.substring(endIdx + labelEnd.length);
  }
}

code = code.replace(/!\s*agreed\s*\n?\s*\?\s*'[^']+'\n?\s*:\s*/g, '');

code = code.replace(/disabled={!agreed}/g, '');
code = code.replace(/setAgreed\(e\.target\.checked\);/g, '');

fs.writeFileSync('src/components/DestructPanel.tsx', code);
console.log('Fixed destruct panel completely');
