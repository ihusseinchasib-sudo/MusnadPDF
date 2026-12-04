import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `            <div className="flex justify-between items-center mb-0">
              <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider">{t.subtitle}</h2>
              {/* Favorite Tools Olive Button - only visible if there's at least one favorited tool */}
              {favorites.length > 0 && (
                <div className="flex justify-end animate-fade-in" id="favorites-button-container">`;

const replaceStr = `            <div className="relative flex items-center justify-center mb-4 mt-2">
              <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider text-center">{t.subtitle}</h2>
              {/* Favorite Tools Olive Button - only visible if there's at least one favorited tool */}
              {favorites.length > 0 && (
                <div className="absolute ltr:right-0 rtl:left-0 animate-fade-in" id="favorites-button-container">`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed flex to absolute');
} else {
  console.log('Target string not found');
}
