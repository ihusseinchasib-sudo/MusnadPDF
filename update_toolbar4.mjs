import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const topExportNumberingTarget = `{onSwitchToNumbering && (
                  <button
                    onClick={handleExportToNumbering}
                    disabled={isExporting}
                    className="px-4 py-2.5 bg-stone-800 hover:bg-stone-900 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    <FileDigit className="w-4 h-4" />
                    <span className="hidden sm:inline">{isExporting ? (lang === 'ar' ? 'جاري التصدير...' : 'Processing...') : (lang === 'ar' ? 'ترقيم الصفحات' : 'Number Pages')}</span>
                  </button>
                )}`;
code = code.replace(topExportNumberingTarget, '');

const oldToolbarTarget = `            <div className="flex items-center gap-2">              
              
              {/* Vertical Three Dots Menu Button (:) */}`;

// Let's use a simpler replace
const oldToolbarTarget2 = `<div className="flex items-center gap-2">              
              {/* Vertical Three Dots Menu Button (:) */}`;

const oldToolbarTarget3 = `<div className="flex items-center gap-2">              
                            {/* Vertical Three Dots Menu Button (:) */}`;

const newToolbarStr = `<div className="flex items-center gap-2">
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
                className="p-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-500 hover:text-white hover:border-red-500 text-red-500 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title={lang === 'ar' ? 'حذف الصفحة' : 'Delete Page'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
              
              <button
                onClick={handleExportToNumbering}
                disabled={isExporting}
                className="px-3 py-2 rounded-xl border border-brand-200 dark:border-brand-900/50 bg-brand-50 dark:bg-brand-950/30 hover:bg-brand-500 hover:text-white hover:border-brand-500 text-brand-600 dark:text-brand-400 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold disabled:opacity-50"
              >
                <FileDigit className="w-4 h-4" />
                <span className="font-bold hidden sm:inline">{isExporting ? (lang === 'ar' ? 'جاري...' : 'Processing...') : (lang === 'ar' ? 'ترقيم' : 'Numbering')}</span>
              </button>

              {/* Vertical Three Dots Menu Button (:) */}`;

let success = false;
if (code.includes('            <div className="flex items-center gap-2">              \n              {/* Vertical Three Dots Menu Button (:) */')) {
  code = code.replace('            <div className="flex items-center gap-2">              \n              {/* Vertical Three Dots Menu Button (:) */', newToolbarStr);
  success = true;
} else if (code.includes('            <div className="flex items-center gap-2">                            {/* Vertical Three Dots Menu Button (:) */')) {
  code = code.replace('            <div className="flex items-center gap-2">                            {/* Vertical Three Dots Menu Button (:) */', newToolbarStr);
  success = true;
}

if (success) {
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log("Updated toolbar successfully.");
} else {
  console.log("Still not found");
}
