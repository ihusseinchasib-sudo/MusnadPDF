import fs from 'fs';

const b64 = fs.readFileSync('salawat_base64.txt', 'utf8').replace(/\s+/g, '');
const imgTag = `<img src="data:image/svg+xml;base64,${b64}" alt="صلى الله عليه وآله وسلم" style="height: 2em; vertical-align: middle; display: inline-block; margin: 0 0.1em; pointer-events: none; user-select: none;" contenteditable="false" />`;
const btnImgTag = `<img src="data:image/svg+xml;base64,${b64}" alt="صلى الله عليه وآله وسلم" className="h-10 w-auto object-contain" />`;

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Replace handle logic
code = code.replace(
  /    if \(symbolStr === 'صلى الله عليه وآله وسلم'\) \{[\s\S]*?\} else if \(symbolStr === 'صلى الله عليه وآله'\) \{[\s\S]*?\} else/,
  `    if (symbolStr === 'صلى الله عليه وآله وسلم') {
      htmlToInsert = \`${imgTag}&nbsp;\`;
    } else`
);

// Replace button rendering logic
code = code.replace(
  /                  \{sym === 'صلى الله عليه وآله وسلم' \? \([\s\S]*?                  \) : sym === 'صلى الله عليه وآله' \? \([\s\S]*?                  \) : sym === 'رضي الله عنه' \? \(/,
  `                  {sym === 'صلى الله عليه وآله وسلم' ? (
                    ${btnImgTag}
                  ) : sym === 'رضي الله عنه' ? (`
);

// Replace array
code = code.replace(
  /'ﷺ', 'صلى الله عليه وآله وسلم', 'صلى الله عليه وآله', 'ﷻ',/,
  `'ﷺ', 'صلى الله عليه وآله وسلم', 'ﷻ',`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
