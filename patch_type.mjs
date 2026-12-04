import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /const preventFocusLoss = \(e: React.MouseEvent\) => \{/g,
  'const preventFocusLoss = (e: React.MouseEvent | React.TouchEvent) => {'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
