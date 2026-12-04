import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /document\.execCommand\(command, false, value as any\);/g,
  `const isEditorFocused = editorRefs.current.some(el => el === document.activeElement || el?.contains(document.activeElement));
    if (isEditorFocused) {
      document.execCommand(command, false, value as any);
    }`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
