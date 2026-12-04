import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const toolbarMenuOld = `            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDeleteConfirm(true)}
                disabled={!activeDoc || activeDoc.pages.length <= 1}
                className="p-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-500 hover:text-white hover:border-red-500 text-red-500 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                title={lang === 'ar' ? 'حذف الصفحة الحالية' : 'Delete Current Page'}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'حذف الصفحة' : 'Delete Page'}</span>
              </button>`;

const toolbarMenuNew = `            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const currentDoc = activeDocRef.current || activeDoc;
                  if (!currentDoc || currentDoc.pages.length <= 1) {
                    alert(lang === 'ar' ? 'لا يمكن حذف الصفحة الوحيدة في المستند.' : 'Cannot delete the only page in the document.');
                    return;
                  }
                  setShowDeleteConfirm(true);
                }}
                className="px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-500 hover:text-white hover:border-red-500 text-red-500 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title={lang === 'ar' ? 'حذف الصفحة الحالية' : 'Delete Current Page'}
              >
                <span className="font-bold">{lang === 'ar' ? 'إزالة الصفحة' : 'Remove Page'}</span>
                <X className="w-3.5 h-3.5" />
              </button>`;

code = code.replace(toolbarMenuOld, toolbarMenuNew);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
