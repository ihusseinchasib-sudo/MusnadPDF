import fs from 'fs';
const file = 'src/components/ColorPickerPopover.tsx';
let code = fs.readFileSync(file, 'utf8');

// Replace imports to include Check
code = code.replace(
  "import { X, Plus, Pipette, LayoutGrid, SlidersHorizontal, Share2, Square, Circle } from 'lucide-react';",
  "import { X, Check, Pipette, LayoutGrid, SlidersHorizontal, Share2, Square, Circle } from 'lucide-react';"
);

// Add initialColorRef
code = code.replace(
  "const lastUpdateRef = useRef<number>(0);",
  "const lastUpdateRef = useRef<number>(0);\n  const initialColorRef = useRef<string>(color);"
);

code = code.replace(
  "  // Sync initial color when opening, but don't overwrite if user is interacting\n  useEffect(() => {\n    if (isOpen) {\n      setTempColor(color);\n    }\n  }, [isOpen]);",
  "  // Sync initial color when opening, but don't overwrite if user is interacting\n  useEffect(() => {\n    if (isOpen) {\n      setTempColor(color);\n      initialColorRef.current = color;\n    }\n  }, [isOpen]);"
);

// Update Header
code = code.replace(
  /<div className="flex items-center gap-4 bg-stone-800 rounded-full px-4 py-2">[\s\S]*?<Plus className="w-6 h-6" \/>[\s\S]*?<\/button>\n\s*<\/div>/,
  ""
);

code = code.replace(
  /<button onClick=\{\(\) => setIsOpen\(false\)\} className="p-2 hover:bg-stone-800 rounded-full transition">\n\s*<X className="w-7 h-7" \/>\n\s*<\/button>/,
  `<div className="flex items-center gap-2">
              <button onClick={() => { onChange(initialColorRef.current); setIsOpen(false); }} className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-full transition">
                <X className="w-7 h-7" />
              </button>
              <button onClick={() => setIsOpen(false)} className="p-2 text-brand-400 hover:text-brand-300 bg-brand-400/10 hover:bg-brand-400/20 rounded-full transition">
                <Check className="w-7 h-7" />
              </button>
            </div>`
);

fs.writeFileSync(file, code);
