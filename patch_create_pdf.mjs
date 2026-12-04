import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Fix the inline ref for editor
code = code.replace(/ref=\{\(el\) => \{\n\s*editorRefs\.current\[pIdx\] = el;\n\s*if \(el\) \{\n\s*const isEditing = el === document\.activeElement \|\| el\.contains\(document\.activeElement\);\n\s*if \(!isEditing && \(!el\.innerHTML \|\| el\.getAttribute\('data-doc-id'\) !== activeDoc\.id\)\) \{\n\s*el\.innerHTML = page\.htmlContent;\n\s*el\.setAttribute\('data-doc-id', activeDoc\.id\);\n\s*\}\n\s*\}\n\s*\}\}/g, 'ref={(el) => { editorRefs.current[pIdx] = el; }}');

// Fix dir="auto"
code = code.replace(/dir="auto"/g, 'dir={isRtl ? "rtl" : "ltr"}');

// Write back
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
