import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /execEditorCommand\('fontName', e\.target\.value\);/g,
  '// removed to prevent auto-focus'
);

code = code.replace(
  /execEditorCommand\('fontSize', '4'\); \/\/ Standard intermediate scale/g,
  '// removed to prevent auto-focus'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
