import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `                  className="flex items-center gap-2 px-4 py-2 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl shadow-sm hover:shadow transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
                  id="favorites-navigation-button"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span className="text-xs sm:text-sm">{t.favoritesButton}</span>
                  <span className="bg-white/25 text-white text-[10px] px-2 py-0.5 rounded-full font-mono font-bold">{favorites.length}</span>`;

const replaceStr = `                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-lg shadow-sm hover:shadow transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
                  id="favorites-navigation-button"
                >
                  <Heart className="w-3.5 h-3.5 fill-white" />
                  <span className="text-[10px] sm:text-xs">{t.favoritesButton}</span>
                  <span className="bg-white/25 text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold">{favorites.length}</span>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed favorites button size');
} else {
  console.log('Target string not found');
}
