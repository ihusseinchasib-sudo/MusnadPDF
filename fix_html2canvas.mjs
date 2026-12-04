import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Replace import
code = code.replace("import * as htmlToImage from 'html-to-image';", "import html2canvas from 'html2canvas';");

// Replace htmlToImage.toJpeg with html2canvas in both places
const replaceH2C = (str) => {
  return str.replace(/const imgData = await htmlToImage\.toJpeg\(pageEl, \{[^}]+\}\);/g, `const canvas = await html2canvas(pageEl, {
          scale: window.innerWidth <= 768 ? 1.5 : 2,
          backgroundColor: activeDoc.pages[i].backgroundColor || '#FFFFFF',
          useCORS: true,
          logging: false
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.95);`);
}
code = replaceH2C(code);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
console.log('Fixed html2canvas');
