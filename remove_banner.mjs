import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `        {/* Security & Privacy Banner */}
        <div 
          className={\`border rounded-lg p-3.5 flex items-center gap-3 max-w-2xl mx-auto justify-center shadow-xs transition-colors duration-200 \${
            theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
          }\`} 
          id="privacy-banner"
        >
          <Shield className="w-4 h-4 text-brand-500 shrink-0" />
          <p className={\`text-[11px] leading-relaxed font-semibold text-center \${theme === 'dark' ? 'text-stone-300' : 'text-stone-600'}\`}>
            {t.secureBanner}
          </p>
        </div>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, '');
  fs.writeFileSync('src/App.tsx', code);
  console.log("Banner removed.");
} else {
  console.log("Target string not found, trying with regex or manual replace");
}
