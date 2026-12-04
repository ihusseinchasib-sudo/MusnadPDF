import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldClasses = 'absolute left-0 rtl:right-0 rtl:left-auto mt-2 w-64 rounded-2xl border shadow-2xl p-2 z-50 animate-fade-in';
const newClasses = 'fixed sm:absolute bottom-24 sm:bottom-auto sm:top-full left-4 right-4 sm:left-auto sm:rtl:left-0 sm:rtl:right-auto sm:right-0 sm:mt-2 sm:w-64 rounded-2xl border shadow-2xl p-2 z-50 animate-fade-in';

code = code.replace(oldClasses, newClasses);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
