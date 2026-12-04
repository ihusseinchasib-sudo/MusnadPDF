import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /onInput=\{\(e\) => handlePageContentChange\(idx, e\.currentTarget\.innerHTML\)\}/g,
  'onInput={(e) => handlePageContentChange(idx, e.currentTarget.innerHTML)}\n                  onFocus={handleEditorFocus}'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
