import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const targetHandle = `  const handleInsertSymbol = (symbolStr: string) => {
    execEditorCommand('insertHTML', \`<span>\${symbolStr}</span>\`);
    setShowSymbolModal(false);
  };`;

const replacementHandle = `  const handleInsertSymbol = (symbolStr: string) => {
    let htmlToInsert = \`<span>\${symbolStr}</span>\`;
    
    if (symbolStr === 'صلى الله عليه وآله') {
      htmlToInsert = \`<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">صلى الله</span>
        <span style="display: block;">عليه وآله</span>
      </span>&nbsp;\`;
    } else if (symbolStr === 'رضي الله عنه') {
      htmlToInsert = \`<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">رضي الله</span>
        <span style="display: block;">عنه</span>
      </span>&nbsp;\`;
    } else if (symbolStr === 'رحمه الله') {
      htmlToInsert = \`<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">رحمه</span>
        <span style="display: block;">الله</span>
      </span>&nbsp;\`;
    }

    execEditorCommand('insertHTML', htmlToInsert);
    setShowSymbolModal(false);
  };`;

code = code.replace(targetHandle, replacementHandle);

const targetButtons = `                <button
                  key={idx}
                  onClick={() => handleInsertSymbol(sym)}
                  className={\`p-3 border rounded-xl hover:bg-brand-500 hover:text-white transition font-bold flex items-center justify-center text-center \${sym.length > 5 ? 'text-xs col-span-2' : 'text-base'}\`}
                >
                  {sym}
                </button>`;

const replacementButtons = `                <button
                  key={idx}
                  onClick={() => handleInsertSymbol(sym)}
                  className={\`p-3 border rounded-xl hover:bg-brand-500 hover:text-white transition font-bold flex items-center justify-center text-center \${sym.length > 5 ? 'col-span-2' : ''}\`}
                >
                  {sym === 'صلى الله عليه وآله' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">صلى الله</span>
                      <span>عليه وآله</span>
                    </span>
                  ) : sym === 'رضي الله عنه' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">رضي الله</span>
                      <span>عنه</span>
                    </span>
                  ) : sym === 'رحمه الله' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">رحمه</span>
                      <span>الله</span>
                    </span>
                  ) : (
                    <span className="text-base">{sym}</span>
                  )}
                </button>`;

code = code.replace(targetButtons, replacementButtons);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
