import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

if (!code.includes('ColorPickerPopover')) {
  code = code.replace(
    "import { ToolGuideButton } from './HowToGuideModal';",
    "import { ToolGuideButton } from './HowToGuideModal';\nimport { ColorPickerPopover } from './ColorPickerPopover';"
  );
}

const colorPickersOld = `              {/* Text Color Picker */}
              <div className="flex items-center gap-1" title={lang === 'ar' ? 'لون النص' : 'Text Color'}>
                <Palette className="w-3.5 h-3.5 text-stone-400" />
                <input
                  type="color"
                  value={activeTextColor}
                  onChange={(e) => {
                    setActiveTextColor(e.target.value);
                    execEditorCommand('foreColor', e.target.value);
                  }}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
              </div>

              {/* Highlight Background Color Picker */}
              <div className="flex items-center gap-1" title={lang === 'ar' ? 'تظليل خلفية النص' : 'Highlight Color'}>
                <Type className="w-3.5 h-3.5 text-stone-400" />
                <input
                  type="color"
                  value={activeBgColor}
                  onChange={(e) => {
                    setActiveBgColor(e.target.value);
                    execEditorCommand('hiliteColor', e.target.value);
                  }}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
              </div>`;

const colorPickersNew = `              {/* Text Color Picker */}
              <div className="flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-stone-400" />
                <ColorPickerPopover 
                  color={activeTextColor} 
                  onChange={(val) => {
                    setActiveTextColor(val);
                    execEditorCommand('foreColor', val);
                  }} 
                  lang={lang} 
                  theme={theme} 
                  title={lang === 'ar' ? 'لون النص' : 'Text Color'}
                />
              </div>

              {/* Highlight Background Color Picker */}
              <div className="flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-stone-400" />
                <ColorPickerPopover 
                  color={activeBgColor} 
                  onChange={(val) => {
                    setActiveBgColor(val);
                    execEditorCommand('hiliteColor', val);
                  }} 
                  lang={lang} 
                  theme={theme} 
                  title={lang === 'ar' ? 'تظليل خلفية النص' : 'Highlight Color'}
                />
              </div>`;

code = code.replace(colorPickersOld, colorPickersNew);

// What about page number?
// I moved it outside, let's verify if the code already has it outside.
// Wait, I ran the replacement script for page numbers earlier! Let's just write to file.
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
