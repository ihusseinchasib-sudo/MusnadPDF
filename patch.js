const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');
code = code.replace(/onClick=\{\(\) => \{\n\s*if \(tool\.id === 'create_pdf'\) \{\n\s*setCameFromFavorites\(true\);\n\s*setShowProtonDocsModal\(true\);\n\s*\} else \{\n\s*setCameFromFavorites\(true\);\n\s*setActiveTool\(tool\.id\);\n\s*\}\n\s*\}\}/, 'onClick={() => { setCameFromFavorites(true); setActiveTool(tool.id); }}');
fs.writeFileSync('src/App.tsx', code);
