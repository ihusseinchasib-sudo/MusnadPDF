import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  /'ﷺ', 'صلى الله عليه وآله وسلم', 'ﷻ', '﴿', '﴾', 'ﷲ', 'رضي الله عنه', 'رحمه الله', '﷽',/,
  `'ﷺ', 'صلى الله عليه وآله وسلم', '﴿', '﴾', 'رضي الله عنه', 'رحمه الله', '﷽',`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
