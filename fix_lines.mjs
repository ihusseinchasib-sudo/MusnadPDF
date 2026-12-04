import fs from 'fs';
let lines = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8').split('\n');

const fixLine = (idx) => {
  lines[idx] = '          )}';
};

fixLine(711); // line 712
fixLine(726); // line 727
fixLine(739); // line 740
// wait, I need to check others first!
