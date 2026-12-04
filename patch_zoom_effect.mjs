import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regex = /const \[zoom, setZoom\] = useState<number>\(1\);/;

const replacement = `const [zoom, setZoom] = useState<number>(1);

  // Auto-fit zoom on mount or page size change
  useEffect(() => {
    if (activeDoc) {
      const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
      const baseWidthPx = pageW * 3.5;
      const maxAvailableW = window.innerWidth - 48; // padding and scrollbars
      if (maxAvailableW < baseWidthPx) {
        setZoom(Number((maxAvailableW / baseWidthPx).toFixed(2)));
      } else {
        setZoom(1);
      }
    }
  }, [activeDoc?.pageSizeId, activeDoc?.orientation, activeDoc?.id]);`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
