import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regex2 = /\{onSwitchToNumbering\s+&&\s+\(\s*<button\s*onClick=\{handleExportToNumbering\}\s*disabled=\{isExporting\}[^>]+>\s*<FileDigit[^>]+>\s*<span[^>]+>\{isExporting[^<]+<\/span>\s*<\/button>\s*\)\}/;

if (regex2.test(code)) {
  code = code.replace(regex2, '');
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log('Removed top numbering button');
} else {
  console.log('Top numbering button not found via regex');
}
