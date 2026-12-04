import fs from 'fs';
let code = fs.readFileSync('src/components/ColorPickerPopover.tsx', 'utf8');

const effectOld = `  useEffect(() => {
    setTempColor(color);
  }, [color, isOpen]);

  const handleColorChange = (newColor: string) => {
    setTempColor(newColor);
    onChange(newColor);
  };`;

const effectNew = `  // Only sync initial color when opening
  useEffect(() => {
    if (isOpen) {
      setTempColor(color);
    }
  }, [isOpen]);

  const handleColorChange = (newColor: string) => {
    setTempColor(newColor);
    onChange(newColor); // parent can do whatever, but we don't listen to color changes while open
  };`;

code = code.replace(effectOld, effectNew);
fs.writeFileSync('src/components/ColorPickerPopover.tsx', code);
