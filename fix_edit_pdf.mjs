import fs from 'fs';
let code = fs.readFileSync('src/components/EditPdfPanel.tsx', 'utf8');

if (!code.includes('ColorPickerPopover')) {
  code = code.replace(
    "import { ToolGuideButton } from './HowToGuideModal';",
    "import { ToolGuideButton } from './HowToGuideModal';\nimport { ColorPickerPopover } from './ColorPickerPopover';"
  );
}

const colorPickersOld = `                  <label
                    className="relative flex items-center justify-center w-4 h-4 rounded-full border border-stone-200 dark:border-stone-800 cursor-pointer overflow-hidden group shadow-xs hover:scale-110 transition-transform"
                    style={{
                      background: 'conic-gradient(from 0deg, red, yellow, lime, aqua, blue, magenta, red)'
                    }}
                    title={isRtl ? 'عجلة الألوان' : 'Color Wheel'}
                  >
                    <input
                      type="color"
                      value={editorMode === 'draw' ? brushColor : highlightColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (editorMode === 'draw') setBrushColor(val);
                        else setHighlightColor(val);
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </label>`;

const colorPickersNew = `                  <ColorPickerPopover 
                    color={editorMode === 'draw' ? brushColor : highlightColor}
                    onChange={(val) => {
                      if (editorMode === 'draw') setBrushColor(val);
                      else setHighlightColor(val);
                    }}
                    lang={lang}
                    theme={theme}
                  />`;

code = code.replace(colorPickersOld, colorPickersNew);

fs.writeFileSync('src/components/EditPdfPanel.tsx', code);
