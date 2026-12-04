import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `          <div className="flex flex-col gap-6 animate-fade-in py-4">
            
            <h2 className="text-sm font-bold text-center text-stone-500 uppercase tracking-wider">{t.subtitle}</h2>

            <div className="flex justify-between items-end mb-4">`;

const replaceStr = `          <div className="flex flex-col gap-6 animate-fade-in py-4">
            <div className="flex justify-between items-center mb-0">`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed h2 successfully');
} else {
  console.log('Target string not found');
}
