import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldEffect = `  // Auto-fit zoom on mount or page size change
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

const newEffect = `  // Auto-fit zoom on mount or page size change
  useEffect(() => {
    if (activeDoc) {
      const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
      const baseWidthPx = pageW * 3.5;
      const maxAvailableW = window.innerWidth - 48; // padding and scrollbars

      const a4WidthPx = 210 * 3.5;
      let targetZoom = 1;
      
      if (baseWidthPx <= a4WidthPx) {
         // Small and middle sizes: fit to screen width, up to 1.5x max
         targetZoom = Math.min(1.5, maxAvailableW / baseWidthPx);
      } else {
         // Large sizes: use A4 scale so they appear proportionally larger on screen (allow scrolling)
         targetZoom = Math.min(1.5, maxAvailableW / a4WidthPx);
      }
      
      setZoom(Number(targetZoom.toFixed(2)));
    }
  }, [activeDoc?.pageSizeId, activeDoc?.orientation, activeDoc?.id]);`;

code = code.replace(oldEffect, newEffect);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
