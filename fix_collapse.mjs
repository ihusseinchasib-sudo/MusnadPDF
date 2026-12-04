import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const collapseBtnOld = `          {/* Collapse Toolbar Button */}
          <div className="flex justify-center -mb-2 z-10 relative">
            <button 
              onClick={() => setIsToolbarCollapsed(!isToolbarCollapsed)}
              className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full p-1 shadow-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition"
              title={isToolbarCollapsed ? 'Show Toolbar' : 'Hide Toolbar'}
            >
              {isToolbarCollapsed ? <ChevronDown className="w-4 h-4 text-stone-500" /> : <ChevronUp className="w-4 h-4 text-stone-500" />}
            </button>
          </div>`;

const collapseBtnNew = `          {/* Collapse Toolbar Button */}
          <div className={\`flex \${isRtl ? 'justify-start' : 'justify-end'} -mb-2 z-10 relative px-4\`}>
            <button 
              onClick={() => setIsToolbarCollapsed(!isToolbarCollapsed)}
              className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full p-1 shadow-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition"
              title={isToolbarCollapsed ? 'Show Toolbar' : 'Hide Toolbar'}
            >
              {isToolbarCollapsed ? <ChevronDown className="w-4 h-4 text-stone-500" /> : <ChevronUp className="w-4 h-4 text-stone-500" />}
            </button>
          </div>`;

if (code.includes(collapseBtnOld)) {
  code = code.replace(collapseBtnOld, collapseBtnNew);
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log("Successfully replaced collapse button");
} else {
  console.log("Not found collapse button");
}
