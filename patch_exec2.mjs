import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Replace the previous execEditorCommand
const oldExec = `  const execEditorCommand = (command: string, value: string | null = null) => {
    const isEditorFocused = editorRefs.current.some(el => el === document.activeElement || el?.contains(document.activeElement));
    if (isEditorFocused) {
      document.execCommand(command, false, value as any);
    }
    try {
      setFormatState({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        justifyLeft: document.queryCommandState('justifyLeft'),
        justifyCenter: document.queryCommandState('justifyCenter'),
        justifyRight: document.queryCommandState('justifyRight'),
        justifyFull: document.queryCommandState('justifyFull'),
      });
    } catch(e) {}
    const activeEl = editorRefs.current[activePageIndex];
    if (activeEl) {
      handlePageContentChange(activePageIndex, activeEl.innerHTML);
    }
  };`;

const newExec = `  const execEditorCommand = (command: string, value: string | null = null) => {
    const isEditorFocused = editorRefs.current.some(el => el === document.activeElement || el?.contains(document.activeElement));
    
    if (isEditorFocused) {
      document.execCommand(command, false, value as any);
      try {
        setFormatState({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
          strikeThrough: document.queryCommandState('strikeThrough'),
          justifyLeft: document.queryCommandState('justifyLeft'),
          justifyCenter: document.queryCommandState('justifyCenter'),
          justifyRight: document.queryCommandState('justifyRight'),
          justifyFull: document.queryCommandState('justifyFull'),
        });
      } catch(e) {}
      
      const activeEl = editorRefs.current[activePageIndex];
      if (activeEl) {
        handlePageContentChange(activePageIndex, activeEl.innerHTML);
      }
    } else {
      // Toggle state manually if not focused, to be applied on focus
      if (command === 'justifyLeft' || command === 'justifyCenter' || command === 'justifyRight' || command === 'justifyFull') {
        setFormatState(prev => ({
          ...prev,
          justifyLeft: command === 'justifyLeft',
          justifyCenter: command === 'justifyCenter',
          justifyRight: command === 'justifyRight',
          justifyFull: command === 'justifyFull',
        }));
      } else if (command === 'bold' || command === 'italic' || command === 'underline' || command === 'strikeThrough') {
        setFormatState(prev => ({
          ...prev,
          [command]: !prev[command as keyof typeof prev]
        }));
      }
    }
  };

  const handleEditorFocus = () => {
    // Apply pending formats if they differ from current browser state
    try {
      if (formatState.bold && !document.queryCommandState('bold')) document.execCommand('bold');
      if (formatState.italic && !document.queryCommandState('italic')) document.execCommand('italic');
      if (formatState.underline && !document.queryCommandState('underline')) document.execCommand('underline');
      if (formatState.strikeThrough && !document.queryCommandState('strikeThrough')) document.execCommand('strikeThrough');
      
      if (formatState.justifyCenter && !document.queryCommandState('justifyCenter')) document.execCommand('justifyCenter');
      else if (formatState.justifyRight && !document.queryCommandState('justifyRight')) document.execCommand('justifyRight');
      else if (formatState.justifyFull && !document.queryCommandState('justifyFull')) document.execCommand('justifyFull');
      else if (formatState.justifyLeft && !document.queryCommandState('justifyLeft')) document.execCommand('justifyLeft');
    } catch (e) {}
  };`;

if (code.includes('const isEditorFocused = editorRefs.current.some')) {
  code = code.replace(oldExec, newExec);
}
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
