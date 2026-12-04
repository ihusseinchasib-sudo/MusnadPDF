import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  'className="flex flex-col items-center gap-8 py-6 bg-stone-200 dark:bg-stone-950/80 rounded-3xl border border-stone-300 dark:border-stone-800 overflow-x-auto" id="document-canvas-container"',
  'className="flex flex-col gap-8 py-6 bg-stone-200 dark:bg-stone-950/80 rounded-3xl border border-stone-300 dark:border-stone-800 overflow-x-auto w-full items-start sm:items-center" id="document-canvas-container"'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
