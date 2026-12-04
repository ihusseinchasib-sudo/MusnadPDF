import fs from 'fs';

const fullB64 = fs.readFileSync('full_b64.txt', 'utf8').replace(/\s+/g, '');
const shortB64 = fs.readFileSync('short_b64.txt', 'utf8').replace(/\s+/g, '');

const imgFull = `<img src="data:image/svg+xml;base64,${fullB64}" alt="صلى الله عليه وآله وسلم" style="height: 1.8em; vertical-align: middle; display: inline-block; margin: 0 0.1em; pointer-events: none; user-select: none;" contenteditable="false" />`;
const imgShort = `<img src="data:image/svg+xml;base64,${shortB64}" alt="صلى الله عليه وآله" style="height: 1.8em; vertical-align: middle; display: inline-block; margin: 0 0.1em; pointer-events: none; user-select: none;" contenteditable="false" />`;

const btnFull = `<img src="data:image/svg+xml;base64,${fullB64}" alt="صلى الله عليه وآله وسلم" className="h-10 w-auto object-contain" />`;
const btnShort = `<img src="data:image/svg+xml;base64,${shortB64}" alt="صلى الله عليه وآله" className="h-10 w-auto object-contain" />`;

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Replace handle logic
code = code.replace(
  /    if \(symbolStr === 'صلى الله عليه وآله وسلم'\) \{[\s\S]*?\} else if \(symbolStr === 'صلى الله عليه وآله'\) \{[\s\S]*?\} else/,
  `    if (symbolStr === 'صلى الله عليه وآله وسلم') {
      htmlToInsert = \`${imgFull}&nbsp;\`;
    } else if (symbolStr === 'صلى الله عليه وآله') {
      htmlToInsert = \`${imgShort}&nbsp;\`;
    } else`
);

// Replace button rendering logic
code = code.replace(
  /                  \{sym === 'صلى الله عليه وآله وسلم' \? \([\s\S]*?                  \) : sym === 'صلى الله عليه وآله' \? \([\s\S]*?                  \) : sym === 'رضي الله عنه' \? \(/,
  `                  {sym === 'صلى الله عليه وآله وسلم' ? (
                    ${btnFull}
                  ) : sym === 'صلى الله عليه وآله' ? (
                    ${btnShort}
                  ) : sym === 'رضي الله عنه' ? (`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
