import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldExport = `      for (let i = 0; i < activeDoc.pages.length; i++) {
        const pageEl = editorRefs.current[i];
        if (!pageEl) continue;`;

const newExport = `      for (let i = 0; i < activeDoc.pages.length; i++) {
        const pageEl = pageWrapperRefs.current[i];
        if (!pageEl) continue;
        
        // Remove selection for clean export
        window.getSelection()?.removeAllRanges();`;

code = code.replace(oldExport, newExport);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
