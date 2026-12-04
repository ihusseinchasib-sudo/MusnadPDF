import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(/\}, \[activeDoc\?\.id, activePageIndex, viewMode\]\);/g, '}, [activeDoc?.id, activeDoc?.pages.length, activePageIndex, viewMode]);');

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
