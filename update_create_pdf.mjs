import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Update Props
const propsOld = `interface CreatePdfPanelProps {
  onBack: () => void;
}`;
const propsNew = `interface CreatePdfPanelProps {
  onBack: () => void;
  onSwitchToNumbering?: (file: File) => void;
}`;
code = code.replace(propsOld, propsNew);

// Update Component signature
const sigOld = `export function CreatePdfPanel({ onBack }: CreatePdfPanelProps) {`;
const sigNew = `import { FileDigit } from 'lucide-react';\n\nexport function CreatePdfPanel({ onBack, onSwitchToNumbering }: CreatePdfPanelProps) {`;
code = code.replace(sigOld, sigNew);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
