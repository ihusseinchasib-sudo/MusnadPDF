import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `              <div className="flex justify-end rtl:justify-start -mb-4 -mt-2 animate-fade-in" id="favorites-button-container">`;
const replaceStr = `              <div className="flex justify-end -mb-4 -mt-2 animate-fade-in" id="favorites-button-container">`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed alignment of favorite tools button');
} else {
  console.log('Target string not found');
}
