import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `              {TOOLS_LIST.filter((tool) => {
                if (!searchQuery) return true;`;

const replaceStr = `              {TOOLS_LIST.filter((tool) => {
                if (tool.id === 'create_pdf') return false; // Hide in main grid as it has a banner
                if (!searchQuery) return true;`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Filtered out create_pdf from main grid');
} else {
  console.log('Target string not found');
}
