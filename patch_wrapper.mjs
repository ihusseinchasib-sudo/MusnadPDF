import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldWrapper = `              return (
                <div
                  key={page.id}
                  onClick={() => setActivePageIndex(pIdx)}`;

const newWrapper = `              return (
                <div
                  ref={(el) => { pageWrapperRefs.current[pIdx] = el; }}
                  key={page.id}
                  onClick={() => setActivePageIndex(pIdx)}`;

code = code.replace(oldWrapper, newWrapper);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
