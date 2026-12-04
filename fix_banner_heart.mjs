import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `              <div
                onClick={() => {
                  window.open('https://docs.proton.me/', '_blank');
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className={\`w-full max-w-5xl mx-auto rounded-2xl p-4 sm:p-6 border-2 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden \${
                  theme === 'dark' 
                    ? 'bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border-brand-500/80 hover:border-brand-400' 
                    : 'bg-gradient-to-r from-brand-50 via-white to-brand-50/60 border-brand-400 hover:border-brand-600'
                }\`}
                id="featured-create-pdf-banner"
              >`;

const replaceStr = `              <div
                onClick={() => {
                  setCameFromFavorites(false);
                  setActiveTool('create_pdf');
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className={\`w-full max-w-5xl mx-auto rounded-2xl p-4 sm:p-6 border-2 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden \${
                  theme === 'dark' 
                    ? 'bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border-brand-500/80 hover:border-brand-400' 
                    : 'bg-gradient-to-r from-brand-50 via-white to-brand-50/60 border-brand-400 hover:border-brand-600'
                }\`}
                id="featured-create-pdf-banner"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite('create_pdf');
                  }}
                  className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition z-10 cursor-pointer rtl:left-3 rtl:right-auto"
                  title={lang === 'ar' ? (favorites.includes('create_pdf') ? 'إزالة من المفضلة' : 'إضافة للمفضلة') : (favorites.includes('create_pdf') ? 'Remove from Favorites' : 'Add to Favorites')}
                >
                  <Heart className={\`w-5 h-5 \${favorites.includes('create_pdf') ? 'fill-red-500 text-red-500' : 'text-stone-400 dark:text-stone-500'}\`} />
                </button>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Added heart button to banner and fixed onClick');
} else {
  console.log('Target string not found');
}
