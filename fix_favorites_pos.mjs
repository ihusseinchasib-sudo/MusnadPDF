import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Make main relative
code = code.replace('<main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col gap-6" id="app-main-content">', '<main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col gap-6 relative" id="app-main-content">');

// 2. Change the favorites button container
const oldFavContainer = `<div className="flex justify-start rtl:justify-end -mb-2 mt-1 animate-fade-in w-full" id="favorites-button-container">`;
const newFavContainer = `<div className="absolute top-8 left-4 sm:left-6 z-10 animate-fade-in" id="favorites-button-container" style={{ margin: 0 }}>`;

code = code.replace(oldFavContainer, newFavContainer);

fs.writeFileSync('src/App.tsx', code);
console.log('Fixed favorites pos');
