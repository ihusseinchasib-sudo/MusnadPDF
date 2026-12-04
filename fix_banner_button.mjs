import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `                <div className="w-full sm:w-auto flex justify-end shrink-0">
                  <div className="w-full sm:w-auto px-5 py-2.5 bg-brand-500 group-hover:bg-brand-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2">
                    <span>{lang === 'ar' ? 'إنشاء ملف PDF الآن' : 'Create PDF Now'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </div>
                </div>`;

const replaceStr = `                <div className="w-full sm:w-auto flex justify-end shrink-0">
                  <div className="w-full sm:w-auto px-5 py-2.5 bg-brand-500 group-hover:bg-brand-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2">
                    <span>{lang === 'ar' ? 'إنشاء ملف PDF الآن' : 'Create PDF Now'}</span>
                    <ArrowRight className={\`w-4 h-4 shrink-0 \${isRtl ? '' : 'rotate-180'}\`} />
                  </div>
                </div>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed banner button icon');
} else {
  console.log('Target string not found');
}
