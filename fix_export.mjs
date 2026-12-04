import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldExport = `      for (let i = 0; i < activeDoc.pages.length; i++) {
        const pageEl = pageWrapperRefs.current[i];
        if (!pageEl) continue;
        
        // Remove selection for clean export
        window.getSelection()?.removeAllRanges();

        if (i > 0) {
          pdf.addPage([widthMm, heightMm], activeDoc.orientation);
        }

        // Render Page DOM to Canvas at 2.5x resolution for print quality
        const canvas = await html2canvas(pageEl, {`;

const newExport = `      for (let i = 0; i < activeDoc.pages.length; i++) {
        const pageEl = pageWrapperRefs.current[i];
        if (!pageEl) continue;
        
        // Remove selection for clean export
        window.getSelection()?.removeAllRanges();

        // Temporarily disable scaling so html2canvas renders the true original dimensions
        const originalTransform = pageEl.style.transform;
        pageEl.style.transform = 'none';

        if (i > 0) {
          pdf.addPage([widthMm, heightMm], activeDoc.orientation);
        }

        // Render Page DOM to Canvas at 2.5x resolution for print quality
        const canvas = await html2canvas(pageEl, {`;

code = code.replace(oldExport, newExport);

const oldExportEnd = `        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
      }`;

const newExportEnd = `        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
        
        // Restore scaling
        pageEl.style.transform = originalTransform;
      }`;

code = code.replace(oldExportEnd, newExportEnd);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
