import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetStr = `            <div className="flex items-center gap-2">
              
              {/* Vertical Three Dots Menu Button (:) */}`;

const replaceStr = `            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const currentDoc = activeDocRef.current || activeDoc;
                  if (!currentDoc || currentDoc.pages.length <= 1) {
                    setToastMessage(lang === 'ar' ? 'لا يمكن حذف الصفحة الوحيدة في المستند' : 'Cannot delete the only page in the document');
                    setTimeout(() => setToastMessage(null), 3000);
                    return;
                  }
                  setShowDeleteConfirm(true);
                }}
                className="px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-500 hover:text-white hover:border-red-500 text-red-500 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title={lang === 'ar' ? 'حذف الصفحة الحالية' : 'Delete Current Page'}
              >
                <span className="font-bold">{lang === 'ar' ? 'إزالة الصفحة' : 'Remove Page'}</span>
                <X className="w-3.5 h-3.5" />
              </button>
              
              <button
                onClick={handleExportToNumbering}
                disabled={isExporting}
                className="px-3 py-2 rounded-xl border border-brand-200 dark:border-brand-900/50 bg-brand-50 dark:bg-brand-950/30 hover:bg-brand-500 hover:text-white hover:border-brand-500 text-brand-600 dark:text-brand-400 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold disabled:opacity-50"
              >
                <FileDigit className="w-4 h-4" />
                <span className="font-bold">{isExporting ? (lang === 'ar' ? 'جاري...' : 'Processing...') : (lang === 'ar' ? 'ترقيم' : 'Numbering')}</span>
              </button>
              
              {/* Vertical Three Dots Menu Button (:) */}`;

code = code.replace(targetStr, replaceStr);

// add sleep to export functions
code = code.replace(
  "setIsExporting(true);\n    try {",
  "setIsExporting(true);\n    await new Promise(r => setTimeout(r, 100));\n    try {"
);

code = code.replace(
  "setIsExporting(true);\n\n    try {",
  "setIsExporting(true);\n    await new Promise(r => setTimeout(r, 100));\n    try {"
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
