import fs from 'fs';

let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const htmlFull = `<span contenteditable="false" style="display: inline-block; position: relative; width: 2.2em; height: 2.4em; vertical-align: -0.8em; margin: 0 0.1em; user-select: none; font-family: 'Amiri', serif; font-weight: bold; color: inherit; line-height: 1; text-align: center;">
  <span style="position: absolute; top: 0; left: 0; right: 0; font-size: 1.2em;">اللّٰه</span>
  <span style="position: absolute; top: 42%; right: 0; width: 50%; font-size: 0.8em; text-align: left; padding-left: 0.1em; box-sizing: border-box;">صلّى</span>
  <span style="position: absolute; top: 42%; left: 0; width: 50%; font-size: 0.8em; text-align: right; padding-right: 0.1em; box-sizing: border-box;">عليه</span>
  <span style="position: absolute; top: 75%; right: 0; width: 50%; font-size: 0.8em; text-align: left; padding-left: 0.1em; box-sizing: border-box;">وآله</span>
  <span style="position: absolute; top: 75%; left: 0; width: 50%; font-size: 0.8em; text-align: right; padding-right: 0.1em; box-sizing: border-box;">وسلّم</span>
</span>&nbsp;`;

const htmlShort = `<span contenteditable="false" style="display: inline-block; position: relative; width: 2.2em; height: 2.2em; vertical-align: -0.8em; margin: 0 0.1em; user-select: none; font-family: 'Amiri', serif; font-weight: bold; color: inherit; line-height: 1; text-align: center;">
  <span style="position: absolute; top: 0; left: 0; right: 0; font-size: 1.2em;">اللّٰه</span>
  <span style="position: absolute; top: 46%; right: 0; width: 50%; font-size: 0.8em; text-align: left; padding-left: 0.1em; box-sizing: border-box;">صلّى</span>
  <span style="position: absolute; top: 46%; left: 0; width: 50%; font-size: 0.8em; text-align: right; padding-right: 0.1em; box-sizing: border-box;">عليه</span>
  <span style="position: absolute; top: 80%; left: 0; right: 0; font-size: 0.8em;">وآله</span>
</span>&nbsp;`;

// Replace handle logic
code = code.replace(
  /    if \(symbolStr === 'صلى الله عليه وآله وسلم'\) \{[\s\S]*?\} else if \(symbolStr === 'صلى الله عليه وآله'\) \{[\s\S]*?\} else/,
  `    if (symbolStr === 'صلى الله عليه وآله وسلم') {
      htmlToInsert = \`${htmlFull}\`;
    } else if (symbolStr === 'صلى الله عليه وآله') {
      htmlToInsert = \`${htmlShort}\`;
    } else`
);

// We also need to update the button display to use similar inline markup so they look identical.
// We can use the same markup without contenteditable="false".

const btnFull = htmlFull.replace('contenteditable="false" ', '').replace('&nbsp;', '');
const btnShort = htmlShort.replace('contenteditable="false" ', '').replace('&nbsp;', '');

code = code.replace(
  /                  \{sym === 'صلى الله عليه وآله وسلم' \? \([\s\S]*?                  \) : sym === 'صلى الله عليه وآله' \? \([\s\S]*?                  \) : sym === 'رضي الله عنه' \? \(/,
  `                  {sym === 'صلى الله عليه وآله وسلم' ? (
                    <div className="scale-[1.5] flex items-center justify-center transform origin-center text-black" dangerouslySetInnerHTML={{ __html: \`${btnFull}\` }} />
                  ) : sym === 'صلى الله عليه وآله' ? (
                    <div className="scale-[1.5] flex items-center justify-center transform origin-center text-black" dangerouslySetInnerHTML={{ __html: \`${btnShort}\` }} />
                  ) : sym === 'رضي الله عنه' ? (`
);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
