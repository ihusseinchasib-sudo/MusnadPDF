import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(/RefreshCw,\n\s*ExternalLink className/g, 'RefreshCw className');

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
