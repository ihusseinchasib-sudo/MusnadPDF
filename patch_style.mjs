import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// The active classes are: ${formatState.bold ? 'bg-stone-200 dark:bg-stone-700' : ''}
// Let's replace 'bg-stone-200 dark:bg-stone-700' with 'bg-stone-300 dark:bg-stone-600 shadow-inner'
code = code.replace(/bg-stone-200 dark:bg-stone-700/g, 'bg-stone-300/80 dark:bg-stone-600 shadow-inner');

// Also, the user wants a circle. The formatting buttons are using 'p-2 rounded-lg' or 'p-1.5 rounded'
code = code.replace(/p-2 rounded-lg/g, 'p-2 rounded-full');
code = code.replace(/p-1.5 rounded /g, 'p-1.5 rounded-full ');

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
