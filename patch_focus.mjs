import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /onMouseDown=\{preventFocusLoss\}/g,
  'onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss}'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
