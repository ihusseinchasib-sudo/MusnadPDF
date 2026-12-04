import fs from 'fs';
let code = fs.readFileSync('src/components/ColorPickerPopover.tsx', 'utf8');

const oldTabs = `            {activeTab === 'value' && (
              <div className="w-full max-w-sm space-y-6">
                {/* Simplified Sliders for Value tab */}
                <div className="space-y-4">
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>R</span> <span>{tc.toRgb().r}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().r} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.r = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-red-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>G</span> <span>{tc.toRgb().g}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().g} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.g = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-green-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>B</span> <span>{tc.toRgb().b}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().b} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.b = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-blue-500" />
                  </div>
                </div>
              </div>
            )}`;

const newTabs = `            {activeTab === 'value' && (
              <div className="w-full max-w-sm space-y-6">
                <div className="space-y-4">
                  {/* HSV Sliders */}
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>H (Hue)</span> <span>{Math.round(hsv.h)}°</span>
                    </label>
                    <input type="range" min="0" max="360" value={hsv.h} onChange={e => {
                      handleColorChange(tinycolor({ h: parseFloat(e.target.value), s: hsv.s, v: hsv.v }).toHexString());
                    }} className="w-full accent-indigo-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>S (Saturation)</span> <span>{Math.round(hsv.s * 100)}%</span>
                    </label>
                    <input type="range" min="0" max="100" value={hsv.s * 100} onChange={e => {
                      handleColorChange(tinycolor({ h: hsv.h, s: parseFloat(e.target.value) / 100, v: hsv.v }).toHexString());
                    }} className="w-full accent-indigo-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>V (Value)</span> <span>{Math.round(hsv.v * 100)}%</span>
                    </label>
                    <input type="range" min="0" max="100" value={hsv.v * 100} onChange={e => {
                      handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: parseFloat(e.target.value) / 100 }).toHexString());
                    }} className="w-full accent-indigo-500" />
                  </div>

                  <div className="h-px bg-stone-800 my-4" />

                  {/* RGB Sliders */}
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>R (Red)</span> <span>{tc.toRgb().r}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().r} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.r = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-red-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>G (Green)</span> <span>{tc.toRgb().g}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().g} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.g = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-green-500" />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-stone-400 font-bold mb-2">
                      <span>B (Blue)</span> <span>{tc.toRgb().b}</span>
                    </label>
                    <input type="range" min="0" max="255" value={tc.toRgb().b} onChange={e => {
                      const rgb = tc.toRgb();
                      rgb.b = parseInt(e.target.value);
                      handleColorChange(tinycolor(rgb).toHexString());
                    }} className="w-full accent-blue-500" />
                  </div>
                </div>
              </div>
            )}`;

code = code.replace(oldTabs, newTabs);
fs.writeFileSync('src/components/ColorPickerPopover.tsx', code);
