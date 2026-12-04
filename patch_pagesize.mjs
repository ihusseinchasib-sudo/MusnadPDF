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
                    maxWidth: '100%', // Allow shrinking but keep ratio using aspectRatio? No, if we use maxWidth: 100% and it shrinks, height won't shrink unless we keep aspectRatio.
                    aspectRatio: \`\${aspectRatio}\`,
                    fontFamily: activeDoc.fontFamily
                  }}`;

// Wait, if it has maxWidth: 100%, on small screens the width becomes say 350px. The height is set in mm, so it stays at e.g. 1000px. This ruins aspect ratio.
// But wait! We DO NOT WANT IT TO SHRINK! Because if it shrinks, the text wrapping changes on mobile compared to desktop, making PDF layout completely unpredictable.
// We should remove maxWidth: 100% and force it to be its absolute mm size, allowing overflow-x to handle it!
