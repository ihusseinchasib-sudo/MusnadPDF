import fs from 'fs';
let code = fs.readFileSync('src/components/ColorPickerPopover.tsx', 'utf8');

const badFunc = `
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
`;

code = code.replace(badFunc, ''); // remove it from JSX
code = code + '\n' + badFunc; // append it to the end of file
fs.writeFileSync('src/components/ColorPickerPopover.tsx', code);
