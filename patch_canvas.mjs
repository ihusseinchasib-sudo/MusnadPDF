import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetCanvas = `<canvas
                    ref={(el) => { canvasRefs.current[pIdx] = el; }}`;

const newCanvas = `<canvas
                    width={pageW * 3.7795}
                    height={pageH * 3.7795}
                    ref={(el) => { canvasRefs.current[pIdx] = el; }}`;

code = code.replace(targetCanvas, newCanvas);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
