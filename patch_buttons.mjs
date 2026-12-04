import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Bold
code = code.replace(
  /<button\s+onClick=\{\(\) => execEditorCommand\('bold'\)\}\s+className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'bold\')} className={`$1 ${formatState.bold ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);

// Italic
code = code.replace(
  /<button\s+onClick=\{\(\) => execEditorCommand\('italic'\)\}\s+className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'italic\')} className={`$1 ${formatState.italic ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);

// Underline
code = code.replace(
  /<button\s+onClick=\{\(\) => execEditorCommand\('underline'\)\}\s+className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'underline\')} className={`$1 ${formatState.underline ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);

// Strikethrough
code = code.replace(
  /<button\s+onClick=\{\(\) => execEditorCommand\('strikeThrough'\)\}\s+className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'strikeThrough\')} className={`$1 ${formatState.strikeThrough ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
