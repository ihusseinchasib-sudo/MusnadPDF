import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `            {/* Favorite Tools Olive Button - Placed at the top left/right before subtitle as requested */}
            {favorites.length > 0 && (
              <div className="flex justify-end rtl:justify-start -mb-2 mt-1 animate-fade-in" id="favorites-button-container">`;

const replaceStr = `            {/* Favorite Tools Olive Button - Placed at the top left/right before subtitle as requested */}
            {favorites.length > 0 && (
              <div className="flex justify-start rtl:justify-end -mb-2 mt-1 animate-fade-in w-full" id="favorites-button-container">`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed alignment to left in RTL');
} else {
  console.log('Target string not found');
}
