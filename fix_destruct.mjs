import fs from 'fs';
let code = fs.readFileSync('src/components/DestructPanel.tsx', 'utf8');

// Remove state
code = code.replace(/const \[agreed, setAgreed\] = useState\(false\);\n/g, '');

// Remove if (!agreed) return; statements
code = code.replace(/if \(!agreed\) return;/g, '');
code = code.replace(/if \(!file \|\| !agreed\) return;/g, 'if (!file) return;');

// Remove the agreement UI completely
const agreementUIStart = `<label className="flex items-start gap-3 cursor-pointer p-4 border rounded-xl`;
const agreementUIEnd = `          </label>`;

const parts = code.split(agreementUIStart);
if (parts.length > 1) {
  const rest = parts[1].split(agreementUIEnd);
  rest.shift(); // remove the first element (the UI itself)
  code = parts[0] + rest.join(agreementUIEnd);
}

// Update the button disabled state
code = code.replace(/disabled={!file \|\| !agreed}/g, 'disabled={!file}');
code = code.replace(/disabled={!agreed}/g, 'disabled={false}');
code = code.replace(/!agreed \n\s+\? 'opacity-50 cursor-not-allowed'\n\s+: /g, '');
code = code.replace(/!agreed \? 'opacity-50 cursor-not-allowed' : /g, '');
code = code.replace(/agreed \? 'bg-red-500\/10 text-red-500' : 'bg-stone-100 dark:bg-stone-800 text-stone-400'/g, "'bg-red-500/10 text-red-500'");
code = code.replace(/{!agreed[^}]+\}\n/g, ''); // removes the hint text about checkbox

// Check if any 'agreed' is left
if (code.includes('agreed')) {
  console.log('Warning: some agreed left');
} else {
  console.log('Successfully removed agreement');
}

fs.writeFileSync('src/components/DestructPanel.tsx', code);
