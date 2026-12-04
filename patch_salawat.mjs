import fs from 'fs';

const b64 = fs.readFileSync('salawat_base64.txt', 'utf8').replace(/\s+/g, '');
const imgTag = `<img src="data:image/svg+xml;base64,${b64}" alt="صلى الله عليه وآله وسلم" style="height: 2em; vertical-align: middle; display: inline-block; margin: 0 0.1em; pointer-events: none; user-select: none;" contenteditable="false" />`;
const btnImgTag = `<img src="data:image/svg+xml;base64,${b64}" alt="صلى الله عليه وآله وسلم" className="h-10 w-auto object-contain" />`;

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetHandle = `    if (symbolStr === 'صلى الله عليه وآله') {
      htmlToInsert = \`<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">صلى الله</span>
        <span style="display: block;">عليه وآله</span>
      </span>&nbsp;\`;
    } else`;

const replacementHandle = `    if (symbolStr === 'صلى الله عليه وآله وسلم') {
      htmlToInsert = \`${imgTag}&nbsp;\`;
    } else if (symbolStr === 'صلى الله عليه وآله') {
      htmlToInsert = \`<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">صلى الله</span>
        <span style="display: block;">عليه وآله</span>
      </span>&nbsp;\`;
    } else`;

code = code.replace(targetHandle, replacementHandle);

const targetArray = `'ﷺ', 'صلى الله عليه وآله', 'ﷻ'`;
const replacementArray = `'ﷺ', 'صلى الله عليه وآله وسلم', 'صلى الله عليه وآله', 'ﷻ'`;
code = code.replace(targetArray, replacementArray);

const targetBtn = `                  {sym === 'صلى الله عليه وآله' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">صلى الله</span>
                      <span>عليه وآله</span>
                    </span>`;

const replacementBtn = `                  {sym === 'صلى الله عليه وآله وسلم' ? (
                    ${btnImgTag}
                  ) : sym === 'صلى الله عليه وآله' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">صلى الله</span>
                      <span>عليه وآله</span>
                    </span>`;

code = code.replace(targetBtn, replacementBtn);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
