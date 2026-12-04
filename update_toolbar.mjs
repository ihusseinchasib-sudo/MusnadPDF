import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const toolbarMenuOld = `            {/* Vertical Three Dots Menu Button (:) */}
            <div className="relative">
              <button
                onClick={() => setShowMoreMenu(!showMoreMenu)}
                className={\`p-2 rounded-xl border transition cursor-pointer flex items-center gap-1.5 text-xs font-bold \${
                  showMoreMenu
                    ? 'bg-brand-500 border-brand-500 text-white'
                    : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                }\`}
              >
                <MoreVertical className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إدراج وميزات إضافية' : 'Insert & Extra'}</span>
              </button>`;

const toolbarMenuNew = `            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDeleteConfirm(true)}
                disabled={!activeDoc || activeDoc.pages.length <= 1}
                className="p-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-500 hover:text-white hover:border-red-500 text-red-500 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                title={lang === 'ar' ? 'حذف الصفحة الحالية' : 'Delete Current Page'}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'حذف الصفحة' : 'Delete Page'}</span>
              </button>

              {/* Vertical Three Dots Menu Button (:) */}
              <div className="relative">
                <button
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className={\`p-2 rounded-xl border transition cursor-pointer flex items-center gap-1.5 text-xs font-bold \${
                    showMoreMenu
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                  }\`}
                >
                  <MoreVertical className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إدراج وميزات إضافية' : 'Insert & Extra'}</span>
                </button>`;

if (code.includes(toolbarMenuOld)) {
  code = code.replace(toolbarMenuOld, toolbarMenuNew);
  
  // We need to close the <div className="flex items-center gap-2"> that we opened.
  // It wraps the 'relative' div for the menu.
  const menuClose = `                    </button>
                  </div>
                </div>
                </>
              )}
            </div>
          </div>`;
          
  const menuCloseNew = `                    </button>
                  </div>
                </div>
                </>
              )}
            </div>
            </div>
          </div>`;
          
  code = code.replace(menuClose, menuCloseNew);
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log("Successfully replaced");
} else {
  console.log("Not found");
}
