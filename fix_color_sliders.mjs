import fs from 'fs';
let code = fs.readFileSync('src/components/ColorPickerPopover.tsx', 'utf8');

const anchorOld = `            {activeTab === 'value' && (
              <div className="w-full max-w-sm space-y-6">
                <div className="space-y-4">
                  {/* HSV Sliders */}`;

const anchorNew = `
function ColorSlider({ label, value, min, max, onChange, background }: any) {
  return (
    <div>
      <div className="flex justify-between text-xs text-stone-400 font-bold mb-2">
        <span>{label.split(' ')[0]}</span> <span>{value}{label.includes('Hue') ? '°' : ''}</span>
      </div>
      <div className="relative h-6 rounded-full" style={{ background }}>
        <input 
          type="range" 
          min={min} 
          max={max} 
          value={value} 
          onChange={onChange} 
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
        />
        <div 
          className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-sm pointer-events-none"
          style={{ left: \`calc(\${((value - min) / (max - min)) * 100}% - 10px)\`, backgroundColor: 'transparent' }}
        />
      </div>
    </div>
  );
}

` + anchorOld;

code = code.replace(anchorOld, anchorNew);

const slidersOld = `                  {/* HSV Sliders */}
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
                  </div>`;

const slidersNew = `                  {/* HSV Sliders */}
                  <ColorSlider label="H (Hue)" value={Math.round(hsv.h)} min={0} max={360} onChange={(e:any) => handleColorChange(tinycolor({ h: parseFloat(e.target.value), s: hsv.s, v: hsv.v }).toHexString())} background="linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)" />
                  <ColorSlider label="S (Saturation)" value={Math.round(hsv.s * 100)} min={0} max={100} onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: parseFloat(e.target.value) / 100, v: hsv.v }).toHexString())} background={\`linear-gradient(to right, #ffffff, \${tinycolor({ h: hsv.h, s: 1, v: 1 }).toHexString()})\`} />
                  <ColorSlider label="V (Value)" value={Math.round(hsv.v * 100)} min={0} max={100} onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: parseFloat(e.target.value) / 100 }).toHexString())} background={\`linear-gradient(to right, #000000, \${tinycolor({ h: hsv.h, s: hsv.s, v: 1 }).toHexString()})\`} />

                  <div className="h-px bg-stone-800 my-4" />

                  {/* RGB Sliders */}
                  <ColorSlider label="R (Red)" value={tc.toRgb().r} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.r = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHexString()); }} background={\`linear-gradient(to right, #000000, #ff0000)\`} />
                  <ColorSlider label="G (Green)" value={tc.toRgb().g} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.g = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHexString()); }} background={\`linear-gradient(to right, #000000, #00ff00)\`} />
                  <ColorSlider label="B (Blue)" value={tc.toRgb().b} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.b = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHexString()); }} background={\`linear-gradient(to right, #000000, #0000ff)\`} />`;

code = code.replace(slidersOld, slidersNew);
fs.writeFileSync('src/components/ColorPickerPopover.tsx', code);
