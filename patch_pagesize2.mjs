import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetStyle = `                  style={{
                    width: 'min(100%, 720px)',
                    aspectRatio: \`\${aspectRatio}\`,
                    fontFamily: activeDoc.fontFamily
                  }}`;

const newStyle = `                  style={{
                    width: \`\${pageW}mm\`,
                    height: \`\${pageH}mm\`,
                    minWidth: \`\${pageW}mm\`,
                    minHeight: \`\${pageH}mm\`,
                    fontFamily: activeDoc.fontFamily
                  }}`;

code = code.replace(targetStyle, newStyle);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
