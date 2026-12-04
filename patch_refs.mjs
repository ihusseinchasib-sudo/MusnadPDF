import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  'const editorRefs = useRef<(HTMLDivElement | null)[]>([]);',
  'const editorRefs = useRef<(HTMLDivElement | null)[]>([]);\n  const pageWrapperRefs = useRef<(HTMLDivElement | null)[]>([]);'
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
