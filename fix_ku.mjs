import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const kuTranslations = `
  ku: {
    title: 'Hudhud MusnadPDF',
    slogan: 'لە لایەن ستۆدیۆی هودھود الاسلامی',
    subtitle: 'ئامرازێک هەڵبژێرە بۆ دەستپێکردنی کار:',
    secureBanner: 'هەموو فایلەکان بە تەواوی لەسەر وێبگەڕەکەت چارەسەر دەکرێن. ئێمە هیچ کات فایلەکانت بۆ هیچ سێرڤەرێک بار ناکەین، بۆ دڵنیابوون لە تایبەتمەندی و ئاسایشی تەواو.',
    featureSecure: 'پڕۆسەی سەداسەد پارێزراو و ناوخۆیی',
    featureNoCloud: 'هیچ فایلێک بۆ هەور (کلاود) بار ناکرێت',
    
    // Tools
    createPdfTitle: 'دروستکردنی فایلی PDF',
    createPdfDesc: 'دەستکاریکەرێکی شێوە Word ی کارلێکەر بە قەبارە ستانداردەکان و فۆنتە فرە زمانەکان.',
    mergeTitle: 'تێکەڵکردنی فایلەکانی PDF',
    mergeDesc: 'چەند فایلێکی PDF تێکەڵ بکە بۆ یەک دۆکیومێنتی ڕێکخراو بەو ڕیزبەندییەی کە دەتەوێت.',
    splitTitle: 'دابەشکردنی فایلی PDF',
    splitDesc: 'یەک دۆکیومێنتی PDF دابەش بکە بۆ چەند فایلێکی جیاواز بە بژاردەی دابەشکردنی یەکسان یان دیاریکراو.',
    compressTitle: 'پەستاندنی فایلی PDF',
    compressDesc: 'قەبارەی فایلی PDF کەت بە شێوەیەکی کاریگەر و ناوخۆیی کەم بکەرەوە لەکاتێکدا کوالیتی دەپارێزێت.',
    decompressTitle: 'لابردنی پەستانی فایلی PDF',
    decompressDesc: 'پێکهاتەی فایلەکان دەدۆزێتەوە بۆ لابردنی پەستانی خشتەکان بۆ باشترین گونجان.',
    numberingTitle: 'ژمارەدانانی لاپەڕە',
    numberingDesc: 'ژمارەی یەک لەدوای یەک بۆ هەموو لاپەڕەکان زیاد بکە بە فۆرمات و شوێنی دڵخواز.',
    removeNumberingTitle: 'لابردنی ژمارە',
    removeNumberingDesc: 'بە خاوێنی ژمارەی لاپەڕەکان لابدە یان لاپەڕەی دیاریکراو هەڵبژێرە بۆ سڕینەوەیان.',
    convertToPdfTitle: 'گۆڕینی فایل بۆ PDF',
    convertToPdfDesc: 'پەڕتووکی ئەلکترۆنی، دەقی سادە، HTML یان خشتەکان بگۆڕە بۆ فایلی PDF.',
    convertFromPdfTitle: 'گۆڕینی PDF بۆ جۆری تر',
    convertFromPdfDesc: 'دەق دەربهێنە و فایلی PDF بگۆڕە بۆ DOCX، TXT، HTML و زیاتر بەبێ لەدەستدانی زانیاری.',
    reorderTitle: 'ڕێکخستنەوەی لاپەڕەکانی PDF',
    reorderDesc: 'لاپەڕەکانی PDF ڕێکبخەرەوە بە بەکارهێنانی ڕاکێشان و دانان (Drag and drop) یان دیاریکردنی دەستی.',
    removePagesTitle: 'سڕینەوەی لاپەڕەی PDF',
    removePagesDesc: 'لاپەڕەی دیاریکراو هەڵبژێرە و بۆ هەمیشە بیسڕەوە لەگەڵ بینینی پێشوەختەی لاپەڕەکان.',
    signatureTitle: 'زیادکردنی واژۆ بۆ PDF',
    signatureDesc: 'بە دەستی واژۆ بکە، شوێن و قەبارەی ڕێکبخە لەسەر هەر لاپەڕەیەک.',
    watermarkTitle: 'نیشانەی ئاوی PDF (Watermark)',
    watermarkDesc: 'دەق یان وێنە وەکو نیشانەی ئاوی زیاد بکە لەگەڵ ڕێکخستنی ڕوونی (Opacity).',
    imageToPdfTitle: 'گۆڕینی وێنە بۆ PDF',
    imageToPdfDesc: 'وێنەکانت بگۆڕە بۆ PDF بە کوالیتی بەرز.',
    pdfToImageTitle: 'گۆڕینی PDF بۆ وێنە',
    pdfToImageDesc: 'لاپەڕەکانی فایلی PDF دەربهێنە وەکو وێنەی جیاواز (JPEG/PNG).',
    protectTitle: 'پاراستنی فایلی PDF',
    protectDesc: 'فایلەکەت بپارێزە بە دانانی تێپەڕوشە (Password).',
    unlockTitle: 'کردنەوەی فایلی PDF',
    unlockDesc: 'تێپەڕوشەی فایلەکان لابدە و سنوردارکردنەکانی چاپکردن و دەستکاریکردن بسڕەوە.',
    repairTitle: 'چاککردنەوەی فایلی PDF',
    repairDesc: 'فایلە تێکچووەکانی PDF چاک بکەرەوە و لاپەڕەکان بگەڕێنەوە.',
    destructTitle: 'لەناوبردنی فایلی سەرەکی',
    destructDesc: 'فایلی سەرەکی بسڕەوە و لەناوی بەرە بۆ ئەوەی هەرگیز نەگەڕێتەوە.',
    editPdfTitle: 'دەستکاریکردنی فایلی PDF',
    editPdfDesc: 'دەستکاری دەقەکان بکە، وێنە زیاد بکە و وێنەکێشانی دەستی ئەنجام بدە.',
    detectModificationTitle: 'دۆزینەوەی گۆڕانکاری',
    detectModificationDesc: 'دۆزینەوەی دەستکاریکردن و گۆڕانکاری لە فایلی PDF دا.',
    
    // Tools UI
    searchPlaceholder: 'گەڕان بۆ ئامرازەکان...',
    allTools: 'هەموو ئامرازەکان',
    fileCategory: 'فایل',
    editCategory: 'دەستکاریکردن',
    securityCategory: 'ئاسایش',
    favoritesButton: 'ئامرازە دڵخوازەکان',
    
    // Settings
    settings: 'ڕێکخستنەکان',
    languageLabel: 'زمان (Language)',
    themeLabel: 'ڕووکار (Theme)',
  },
`;

if (!code.includes('ku: {') && !code.includes('slogan: \'لە لایەن')) {
  code = code.replace(
    /const TRANSLATIONS = \{/,
    `const TRANSLATIONS = {\n${kuTranslations}`
  );
  fs.writeFileSync('src/App.tsx', code);
  console.log('Added Kurdish translations');
} else {
  console.log('Kurdish translations already exist');
}
