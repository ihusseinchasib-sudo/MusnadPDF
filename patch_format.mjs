import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const formatStateLogic = `  const [formatState, setFormatState] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    justifyLeft: false,
    justifyCenter: false,
    justifyRight: false,
    justifyFull: false,
  });

  useEffect(() => {
    const handleSelectionChange = () => {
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
      } catch (e) {
        // Ignore errors if queryCommandState is not supported
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  // Use onMouseDown to prevent focus loss when clicking formatting buttons
  const preventFocusLoss = (e: React.MouseEvent) => {
    e.preventDefault();
  };
`;

code = code.replace(
  `  const activeDocRef = useRef<CreatedPdfDocument | null>(activeDoc);`,
  `  const activeDocRef = useRef<CreatedPdfDocument | null>(activeDoc);

${formatStateLogic}`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
