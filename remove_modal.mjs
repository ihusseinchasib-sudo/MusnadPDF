import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

// We can just leave the state in case it's harmless, but let's remove the modal JSX rendering.
// The modal starts around line 1139: `{showProtonDocsModal && (`
const regex = /\{showProtonDocsModal && \([\s\S]*?\{lang === 'ar' \? 'تأكيد والانتقال' : 'Confirm & Redirect'\}<\/span>\n\s*<ExternalLink className="w-4 h-4 shrink-0" \/>\n\s*<\/button>\n\s*<\/div>\n\s*<\/div>\n\s*<\/div>\n\s*\)}/g;

code = code.replace(regex, '');

fs.writeFileSync('src/App.tsx', code);
