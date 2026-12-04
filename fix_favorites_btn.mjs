import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `            <div className="relative flex items-center justify-center mb-4 mt-2">
              <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider text-center">{t.subtitle}</h2>
              {/* Favorite Tools Olive Button - only visible if there's at least one favorited tool */}
              {favorites.length > 0 && (
                <div className="absolute ltr:right-0 rtl:left-0 animate-fade-in" id="favorites-button-container">
                  <button
                    onClick={() => {
                      setCameFromFavorites(true);
                      setActiveTool('favorites_page');
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-lg shadow-sm hover:shadow transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
                    id="favorites-navigation-button"
                  >
                    <Heart className="w-3 h-3 fill-white" />
                    <span className="text-[11px] sm:text-xs">{t.favoritesButton}</span>
                    <span className="bg-white/25 text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold">{favorites.length}</span>
                  </button>
                </div>
              )}
            </div>`;

const replaceStr = `            {/* Favorite Tools Olive Button - Placed at the top left/right before subtitle as requested */}
            {favorites.length > 0 && (
              <div className="flex justify-end rtl:justify-start -mb-2 mt-1 animate-fade-in" id="favorites-button-container">
                <button
                  onClick={() => {
                    setCameFromFavorites(true);
                    setActiveTool('favorites_page');
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl shadow-sm hover:shadow transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
                  id="favorites-navigation-button"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span className="text-xs sm:text-sm">{t.favoritesButton}</span>
                  <span className="bg-white/25 text-white text-[10px] px-2 py-0.5 rounded-full font-mono font-bold">{favorites.length}</span>
                </button>
              </div>
            )}

            <div className="flex justify-center mb-4 mt-2">
              <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider text-center">{t.subtitle}</h2>
            </div>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed button placement');
} else {
  console.log('Target string not found');
}
