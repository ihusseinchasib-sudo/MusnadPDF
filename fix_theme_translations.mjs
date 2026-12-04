import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Add themeAuto
code = code.replace(/themeDay: 'الوضع النهاري',/g, "themeAuto: 'تلقائي',\n    themeDay: 'الوضع النهاري',");
code = code.replace(/themeDay: 'Light Mode',/g, "themeAuto: 'Auto',\n    themeDay: 'Light Mode',");
code = code.replace(/themeDay: 'حالت روز',/g, "themeAuto: 'خودکار',\n    themeDay: 'حالت روز',");
// Update ku theme translations in case they are missing them? wait, I didn't add themeDay to ku!
// Let's add them to ku if not there.
if (!code.includes("themeAuto: 'خۆکار',") && code.includes('ku: {')) {
  code = code.replace(/themeLabel: 'ڕووکار \(Theme\)',/g, "themeLabel: 'ڕووکار (Theme)',\n    themeDay: 'ڕووناک',\n    themeNight: 'تاریک',\n    themeAuto: 'خۆکار',");
}

fs.writeFileSync('src/App.tsx', code);
console.log('Added themeAuto translations');
