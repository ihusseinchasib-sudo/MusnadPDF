import fs from 'fs';
let lines = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8').split('\n');

lines[711] = "          )}";
lines[726] = "                )}";
lines[739] = "          )}";
lines[852] = "          )}";
lines[992] = "                      )}";
lines[1255] = "              )}";
lines[1258] = "          )}"; // wait, the double removal earlier
lines[1305] = "              )}";
lines[1314] = "              )}";
lines[1483] = "                  )}";

fs.writeFileSync('src/components/CreatePdfPanel.tsx', lines.join('\n'));
