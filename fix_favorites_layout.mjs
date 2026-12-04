import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col gap-6" id="app-main-content">

        {/* Dynamic Tool Selector or Tool Workspace */}
        {activeTool === 'none' ? (
          <div className="flex flex-col gap-6 animate-fade-in py-4">
            {/* Favorite Tools Olive Button - Placed at the top left/right before subtitle as requested */}
            {favorites.length > 0 && (
              <div className="flex justify-start rtl:justify-end -mb-2 mt-1 animate-fade-in w-full" id="favorites-button-container">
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
            )}`;

const replaceStr = `      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col gap-6 relative" id="app-main-content">

        {/* Dynamic Tool Selector or Tool Workspace */}
        {activeTool === 'none' ? (
          <div className="flex flex-col gap-6 animate-fade-in py-4">
            {/* Favorite Tools Olive Button - Placed at the top left perfectly under the header line */}
            {favorites.length > 0 && (
              <div className="absolute top-6 left-4 sm:left-6 z-10 animate-fade-in" id="favorites-button-container">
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
            )}`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed favorites button layout');
} else {
  console.log('Target string not found');
}
