import fs from 'fs';
const file = 'src/components/ColorPickerPopover.tsx';
let code = fs.readFileSync(file, 'utf8');

code = code.replace(
  '<div className="w-full h-[320px] sm:h-[360px] rounded-3xl overflow-hidden shadow-2xl border-2 border-stone-800">',
  '<div className="w-full h-[320px] sm:h-[360px] rounded-3xl overflow-hidden shadow-2xl border-2 border-stone-800 [&>.react-colorful]:!w-full [&>.react-colorful]:!h-full">'
);

fs.writeFileSync(file, code);
