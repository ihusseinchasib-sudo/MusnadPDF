import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetStr = `        // Render Page DOM to Canvas at 2.5x resolution for print quality
        const canvas = await html2canvas(pageEl, {
          scale: 2.5,
          useCORS: true,
          logging: false,
          backgroundColor: activeDoc.pages[i].backgroundColor || '#FFFFFF'
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
        
        // Restore scaling
        pageEl.style.transform = originalTransform;

        // Yield to browser to prevent lag
        await new Promise(resolve => setTimeout(resolve, 50));`;

const replaceStr = `        // Optimize scale for mobile devices to prevent memory crashes and lag
        const isMobile = window.innerWidth <= 768;
        const renderScale = isMobile ? 1.5 : 2;

        const canvas = await html2canvas(pageEl, {
          scale: renderScale,
          useCORS: true,
          logging: false,
          backgroundColor: activeDoc.pages[i].backgroundColor || '#FFFFFF'
        });

        const imgData = canvas.toDataURL('image/jpeg', isMobile ? 0.8 : 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
        
        // Restore scaling
        pageEl.style.transform = originalTransform;

        // Yield more time to the browser between pages to prevent UI freezing
        await new Promise(resolve => setTimeout(resolve, 150));`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log("Fixed export PDF loop");
} else {
  console.log("Not found in handleExportPDF");
}
