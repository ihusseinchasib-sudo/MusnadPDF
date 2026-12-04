import fs from 'fs';
let code = fs.readFileSync('src/components/AddNumberingPanel.tsx', 'utf8');

const anchor = `  const showBadgeOnCurrentPage = applyToAll ? (activePageIndex >= (startPage - 1)) : true;
  const isRtl = lang === 'ar';

  return (`;

const replaceWith = `  const showBadgeOnCurrentPage = applyToAll ? (activePageIndex >= (startPage - 1)) : true;
  const isRtl = lang === 'ar';

  useEffect(() => {
    if (sharedFile && !file) {
      setFile(sharedFile);
      processFile(sharedFile);
    }
  }, [sharedFile, file]);

  return (`;

code = code.replace(anchor, replaceWith);
fs.writeFileSync('src/components/AddNumberingPanel.tsx', code);
