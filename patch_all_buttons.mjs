import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const toolsToPatch = [
  'justifyRight', 'justifyCenter', 'justifyLeft', 'justifyFull',
  'insertUnorderedList', 'insertOrderedList', 'undo', 'redo'
];

toolsToPatch.forEach(tool => {
  const findStr = `<button onClick={() => execEditorCommand('${tool}')} className="`;
  const replaceStr = `<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand('${tool}')} className="`;
  code = code.split(findStr).join(replaceStr);
});

// Update active state for alignments
code = code.replace(
  /<button onMouseDown=\{preventFocusLoss\} onClick=\{\(\) => execEditorCommand\('justifyRight'\)\} className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'justifyRight\')} className={`$1 ${formatState.justifyRight ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);
code = code.replace(
  /<button onMouseDown=\{preventFocusLoss\} onClick=\{\(\) => execEditorCommand\('justifyCenter'\)\} className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'justifyCenter\')} className={`$1 ${formatState.justifyCenter ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);
code = code.replace(
  /<button onMouseDown=\{preventFocusLoss\} onClick=\{\(\) => execEditorCommand\('justifyLeft'\)\} className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'justifyLeft\')} className={`$1 ${formatState.justifyLeft ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);
code = code.replace(
  /<button onMouseDown=\{preventFocusLoss\} onClick=\{\(\) => execEditorCommand\('justifyFull'\)\} className="([^"]+)"/g,
  '<button onMouseDown={preventFocusLoss} onClick={() => execEditorCommand(\'justifyFull\')} className={`$1 ${formatState.justifyFull ? \'bg-stone-200 dark:bg-stone-700\' : \'\'}`}'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
