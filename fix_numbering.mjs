import fs from 'fs';
let code = fs.readFileSync('src/components/AddNumberingPanel.tsx', 'utf8');

if (!code.includes('ColorPickerPopover')) {
  code = code.replace(
    "import { ToolGuideButton } from './HowToGuideModal';",
    "import { ToolGuideButton } from './HowToGuideModal';\nimport { ColorPickerPopover } from './ColorPickerPopover';"
  );
}

const colorPickersOld = `                    <div className="h-5 w-px bg-stone-300 dark:bg-stone-800 mx-1 shrink-0"></div>
                    <input
                      type="color"
                      value={fontColor}
                      onChange={(e) => setFontColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-stone-300 dark:border-stone-700 p-0 overflow-hidden shrink-0"
                    />
                    <span className="text-[10px] font-mono text-stone-500 uppercase shrink-0 font-bold">{fontColor}</span>`;

const colorPickersNew = `                    <div className="h-5 w-px bg-stone-300 dark:bg-stone-800 mx-1 shrink-0"></div>
                    <ColorPickerPopover 
                      color={fontColor} 
                      onChange={(val) => setFontColor(val)} 
                      lang={lang} 
                      theme={theme} 
                    />
                    <span className="text-[10px] font-mono text-stone-500 uppercase shrink-0 font-bold">{fontColor}</span>`;

code = code.replace(colorPickersOld, colorPickersNew);

fs.writeFileSync('src/components/AddNumberingPanel.tsx', code);
