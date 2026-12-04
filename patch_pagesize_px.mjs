import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Replace page sizes
const oldStylePage = `                  style={{
                    width: \`\${pageW}mm\`,
                    height: \`\${pageH}mm\`,
                    minWidth: \`\${pageW}mm\`,
                    minHeight: \`\${pageH}mm\`,
                    fontFamily: activeDoc.fontFamily
                  }}`;

const newStylePage = `                  style={{
                    width: \`\${pageW * 3.5}px\`,
                    height: \`\${pageH * 3.5}px\`,
                    minWidth: \`\${pageW * 3.5}px\`,
                    minHeight: \`\${pageH * 3.5}px\`,
                    fontFamily: activeDoc.fontFamily
                  }}`;

code = code.replace(oldStylePage, newStylePage);

// Replace padding
const oldPadding = `padding: \`\${activeDoc.marginsMm}mm\`,`;
const newPadding = `padding: \`\${activeDoc.marginsMm * 3.5}px\`,`;
code = code.replace(oldPadding, newPadding);

// Replace canvas size
const oldCanvas = `<canvas
                    width={pageW * 3.7795}
                    height={pageH * 3.7795}`;
const newCanvas = `<canvas
                    width={pageW * 7}
                    height={pageH * 7}`;
code = code.replace(oldCanvas, newCanvas);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
