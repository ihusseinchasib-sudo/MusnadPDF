import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const trashOld = `              {activeDoc.pages.length > 1 && (
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-500 hover:bg-red-500 hover:text-white transition cursor-pointer"
                  title={lang === 'ar' ? 'حذف الصفحة الحالية' : 'Delete Page'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}`;

code = code.replace(trashOld, '');
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
