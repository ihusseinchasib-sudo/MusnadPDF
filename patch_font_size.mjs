import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const importRegex = /import React, \{ useState, useEffect, useRef \} from 'react';/;
code = code.replace(importRegex, `import React, { useState, useEffect, useRef } from 'react';`);

// Find activeFontSize
const stateRegex = /const \[activeFontSize, setActiveFontSize\] = useState<string>\('16px'\);/;
code = code.replace(stateRegex, `const [activeFontSize, setActiveFontSize] = useState<string>('16');\n  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState<boolean>(false);`);

// Add applyFontSize
const execRegex = /const execEditorCommand = \(command: string, value: string \| null = null\) => \{/;
code = code.replace(execRegex, `const applyFontSize = (sizePt: string) => {
    setActiveFontSize(sizePt);
    const isEditorFocused = editorRefs.current.some(el => el === document.activeElement || el?.contains(document.activeElement));
    if (isEditorFocused) {
      document.execCommand('fontSize', false, '7');
      const activeEl = editorRefs.current[activePageIndex];
      if (activeEl) {
        const fonts = activeEl.getElementsByTagName('font');
        for (let i = fonts.length - 1; i >= 0; i--) {
          const font = fonts[i];
          if (font.getAttribute('size') === '7') {
            font.removeAttribute('size');
            font.style.fontSize = \`\${sizePt}pt\`;
          }
        }
        handlePageContentChange(activePageIndex, activeEl.innerHTML);
      }
    }
  };

  const execEditorCommand = (command: string, value: string | null = null) => {`);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
