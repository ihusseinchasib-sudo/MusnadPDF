import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `                <div className="flex items-center gap-3.5 sm:gap-5 text-right rtl:text-right ltr:text-left w-full sm:w-auto">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-500 text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-105 transition-transform">
                    <PlusSquare className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-500 text-white shadow-2xs">
                        {lang === 'ar' ? 'أداة خارجية (Proton Docs)' : 'External Tool (Proton Docs)'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                    </div>`;

const replaceStr = `                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite('create_pdf');
                  }}
                  className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-stone-100/10 transition z-10 cursor-pointer rtl:left-3 rtl:right-auto"
                  title={lang === 'ar' ? (favorites.includes('create_pdf') ? 'إزالة من المفضلة' : 'إضافة للمفضلة') : (favorites.includes('create_pdf') ? 'Remove from Favorites' : 'Add to Favorites')}
                >
                  <Heart className={\`w-5 h-5 \${favorites.includes('create_pdf') ? 'fill-red-500 text-red-500' : 'text-stone-400 dark:text-stone-500'}\`} />
                </button>
                <div className="flex items-center gap-3.5 sm:gap-5 text-right rtl:text-right ltr:text-left w-full sm:w-auto">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-500 text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-105 transition-transform">
                    <PlusSquare className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-500 text-white shadow-2xs">
                        {lang === 'ar' ? 'أداة مميزة' : 'Featured Tool'}
                      </span>
                    </div>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed banner heart and labels');
} else {
  console.log('Target string not found');
}
