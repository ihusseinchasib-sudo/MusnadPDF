import fs from 'fs';
let appCode = fs.readFileSync('src/App.tsx', 'utf8');

const stateInsert = `  const [cameFromFavorites, setCameFromFavorites] = useState(false);
  const [showProtonDocsModal, setShowProtonDocsModal] = useState(false);
  const [sharedFile, setSharedFile] = useState<File | null>(null);
  const [returnToTool, setReturnToTool] = useState<string | null>(null);`;
  
appCode = appCode.replace(/  const \[cameFromFavorites, setCameFromFavorites\] = useState\(false\);\n  const \[showProtonDocsModal, setShowProtonDocsModal\] = useState\(false\);/, stateInsert);

const createPdfOld = `{activeTool === 'create_pdf' && <CreatePdfPanel onBack={() => setActiveTool(cameFromFavorites ? 'favorites_page' : 'none')} />}`;
const createPdfNew = `{activeTool === 'create_pdf' && <CreatePdfPanel onBack={() => setActiveTool(cameFromFavorites ? 'favorites_page' : 'none')} onSwitchToNumbering={(f) => { setSharedFile(f); setReturnToTool('create_pdf'); setActiveTool('numbering'); }} />}`;
appCode = appCode.replace(createPdfOld, createPdfNew);

const numberingOld = `{activeTool === 'numbering' && <AddNumberingPanel onBack={() => setActiveTool(cameFromFavorites ? 'favorites_page' : 'none')} />}`;
const numberingNew = `{activeTool === 'numbering' && <AddNumberingPanel onBack={() => { if (returnToTool) { setActiveTool(returnToTool as any); setReturnToTool(null); } else { setActiveTool(cameFromFavorites ? 'favorites_page' : 'none'); } setSharedFile(null); }} sharedFile={sharedFile} />}`;
appCode = appCode.replace(numberingOld, numberingNew);

fs.writeFileSync('src/App.tsx', appCode);
