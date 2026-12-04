import React, { useState, useEffect, useRef } from 'react';
import { HelpCircle, X, CheckCircle2, ArrowRight, Sparkles, ShieldCheck, BookOpen, ChevronRight, ChevronLeft, ChevronDown, Check, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface ToolGuideInfo {
  id: string;
  title: { ar: string; en: string; fa: string };
  summary: { ar: string; en: string; fa: string };
  steps: {
    ar: string[];
    en: string[];
    fa: string[];
  };
  tip?: { ar: string; en: string; fa: string };
}

export const TOOL_GUIDES_DATA: Record<string, ToolGuideInfo> = {
  create_pdf: {
    id: 'create_pdf',
    title: { ar: 'إنشاء ملف PDF', en: 'Create PDF Document', fa: 'ایجاد سند PDF' },
    summary: { 
      ar: 'أداة متكاملة تسمح لك بكتابة وتنسيق وتصميم مستندات PDF جديدة وتصديرها مباشرة.', 
      en: 'A tool that allows you to create, format, design, and export new PDF documents directly.', 
      fa: 'ابزاری کامل برای نوشتن، قالب‌بندی و طراحی اسناد جدید PDF و خروجی مستقیم.' 
    },
    steps: {
      ar: [
        'قم بفتح محرر مستندات PDF التفاعلي بالضغط على زر الأداة لبدء إنشاء صياغة جديدة مخصصة بالكامل وفق متطلباتك مع اختيار قالب ورقة العمل المناسب لجهازك.',
        'حدد أبعاد الصفحة الأساسية مثل مقاس الورقة القياسي A4 أو الخطوط المفضلة مع ضبط الهوامش والاتجاه وتحديد نمط الكتابة الرئيسي قبل البدء بكتابة المحتوى المطلوب.',
        'استخدم شريط أدوات التنسيق المتقدم لتعديل حجم النصوص وألوان الخطوط ومحاذاة الفقرات وإدراج العناوين الرئيسية والفرعية لإضفاء مظهر مهني وجذاب على المستند.',
        'قم بإدراج الجداول المنظمة والرموز التعبيرية الإسلامية أو الصور التوضيحية لتدعيم المحتوى النصي وجعله أكثر إفادة ووضوحاً للمستفيدين والقراء بكل يسر.',
        'بعد إنهاء صياغة وتنسيق محتوى المستند، اضغط على زر التصدير لتحميل ملف PDF النهائي وحفظه مباشرة في جهازك.'
      ],
      en: [
        'Click "Open Editor Tool" to launch the document creation studio.',
        'Type your content, format headings, tables, images, and layout.',
        'Save and export your completed document directly as a PDF file.'
      ],
      fa: [
        'روی دکمه "باز کردن ویرایشگر" کلیک کنید.',
        'متن، عناوین، جداول و تصاویر خود را تنظیم و قالب‌بندی کنید.',
        'سند را ذخیره کرده و به عنوان فایل PDF دانلود کنید.'
      ]
    },
    tip: {
      ar: 'يمكنك استخدام خيارات التنسيق السريع لضبط الخطوط والهوامش قبل التصدير.',
      en: 'Use quick format options to adjust fonts and page margins before export.',
      fa: 'قبل از خروجی می‌توانید از تنظیمات سریع فونت و حاشیه‌ها استفاده کنید.'
    }
  },
  merge: {
    id: 'merge',
    title: { ar: 'دمج ملفات PDF', en: 'Merge PDF Files', fa: 'ادغام فایل‌های PDF' },
    summary: { 
      ar: 'تجميع ملفين أو أكثر من ملفات الـ PDF في مستند واحد مرتب حسب رغبتك.', 
      en: 'Combine two or more PDF files into a single document in any custom order.', 
      fa: 'ترکیب دو یا چند فایل PDF در یک سند واحد به ترتیب دلخواه.' 
    },
    steps: {
      ar: [
        'اختر ملفات PDF المراد دمجها من خلال سحبها وإفلاتها مباشرة في منطقة الرفع أو بالضغط على زر الاستعراض لاختيار ملفين أو أكثر من جهازك بأمان.',
        'انتظر لحظات حتى تكتمل عملية قراءة وترتيب الملفات داخل النظام مع إمكانية استعراض أسماء المستندات والتأكد من سلامة كافتها قبل الانتقال للمرحلة التالية.',
        'قم بإعادة ترتيب تسلسل الملفات بسهولة وسلاسة باستخدام خاصية السحب والإفلات أو أسهم التوجيه للوصول إلى الترتيب النهائي الصحيح المطلوب للمستند المدمج.',
        'اضغط على زر دمج الملفات ليبدأ النظام في تجميع كافة صفحات المستندات المحددة ضمن ملف واحد متصل وبنية برمجية موحدة ودقيقة.',
        'بمجرد انتهاء عملية التجميع بنجاح، سيظهر لك زر تحميل المستند النهائي وزر المشاركة المباشرة لحفظ الملف الجديد أو إرساله فوراً لمن تريد.'
      ],
      en: [
        'Drag and drop your PDF files or click the upload box to browse files.',
        'Reorder files using drag-and-drop or order arrows to match your sequence.',
        'Click "Merge Files" to process and preview or download the merged PDF.'
      ],
      fa: [
        'فایل‌های PDF را بکشید و رها کنید یا روی منطقه بارگذاری کلیک کنید.',
        'فایل‌ها را با کشیدن یا فلش‌ها به ترتیب دلخواه جابه‌جا کنید.',
        'روی "ادغام فایل‌ها" کلیک کنید و فایل ادغام‌شده را دانلود کنید.'
      ]
    },
    tip: {
      ar: 'يمكنك إدراج حتى 25 ملفاً في المرة الواحدة وتغيير اسم الناتج بسهولة.',
      en: 'You can combine up to 25 files at once and customize the merged output name.',
      fa: 'می‌توانید تا ۲۵ فایل را همزمان ادغام کرده و نام خروجی را تغییر دهید.'
    }
  },
  split: {
    id: 'split',
    title: { ar: 'تقسيم ملف PDF', en: 'Split PDF File', fa: 'تفکیک فایل PDF' },
    summary: { 
      ar: 'فصل وتجزئة صفحات ملف الـ PDF إلى مستندات متعددة بشكل مرن وسريع.', 
      en: 'Extract specific pages or break a PDF into separate smaller documents.', 
      fa: 'استخراج صفحات خاص یا تقسیم یک فایل PDF به چند سند مجزا.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في تجزئته أو استخراج صفحات معينة منه بالضغط على منطقة رفع الملفات أو سحبه وإفلاته داخل الواجهة.',
        'حدد نطاق الصفحات المطلوب استخراجها بدقة مثل من صفحة 1 إلى 5 أو اختر خيار فصل كل صفحة في مستند مستقل حسب الحاجة.',
        'راجع شريط المعاينة السريعة للتأكد من اختيار الأرقام الصحيحة للصفحات المراد فصلها وتجنب استبعاد أي صفحات مهمة عن طريق الخطأ.',
        'انقر على زر تقسيم ملف PDF ليبدأ النظام المحلي بفصل الصفحات وتوليد مستند جديد يحتوي فقط على المحتوى الذي قمت بتحديده.',
        'قم بتنزيل المستند الناتج فوراً بضغطة زر واحدة أو مشاركته مع الآخرين عبر الرابط المباشر مع الحفاظ الكامل على خصوصية بياناتك.'
      ],
      en: [
        'Select the PDF file you wish to split from your device.',
        'Specify page ranges (e.g. 1-5, 8) or choose to split every page into individual files.',
        'Click "Split File" and download your extracted files.'
      ],
      fa: [
        'فایل PDF مورد نظر برای تفکیک را انتخاب کنید.',
        'بازه صفحات (مثلا ۱-۵، ۸) یا تفکیک تک تک صفحات را مشخص کنید.',
        'روی "تفکیک فایل" کلیک کرده و فایل‌های جداشده را دریافت کنید.'
      ]
    },
    tip: {
      ar: 'تتيح لك معاينة الصفحات اختيار الأرقام بسهولة ووضوح.',
      en: 'The built-in page preview helps you select page numbers easily.',
      fa: 'پیش‌نمایش صفحات به شما کمک می‌کند شماره صفحات را دقیق انتخاب کنید.'
    }
  },
  compress: {
    id: 'compress',
    title: { ar: 'ضغط ملف PDF', en: 'Compress PDF File', fa: 'فشرده‌سازی فایل PDF' },
    summary: { 
      ar: 'تقليل حجم ملف الـ PDF مع الحفاظ على جودة المستند والنصوص والصور.', 
      en: 'Reduce PDF file size significantly while preserving text and image quality.', 
      fa: 'کاهش حجم فایل PDF با حفظ کیفیت متن و تصاویر.' 
    },
    steps: {
      ar: [
        'اختر ملف PDF ذو الحجم الكبير الذي ترغب في تقليل حجمه لتسهيل مشاركته وإرساله عبر البريد الإلكتروني أو تطبيقات المراسلة المختلفة.',
        'حدد مستوى الضغط المناسب من بين الخيارات المتاحة كالضغط الموصى به للموازنة بين الجودة والحجم أو الضغط الأقصى للحصول على أصغر حجم ممكن.',
        'انتظر ثوانٍ معدودة بينما تقوم الأداة بتحسين هيكل المستند وضغط الصور والخطوط المضمنة داخله مع الحفاظ على مقروئية النصوص.',
        'ستظهر لك شاشة النتيجة مبينة نسبة التوفير في حجم الملف الجديد مقارنة بالحجم الأصلي مع إحصائيات دقيقة عن حجم المستند.',
        'اضغط على زر التحميل لحفظ الملف المضغوط على جهازك فوراً أو انقر على زر المشاركة لإرساله بسهولة إلى أي تطبيق آخر.'
      ],
      en: [
        'Upload the PDF file you want to compress.',
        'Select your preferred compression ratio (Recommended, High, or Light).',
        'Click "Compress File" and download the optimized smaller file.'
      ],
      fa: [
        'فایل PDF مورد نظر برای فشرده‌سازی را بارگذاری کنید.',
        'سطح فشرده‌سازی را انتخاب کنید (توصیه‌شده، بالا، یا سبک).',
        'روی "فشرده‌سازی" کلیک کرده و نسخه بهینه‌شده را دانلود کنید.'
      ]
    },
    tip: {
      ar: 'يوازن الضغط الموصى به بين تقليل حجم الصور المضمنة والحفاظ على وضوح الخطوط والنصوص، وتختلف نسبة التوفير الفعلية بحسب بنية الملف ومحتواه.',
      en: 'Recommended compression balances image optimization with crisp text readability; actual size savings depend on embedded images and document structure.',
      fa: 'فشرده‌سازی توصیه‌شده بین کاهش حجم تصاویر و وضوح متن تعادل برقرار می‌کند و میزان کاهش به ساختار فایل بستگی دارد.'
    }
  },
  decompress: {
    id: 'decompress',
    title: { ar: 'فك ضغط واستخراج PDF', en: 'Decompress & Extract PDF', fa: 'خارج‌سازی از فشرده‌سازی PDF' },
    summary: { 
      ar: 'فك التشفير الهيكلي والضغط الداخلي لمستندات PDF لاستعادة بنيتها الأساسية.', 
      en: 'Decompress stream structures and internal encoding to restore baseline layout.', 
      fa: 'باز کردن ساختار متراکم فایل‌های PDF برای استخراج اطلاعات اصلی.' 
    },
    steps: {
      ar: [
        'قم باختيار ملف PDF المضغوط أو الذي يحتوي على ترميز داخلي مكثف وترغب في فك ضغطه واستعادة بنيته البرمجية الأساسية.',
        'انتظر لحظات قليلة حتى يقوم النظام بتحليل هيكل المستند الداخلي وقراءة كتل البيانات المشفرة لفك تدفقاتها بنجاح وسلاسة.',
        'راجع تفاصيل المعالجة الموضحة على الشاشة للاطلاع على أحجام البيانات واستجابة الأداة للتأكد من اكتمال استخراج جميع البنيات.',
        'اضغط على زر تنفيذ فك الضغط لإعادة بناء كافة عناصر الملف ومقاطعه غير المضغوطة واسترجاعها.',
        'احفظ المستند المستخرج الجديد على جهازك مباشرة باستخدام زر التحميل المتاح أو شارك الرابط بسهولة عبر الخيارات المتاحة.'
      ],
      en: [
        'Select the internally compressed or stream-encoded PDF file.',
        'Click "Decompress & Extract" to run local stream decompression.',
        'Download the decompressed file along with size analysis.'
      ],
      fa: [
        'فایل PDF متراکم یا کدگذاری‌شده را انتخاب کنید.',
        'روی "خارج‌سازی از فشرده‌سازی" کلیک کنید.',
        'فایل استخراج‌شده را دانلود کنید.'
      ]
    }
  },
  numbering: {
    id: 'numbering',
    title: { ar: 'إضافة ترقيم الصفحات', en: 'Add Page Numbers', fa: 'افزودن شماره صفحه' },
    summary: { 
      ar: 'إضافة أرقام تسلسلية أنيقة لصفحات الـ PDF مع التحكم في الموقع والخط.', 
      en: 'Insert clear page numbers into your PDF with custom styling, font, and positioning.', 
      fa: 'افزودن شماره صفحات با قابلیت تنظیم فونت، اندازه و موقعیت قرارگیری.' 
    },
    steps: {
      ar: [
        'ارفع مستند PDF الذي يفتقر إلى أرقام الصفحات وترغب في إدراج أرقام تسلسلية واضحة وأنيقة في ترويسته أو تذييله.',
        'اختر موضع ظهور الرقم في الصفحة كأعلى اليمين أو أسفل المنتصف وحدد نمط الترقيم المفضل مثل الأرقام العربية أو اللاتينية.',
        'قم بتعديل نوع الخط وحجمه ولونه ليتناسب تماماً مع المظهر العام لمستندك مع إمكانية استثناء صفحة الغلاف الأولى من الترقيم.',
        'اضغط على زر تطبيق الترقيم ليقوم النظام المحلي بطباعة الأرقام بشكل آلي ومتناسق على كافة صفحات المستند في ثوانٍ.',
        'حمل المستند المرقّم النهائي فوراً بعد معاينته أو قم بمشاركته مباشرة عبر زر المشاركة السريعة المتاح بجانب زر التنزيل.'
      ],
      en: [
        'Upload the PDF document requiring page numbering.',
        'Choose number position (Top/Bottom, Left/Center/Right), font, and format.',
        'Click "Apply Page Numbers" and download your numbered PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کنید.',
        'موقعیت شماره (بالا/پایین، چپ/وسط/راست) و سبک فونت را انتخاب کنید.',
        'روی "اعمال شماره‌گذاری" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  remove_numbering: {
    id: 'remove_numbering',
    title: { ar: 'إزالة ترقيم الصفحات', en: 'Remove Page Numbers', fa: 'حذف شماره صفحه' },
    summary: { 
      ar: 'مسح الترقيم والأرقام القديمة المطبوعة على أطراف صفحات الـ PDF.', 
      en: 'Clean up and obfuscate existing page numbers printed on PDF headers or footers.', 
      fa: 'پاکسازی شماره صفحات قدیمی از هدر یا فوتر فایل PDF.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي يحتوي على أرقام صفحات قديمة أو غير مرغوب فيها وترغب في إزالتها وتنظيف حواف الصفحات.',
        'حدد منطقة أرقام الصفحات سواء في أعلى الصفحة أو أسفلها مع تعديل أبعاد مربع الإزالة ليشمل كافة الأرقام القديمة.',
        'تأكد عبر شريط المعاينة البصرية من أن التحديد يغطي موقع الترقيم بدقة دون إخفاء أي نصوص مهمة من المستند الأصلي.',
        'انقر على زر إزالة الترقيم ليبدأ النظام في تنظيف حواف المستند وتغطية الأرقام القديمة بلون خلفية الصفحة بشكل ناعم.',
        'احفظ النسخة المنظفة على جهازك بالنقر على زر التحميل المباشر أو استخدم زر المشاركة للوصول إلى خيارات المشاركة المختلفة.'
      ],
      en: [
        'Upload the PDF containing unwanted page numbers.',
        'Select the target header/footer area to remove numbering.',
        'Click "Remove Numbering" and save the clean PDF.'
      ],
      fa: [
        'فایل PDF دارای شماره صفحه را بارگذاری کنید.',
        'محدوده فوتر/هدر دارای شماره را انتخاب کنید.',
        'روی "حذف شماره‌ها" کلیک کرده و فایل پاکسازی‌شده را دانلود کنید.'
      ]
    }
  },
  convert_to_pdf: {
    id: 'convert_to_pdf',
    title: { ar: 'تحويل إلى PDF', en: 'Convert to PDF', fa: 'تبدیل به PDF' },
    summary: { 
      ar: 'تحويل المستندات النصية والصور والدفاتر إلى صيغة PDF قياسية.', 
      en: 'Convert various text documents, web formats, and images into clean PDF files.', 
      fa: 'تبدیل انواع اسناد متنی و عکس‌ها به فایل PDF استاندارد.' 
    },
    steps: {
      ar: [
        'قم برفع الملفات النصية أو مستندات Word أو الصور التي ترغب في تحويلها وإعادة صياغتها إلى ملف PDF قياسي واحترافي.',
        'اضبط إعدادات الهوامش واتجاه الصفحات وعرض المستند بما يتناسب مع نوع وحجم المحتوى المراد تحويله لضمان ظهور متناسق.',
        'انتظر ثوانٍ معدودة حتى تكتمل عملية المعالجة المحلية وتحويل التنسيقات والجداول والصور إلى هيكل ملف PDF دقيق ومحمي.',
        'راجع شاشة النتيجة للتأكد من مطابقة الملف المحول لتوقعاتك وجودة خطوطه وتنسيق صوره قبل الاعتماد النهائي للعملية.',
        'حمل مستند PDF الجديد بنقرة واحدة أو استخدم زر المشاركة المباشر لإرسال رابط الملف فوراً لأي منصة أو تطبيق.'
      ],
      en: [
        'Upload the text file or document you want to convert.',
        'Adjust page orientation and margin settings if needed.',
        'Click "Convert to PDF" and download the generated file.'
      ],
      fa: [
        'فایل متنی یا سند مورد نظر را بارگذاری کنید.',
        'تنظیمات حاشیه و جهت صفحه را در صورت نیاز تغییر دهید.',
        'روی "تبدیل به PDF" کلیک کرده و فایل نهایی را دریافت کنید.'
      ]
    }
  },
  convert_from_pdf: {
    id: 'convert_from_pdf',
    title: { ar: 'تحويل من PDF', en: 'Convert from PDF', fa: 'تبدیل از PDF' },
    summary: { 
      ar: 'تحويل مستندات الـ PDF واستخراج نصوصها وصورها لصيغ قابلة للتعديل.', 
      en: 'Export PDF content into editable formats, plain text, or standalone images.', 
      fa: 'استخراج متن و محتوای فایل PDF به فرمت‌های قابل ویرایش.' 
    },
    steps: {
      ar: [
        'ارفع ملف PDF الذي ترغب في استخراج محتواه النصي أو تحويله إلى صيغ قابلة للتعديل أو استخراج صوره بجودة عالية.',
        'حدد صيغة المخرجات المطلوبة مثل استخراج النصوص القابلة للنسخ أو استخراج كافة الصور الداخلية أو تحويل الصفحات لصور.',
        'انتظر لحظات بينما يقوم المحرك المحلي بتحليل الطبقات النصية والصورية داخل ملف الـ PDF وتنسيقها بشكل مستقل.',
        'قم بمراجعة المحتوى المستخرج وتأكد من اكتمال كافة النصوص والصور المراد الحصول عليها بسهولة.',
        'اضغط على زر التحميل لتنزيل الملفات الناتجة أو شارك الرابط المباشر مع أصدقائك أو زملائك في العمل بنقرة واحدة.'
      ],
      en: [
        'Choose the PDF document you want to extract or convert.',
        'Select your target output format (HD Images, Text, etc.).',
        'Click "Start Conversion" to download converted files.'
      ],
      fa: [
        'فایل PDF را انتخاب کنید.',
        'فرمت خروجی مورد نظر (تصویر با کیفیت، متن و...) را مشخص کنید.',
        'روی "شروع تبدیل" کلیک کرده و خروجی را دانلود کنید.'
      ]
    }
  },
  reorder: {
    id: 'reorder',
    title: { ar: 'إعادة ترتيب الصفحات', en: 'Reorder PDF Pages', fa: 'مرتب‌سازی صفحات PDF' },
    summary: { 
      ar: 'تغيير تسلسل صفحات مستند PDF وتدويرها أو تنظيمها بسهولة بالسحب والإفلات.', 
      en: 'Rearrange PDF page sequence visually using interactive drag and drop.', 
      fa: 'تغییر ترتیب صفحات PDF به صورت بصری با کشیدن و رها کردن.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في تغيير ترتيب صفحاته أو إعادة تنظيم تسلسله بالضغط على منطقة الرفع أو السحب.',
        'ستظهر لك معاينة مصغرة لجميع صفحات المستند قم بسحب وإفلات أي صفحة لنقلها إلى موقعها الجديد المفضل بمرونة.',
        'يمكنك أيضاً حذف بعض الصفحات المكررة أو تدوير الاتجاه للصفحات المقلوبة مباشرة أثناء عملية إعادة الترتيب.',
        'بعد الانتهاء من ضبط التسلسل المطلوب اضغط على زر حفظ الترتيب الجديد ليقوم النظام بتوليد ملف PDF محدث.',
        'حمل المستند المرتب الجديد فوراً على جهازك أو انقر على زر المشاركة بجانب التحميل لإرسال الملف بسرعة لأي تطبيق.'
      ],
      en: [
        'Upload your PDF to view visual thumbnails of all pages.',
        'Drag and drop page thumbnails to rearrange their order.',
        'Click "Save New Order" to download the updated PDF.'
      ],
      fa: [
        'فایل PDF را انتخاب کنید تا پیش‌نمایش صفحات نمایش داده شود.',
        'تصویر بندانگشتی صفحات را بکشید و رها کنید تا ترتیب آن‌ها تغییر کند.',
        'روی "ذخیره ترتیب جدید" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  remove_pages: {
    id: 'remove_pages',
    title: { ar: 'حذف صفحات من PDF', en: 'Remove PDF Pages', fa: 'حذف صفحات از PDF' },
    summary: { 
      ar: 'إزالة الصفحات غير المرغوب فيها من مستند الـ PDF واستخراج باقي المستند.', 
      en: 'Delete unwanted or blank pages from a PDF document effortlessly.', 
      fa: 'حذف صفحات اضافی یا خالی از سند PDF به سادگی.' 
    },
    steps: {
      ar: [
        'رفع مستند PDF الذي يحتوي على صفحات زائدة أو فارغة وترغب في حذفها للحصول على ملف مختصر ونظيف تماماً.',
        'استعرض كافة مصغرات الصفحات المترابطة داخل واجهة الأداة ثم انقر فوق الصفحات المراد استبعادها لتمييزها وتحديدها بوضوح وشكل مرئي.',
        'تأكد من اختيارك الدقيق للصفحات المراد حذفها لتجنب إزالة أي صفحة تحتوي على معلومات هامة أو بيانات أساسية.',
        'اضغط على زر حذف الصفحات المحددة ليبدأ النظام في إعادة تجميع باقي الصفحات وتشكيل ملف PDF جديد بدون الصفحات المحذوفة.',
        'قم بتحميل المستند المعدل مباشرة أو استخدم زر المشاركة الفوري لنقل رابط الملف بسهولة وأمان تام.'
      ],
      en: [
        'Upload your PDF to render page thumbnails automatically.',
        'Click on the specific pages you wish to delete to highlight them.',
        'Click "Delete Selected Pages" and download the remaining PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کنید تا صفحات نمایش داده شوند.',
        'روی صفحاتی که می‌خواهید حذف شوند کلیک کنید.',
        'روی "حذف صفحات انتخاب‌شده" کلیک کرده و فایل جدید را دانلود کنید.'
      ]
    }
  },
  signature: {
    id: 'signature',
    title: { ar: 'إضافة توقيع على PDF', en: 'Sign PDF Document', fa: 'امضای سند PDF' },
    summary: { 
      ar: 'توقيع المستندات إلكترونياً إما بالرسم المباشر أو كتابة الاسم أو رفع صورة التوقيع.', 
      en: 'Add digital or hand-drawn signatures to any page in your PDF document.', 
      fa: 'افزودن امضای دیجیتال یا دستی به صفحات سند PDF.' 
    },
    steps: {
      ar: [
        'ارفع المستند الذي يحتاج إلى توقيع رسمي أو إضافة مصادقة خطية على أي من صفحاته بسهولة وأمان محلي.',
        'اختر طريقة التوقيع المناسبة إما بالرسم المباشر باستخدام اللمس أو الفأرة أو كتابة التوقيع كنص أو رفع صورة توقيعك.',
        'قم بوضع التوقيع في المكان المخصص على الصفحة مع ضبط حجمه وتعديل لونه وشفافيته ليتطابق مع مظهر المستند.',
        'اضغط على زر اعتماد التوقيع لدمج التوقيع بصورة دائمة داخل طبقات المستند بحيث لا يمكن تعديله أو تزويره.',
        'احفظ المستند الموقّع فوراً بالنقر على زر التنزيل أو شاركه مع الجهة المطلوبة عبر زر المشاركة بجوار زر التحميل.'
      ],
      en: [
        'Upload the PDF and navigate to the target page for signing.',
        'Choose signature method (Draw by hand, Type text, or Upload image).',
        'Place and scale the signature on the page, then click "Apply Signature".'
      ],
      fa: [
        'فایل PDF را بارگذاری کرده و به صفحه مورد نظر بروید.',
        'روش امضا (رسم با دست، تایپ متن، یا تصویر امضا) را انتخاب کنید.',
        'امضا را در محل مناسب قرار داده و "ذخیره امضا" را بزنید.'
      ]
    }
  },
  watermark: {
    id: 'watermark',
    title: { ar: 'إضافة علامة مائية', en: 'Add Watermark', fa: 'افزودن واترمارک' },
    summary: { 
      ar: 'وضع ختم أو نص أو صورة خلفية كعلامة مائية لحماية ملكية مستند الـ PDF.', 
      en: 'Overlay text or logo image watermarks to protect your PDF copyright.', 
      fa: 'افزودن متن یا لوگو به عنوان واترمارک جهت حفظ مالکیت معنوی.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في حمايته من السرقة أو التثبت من ملكيته عن طريق إضافة علامة مائية.',
        'اختر نوع العلامة المائية إما كتابة نص مخصص كاسم مؤسستك أو عبارة سري للغاية أو رفع شعار مصور شفاف.',
        'اضبط درجة الشفافية وزاوية الدوران وموقع العلامة في منتصف الصفحة أو أركانها للحصول على أفضل مظهر حماية.',
        'انقر على زر تطبيق العلامة المائية ليقوم النظام بدمج التوقيع المائي عبر كافة صفحات المستند بسرعة وبدقة.',
        'حمل المستند المحمي الجديد على جهازك فوراً أو انقر على رمز المشاركة بجانب التحميل لإرساله لمن تريد بسهولة.'
      ],
      en: [
        'Upload the PDF document you wish to watermark.',
        'Type watermark text or upload a logo, set opacity and rotation angle.',
        'Click "Apply Watermark" to generate and download the watermarked PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کنید.',
        'متن واترمارک یا تصویر لوگو را وارد کرده و شفافیت و زاویه را تنظیم کنید.',
        'روی "اعمال واترمارک" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  image_to_pdf: {
    id: 'image_to_pdf',
    title: { ar: 'تحويل صور إلى PDF', en: 'Images to PDF', fa: 'تبدیل عکس به PDF' },
    summary: { 
      ar: 'تجميع الصور (JPG, PNG, WebP) وتحويلها إلى ألبوم أو مستند PDF واحد.', 
      en: 'Combine multiple image files into a single structured PDF document.', 
      fa: 'ترکیب چند تصویر در یک فایل PDF واحد.' 
    },
    steps: {
      ar: [
        'حدد صورة واحدة أو مجموعة من الصور بصيغ JPG أو PNG أو WebP من جهازك لجمعها في ملف PDF.',
        'قم بترتيب تسلسل الصور بالسحب والإفلات لتحديد ترتيب ظهور كل صورة كصفحة مستقلة داخل المستند النهائي.',
        'اختر مقاس الصفحات المطلوب كقياس A4 القياسي أو الاحتفاظ بأبعاد الصور الأصلية مع اختيار الاتجاه العمودي أو الأفقي.',
        'اضغط على زر تحويل الصور لتجميع الصور وتنسيقها داخل ملف PDF.',
        'احفظ ألبوم الـ PDF الناتج بنقرة واحدة على زر التحميل أو استخدم أيقونة المشاركة المباشرة لنشره أو إرساله.'
      ],
      en: [
        'Select one or multiple images (JPG, PNG, WebP) from your device.',
        'Reorder images and configure page format settings (A4, Auto fit).',
        'Click "Convert Images to PDF" and download your document.'
      ],
      fa: [
        'یک یا چند تصویر را از دستگاه خود انتخاب کنید.',
        'ترتیب تصاویر و ابعاد صفحه (A4 یا خودکار) را تنظیم کنید.',
        'روی "تبدیل عکس‌ها به PDF" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  pdf_to_image: {
    id: 'pdf_to_image',
    title: { ar: 'تحويل PDF إلى صور', en: 'PDF to Images', fa: 'تبدیل PDF به عکس' },
    summary: { 
      ar: 'استخراج صفحات ملف الـ PDF وتحويلها إلى صور مستقلة بصيغة PNG أو JPG.', 
      en: 'Export PDF pages into standalone PNG or JPG images.', 
      fa: 'استخراج تمام صفحات PDF به تصاویر با کیفیت با فرمت PNG یا JPG.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في استخراج صفحاته وتحويلها إلى صور بصيغة PNG أو JPG.',
        'اختر صيغة الصور ودقة التصدير المناسبة لاحتياجاتك.',
        'انتظر ثوانٍ معدودة بينما يقوم النظام بتحويل صفحات مستند الـ PDF إلى ملفات صور منفصلة.',
        'ستظهر لك جميع الصور المستخرجة مع إمكانية استعراضها وتنزيل كل صورة بشكل منفرد أو تحميل الجميع في ملف مضغوط.',
        'انقر على زر التحميل المباشر لحفظ الصور أو استخدم زر المشاركة للوصول إلى خيارات الإرسال السريع لمختلف التطبيقات.'
      ],
      en: [
        'Upload the PDF file you want to render as images.',
        'Choose output image format (PNG/JPG) and resolution quality.',
        'Click "Extract Images" and download individual page images.'
      ],
      fa: [
        'فایل PDF را بارگذاری کنید.',
        'کیفیت و فرمت عکس (PNG یا JPG) را مشخص کنید.',
        'روی "استخراج تصاویر" کلیک کرده و عکس‌ها را دانلود کنید.'
      ]
    }
  },
  protect: {
    id: 'protect',
    title: { ar: 'حماية وقفل PDF', en: 'Protect PDF File', fa: 'رمزگذاری فایل PDF' },
    summary: { 
      ar: 'تشفير مستند الـ PDF بكلمة مرور وقفل صلاحيات الطباعة والتعديل.', 
      en: 'Encrypt your PDF with a strong password and restrict unauthorized copying.', 
      fa: 'رمزگذاری روی فایل PDF و محدودسازی چاپ یا کپی متن.' 
    },
    steps: {
      ar: [
        'اختر ملف PDF الخاص الذي تريد حمايته بكلمة مرور وتشفير بياناته لمنع أي شخص غير مصرح له من فتح المستند.',
        'أدخل كلمة مرور قوية وأعد تأكيدها مع تحديد قيود الحماية كمنع طباعة المستند أو منع نسخ النصوص منه.',
        'انقر على زر التشفير والحماية ليبدأ المحرك المحلي في إغلاق المستند بخوارزمية أمان متقدمة تعتمد المعايير القياسية.',
        'تأكد من الاحتفاظ بكلمة المرور في مكان آمن حيث لن يستطيع أي شخص فتح الملف بدونها إطلاقاً.',
        'حمل الملف المشفر الجديد بالنقر على زر التحميل أو شارك الملف المحمي بأمان مع الأشخاص المعنيين عبر أداة المشاركة.'
      ],
      en: [
        'Upload the PDF file you want to encrypt.',
        'Enter a strong password and set permission flags for printing/copying.',
        'Click "Encrypt & Protect" to download the secure encrypted PDF.'
      ],
      fa: [
        'فایل PDF مورد نظر را بارگذاری کنید.',
        'یک رمز عبور قوی وارد کرده و دسترسی‌ها را محدود کنید.',
        'روی "رمزگذاری و محافظت" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  unlock: {
    id: 'unlock',
    title: { ar: 'إلغاء حماية PDF', en: 'Unlock PDF File', fa: 'حذف رمز PDF' },
    summary: { 
      ar: 'إزالة كلمات المرور القياسية وتفكيك قيود الطباعة والنسخ عن مستند الـ PDF.', 
      en: 'Remove passwords and permissions locks from secured PDF files.', 
      fa: 'حذف رمز عبور و باز کردن قفل اسناد PDF.' 
    },
    steps: {
      ar: [
        'ارفع ملف PDF المحمي بكلمة مرور والذي تملك الحق في فتحه وتريد إزالة كلمة السر والقيود المطبقة عليه.',
        'أدخل كلمة المرور الحالية للمستند لإثبات ملكيتك والسماح للنظام بفك التشفير وإلغاء القيود الأمنية المطبقة عليه.',
        'اضغط على زر إلغاء الحماية ليقوم النظام بفك القفل وحذف طلب كلمة السر عند فتح المستند في المستقبل.',
        'راجع شاشة النتيجة للتأكد من نجاح فك التشفير واستعادة كامل صلاحيات الطباعة والنسخ والتعديل الحرة للمستند.',
        'قم بتحميل النسخة المفتوحة غير المحمية على جهازك أو استخدم أيقونة المشاركة لإرسال الملف المفتوح لمن تحب.'
      ],
      en: [
        'Select the password-protected or restricted PDF file.',
        'Enter the current password to authenticate and clear restrictions.',
        'Click "Unlock PDF" to download an unrestricted PDF version.'
      ],
      fa: [
        'فایل PDF رمزدار را بارگذاری کنید.',
        'رمز عبور فعلی فایل را جهت احراز هویت وارد کنید.',
        'روی "حذف رمز" کلیک کرده و فایل بدون محدودیت را دانلود کنید.'
      ]
    }
  },
  repair: {
    id: 'repair',
    title: { ar: 'إصلاح ملف PDF', en: 'Repair Damaged PDF', fa: 'تعمیر فایل PDF' },
    summary: { 
      ar: 'فحص وترميم ترويسات ومقاطع ملفات الـ PDF التالفة وإعادة بناء جداول Xref.', 
      en: 'Scan, recover headers, and rebuild cross-reference tables in damaged PDFs.', 
      fa: 'بازسازی سربرگ‌ها و جداول آسیب‌دیده در فایل‌های PDF خراب.' 
    },
    steps: {
      ar: [
        'ارفع ملف PDF التالف أو الذي يعاني من أخطاء في الفتح والقراءة نتيجة مشاكل في التحميل أو انقطاع الاتصال.',
        'سيقوم النظام الآلي بفحص ترويسات المستند ومقاطعه التالفة وإعادة بناء جداول الإسناد التبادلي المتضررة واستعادتها بشكل دقيق ومحلي بالكامل.',
        'انتظر لحظات معدودة أثناء استعراض تقدم عملية الفحص والترميم التلقائي لبنية الملف لاستعادة أكبر قدر من البيانات.',
        'راجع حالة الإصلاح على الشاشة والتأكد من نجاح معالجة الأخطاء واسترجاع المحتوى النصي والصوري الأصلي للمستند.',
        'اضغط على زر التحميل المباشر لتنزيل الملف المصلح أو شارك المستند المستعاد مع الآخرين بضغطة زر واحدة.'
      ],
      en: [
        'Upload the damaged PDF or file showing opening errors.',
        'The diagnostic tool scans structure and fixes corrupted byte headers.',
        'Click "Save Repaired File" to download the recovered PDF.'
      ],
      fa: [
        'فایل PDF آسیب‌دیده یا دارای خطا را بارگذاری کنید.',
        'ابزار عیب‌یابی به صورت خودکار سربرگ‌ها را بازسازی می‌کند.',
        'روی "ذخیره فایل تعمیرشده" کلیک کنید.'
      ]
    }
  },
  destruct: {
    id: 'destruct',
    title: { ar: 'إتلاف ملف PDF الأصلي', en: 'Destruct Original PDF', fa: 'تخریب فایل اصلی PDF' },
    summary: { 
      ar: 'تدمير وإتلاف محتوى وبنية الملف الأصلي حرفياً على جهازك دون إبقاء نسخة ثانية.', 
      en: 'Literally corrupt and overwrite original file binaries directly on disk.', 
      fa: 'تخریب و مخدوش کردن مستقیم محتوای فایل اصلی روی دیسک.' 
    },
    steps: {
      ar: [
        'وافق أولاً على إقرار المسؤولية الأمنية ثم اختر ملف PDF الأصلي الذي ترغب في إتلافه وتدمير بياناته تماماً.',
        'اختر أداة الإتلاف المباشرة والتي تقوم بالكتابة المباشرة فوق كتل البيانات الثنائية للملف المكتوب على القرص.',
        'تأكد قبل الضغط على زر التدمير أنك لا تحتاج إلى الملف الأصلي حيث لا يمكن استرجاع البيانات مطلقاً.',
        'اضغط على زر الإتلاف النهائي لتبدأ الأداة في تخريب المحتوى وتشويه الشفرة البرمجية للمستند بشكل لا رجعة فيه.',
        'احفظ تقرير أو ملف الإتلاف الناتج للتأكد من إتمام المهمة بنجاح واستخدام زر المشاركة في حالة الحاجة لإعلام الجهة.'
      ],
      en: [
        'Acknowledge and check the security responsibility checkbox first.',
        'Upload or select the original PDF file you intend to destruct.',
        'Confirm destruction: binary data will be corrupted in-place directly on your disk.'
      ],
      fa: [
        'ابتدا مربع تایید مسئولیت را علامت بزنید.',
        'فایل PDF اصلی مورد نظر برای تخریب را بارگذاری کنید.',
        'تخریب را تایید کنید؛ محتوای فایل اصلی به‌طور کامل مخدوش خواهد شد.'
      ]
    },
    tip: {
      ar: 'عملية الإتلاف نهائية وغير قابلة للاسترجاع وتؤثر على الملف الأصلي نفسه.',
      en: 'Destruction overwrites the original bytes in-place and cannot be recovered.',
      fa: 'عملیات تخریب غیرقابل بازگشت است و فایل اصلی را مخدوش می‌کند.'
    }
  },
  edit_pdf: {
    id: 'edit_pdf',
    title: { ar: 'تحرير وتعديل PDF', en: 'Edit PDF Content', fa: 'ویرایش محتوای PDF' },
    summary: { 
      ar: 'محرر تفاعلي لإضافة النصوص، الرسم الحر، إضافة صور، وإدراج أشكال هندسية.', 
      en: 'Interactive editor for adding custom text layers, drawings, shapes, and images.', 
      fa: 'ویرایشگر تعاملی برای افزودن متن، نقاشی، اشکال و تصاویر روی صفحات.' 
    },
    steps: {
      ar: [
        'ارفع ملف PDF الذي ترغب في تعديل محتواه وسيقوم النظام بتفعيل شريط أدوات التعديل والتحرير التفاعلي.',
        'استخدم أدوات إضافة النصوص والرسم الحر والأشكال الهندسية للتعديل فوق صفحات المستند وسد الثغرات وإضافة الملاحظات.',
        'يمكنك أيضاً رفع وتثبيت صور جديدة فوق المستند أو تظليل العبارات الهامة بألوان متعددة تناسب اختيارك وشكلك.',
        'بعد الانتهاء من كافة الإضافات والتنقيحات اضغط على زر حفظ التعديلات لتجميع كافة الطبقات في ملف PDF جديد.',
        'قم بتنزيل الملف المعدل بالنقر على زر التحميل أو استخدم زر المشاركة الموجود بجانبه لإرساله فوراً لأي مكان.'
      ],
      en: [
        'Upload your PDF and activate the interactive top editing toolbar.',
        'Select Text, Draw, Image, or Shape tools to annotate directly on pages.',
        'Click "Save & Export Edits" to generate your modified PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کرده و نوار ابزار ویرایش را فعال کنید.',
        'ابزار متن، قلم یا شکل را انتخاب کرده و تغییرات را اعمال کنید.',
        'روی "ذخیره تغییرات" کلیک کرده و فایل جدید را دانلود کنید.'
      ]
    }
  },
  detect_modification: {
    id: 'detect_modification',
    title: { ar: 'اكتشاف تعديل PDF', en: 'Detect PDF Tampering', fa: 'تشخیص تغییرات PDF' },
    summary: { 
      ar: 'فحص أمنية وموثوقية المستند واكتشاف هل تم التعديل عليه أو التلاعب بتواريخه.', 
      en: 'Analyze document integrity, digital signatures, and modification timestamps.', 
      fa: 'بررسی اصالت سند، امضاهای دیجیتال و تاریخچه تغییرات.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في فحصه والتحقق من مدى سلامته واكتشاف وجود أي تعديلات أو تلاعبات سابقة.',
        'يبدأ محرك الفحص الجنائي بتحليل الشهادات الرقمية وتواريخ التعديل والسجلات المضمنة داخل كتل البيانات لمقارنتها بالبنية.',
        'استعرض تقرير الموثوقية الكامل المفصل والذي يعرض كشفاً دقيقاً بأي عمليات تحرير أو إعادة حفظ طرأت على المستند.',
        'تأكد من مطابقة تاريخ التعديل وتوقيعات الملف للحصول على تأكيد قاطع حول سلامة المستند قبل اعتماده رسمياً.',
        'حمل تقرير الفحص أو الملف المفحوص بضغطة زر أو شارك النتيجة مع الجهات المعنية باستخدام زر المشاركة المباشر.'
      ],
      en: [
        'Upload the PDF file you want to inspect for modification.',
        'The forensic engine checks digital certificates, metadata logs, and stream updates.',
        'View the full integrity report detailing modification status and time logs.'
      ],
      fa: [
        'فایل PDF را برای بررسی اصالت بارگذاری کنید.',
        'موتور تحلیل، امضاهای دیجیتال و متاداده را بررسی می‌کند.',
        'گزارش کامل اصالت سند را مشاهده کنید.'
      ]
    }
  },
  resize_pdf: {
    id: 'resize_pdf',
    title: { ar: 'تغيير حجم صفحات PDF', en: 'Resize PDF Pages', fa: 'تغییر اندازه صفحات PDF' },
    summary: { 
      ar: 'تغيير قياسات وأبعاد صفحات ملف الـ PDF إلى أحجام قياسية مثل A4, A3, Legal, Letter.', 
      en: 'Scale and re-page PDF dimensions into standardized formats (A4, Letter, Legal).', 
      fa: 'تغییر ابعاد صفحات PDF به فرمت‌های استاندارد مانند A4، A3، Legal.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي ترغب في تغيير قياسات صفحاته وأبعادها إلى مقاسات عالمية مثل A4 أو Letter أو A3.',
        'حدد أبعاد الصفحة الجديدة أو اختر خيار التكبير والتصغير التلقائي مع ضبط ملاءمة المحتوى لمنع اقتطاع أي نصوص.',
        'انتظر ثوانٍ معدودة حتى تكتمل عملية إعادة تحجيم كافة صفحات المستند وضبط هوامشها لتلائم المقاس الجديد الذي اخترته.',
        'عاين الشكل النهائي للصفحات المعدلة للتأكد من تناسق النصوص والصور والمظهر العام للمستند قبل تنزيله اعتماداً نهائياً.',
        'احفظ المستند بحجمه الجديد عبر زر التحميل أو استخدم أيقونة المشاركة المرفقة لإرسال الملف فوراً لأي منصة.'
      ],
      en: [
        'Upload the PDF file requiring page size scaling.',
        'Select target dimensions (A4, A3, Letter, Legal) or custom dimensions.',
        'Click "Apply New Size" to download your scaled PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کنید.',
        'ابعاد مورد نظر (A4, A3, Letter, Legal) را انتخاب کنید.',
        'روی "اعمال اندازه جدید" کلیک کرده و فایل را دریافت کنید.'
      ]
    }
  },
  rotate_pdf: {
    id: 'rotate_pdf',
    title: { ar: 'تدوير صفحات PDF', en: 'Rotate PDF Pages', fa: 'چرخش صفحات PDF' },
    summary: { 
      ar: 'تعديل اتجاه الصفحات المقلوبة أو الأفقية وتدويرها بزوايا 90، 180، 270 درجة.', 
      en: 'Rotate sideways or upside-down PDF pages by 90, 180, or 270 degrees.', 
      fa: 'چرخش صفحات افقی یا معکوس به میزان ۹۰، ۱۸۰ یا ۲۷۰ درجه.' 
    },
    steps: {
      ar: [
        'قم برفع ملف PDF الذي يحتوي على صفحات مقلوبة أو مائلة وترغب في تدوير اتجاهها بزاوية 90 أو 180 درجة.',
        'استعرض مصغرات جميع الصفحات وقم بتدوير المستند بالكامل أو الضغط على زري التدوير الخاصين بصفحة محددة بشكل مستقل.',
        'تأكد عبر شريط المعاينة التفاعلي من ضبط اتجاه القراءة الصحيح لجميع الصفحات المائلة لضمان قراءة مريحة وسلسة.',
        'اضغط على زر حفظ التدوير ليقوم النظام بإعادة توجيه بنيات الصفحات وتوليد مستند PDF جديد بالاتجاهات الصحيحة.',
        'قم بتحميل النسخة المعدلة المدوّرة أو شارك رابط المستند فوراً بالنقر على زر المشاركة الموجود بجانب زر التحميل.'
      ],
      en: [
        'Upload your PDF to render all page preview thumbnails.',
        'Rotate all pages globally or click individual page rotation buttons.',
        'Click "Save Rotation" to download the correctly oriented PDF.'
      ],
      fa: [
        'فایل PDF را بارگذاری کرده تا پیش‌نمایش صفحات نمایش داده شود.',
        'تمام صفحات یا صفحات خاص را به مقدار دلخواه بچرخانید.',
        'روی "ذخیره چرخش" کلیک کرده و فایل را دانلود کنید.'
      ]
    }
  },
  compare_pdf: {
    id: 'compare_pdf',
    title: { ar: 'مقارنة ملفات PDF', en: 'Compare PDF Files', fa: 'مقایسه فایل‌های PDF' },
    summary: { 
      ar: 'مقارنة بين ملفين PDF للنصوص والصور والمقاسات واستخراج تقرير تقابلي يوضح نسبة التطابق والاختلافات.', 
      en: 'Side-by-side comparison between two PDF files for text, images, dimensions, and similarity percentage.', 
      fa: 'مقایسه بین دو فایل PDF برای متن، تصاویر، ابعاد و درصد شباهت.' 
    },
    steps: {
      ar: [
        'اختر الملف الأول (الملف المقارن به) في المربع الأيمن، واختر الملف الثاني (الملف المقارن) في المربع الأيسر.',
        'اضغط على زر "مقارنة" بالأسفل لتفتح لك نافذة "أساسيات المقارنة".',
        'حدد عناصر المقارنة المطلوبة (النص، الصور، النسبة المئوية، مقاس الصفحات، عدد الصفحات، حجم الملفين) مع اشتراط اختيار عنصر واحد على الأقل.',
        'اضغط على زر "قارن" لبدء المعالجة واستخراج تقرير المقارنة المتجاور بإطارات ملونة شارحة للنصوص المتطابقة والأصلية والصور.',
        'استعرض الصفحات وتصفحها داخل الموقع واطلع على نسبة التشابه المئوية، ثم اضغط زر التحميل أو المشاركة.'
      ],
      en: [
        'Select the base PDF in the right A4 rectangle and the compared PDF in the left rectangle.',
        'Click the "Compare" button to open the Comparison Bases configuration dialog.',
        'Choose your desired comparison options (Text, Images, Percentage, Page Sizes, Page Counts, File Sizes).',
        'Click "Compare" to generate the side-by-side report with color-coded highlights for original and matching content.',
        'Browse pages directly in-app, review the similarity score, and download or share the final report.'
      ],
      fa: [
        'فایل اول را در مستطیل راست و فایل دوم را در مستطیل چپ انتخاب کنید.',
        'روی دکمه "مقایسه" کلیک کنید تا پنجره گزینه‌های مقایسه باز شود.',
        'موارد مورد نظر (متن، تصاویر، درصد شباهت و ...) را انتخاب کنید.',
        'روی "مقایسه" کلیک کنید تا گزارش تفصیلی همراه با کادرهای رنگی تولید شود.',
        'صفحات را درون برنامه مرور کرده و فایل گزارش را دانلود کنید.'
      ]
    }
  }
};

interface HowToGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialToolId?: string;
}

export function HowToGuideModal({ isOpen, onClose, initialToolId = 'merge' }: HowToGuideModalProps) {
  const { lang, theme, isRtl } = useApp();
  const [selectedToolId, setSelectedToolId] = useState<string>(
    TOOL_GUIDES_DATA[initialToolId] ? initialToolId : 'merge'
  );
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [toolSearch, setToolSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  if (!isOpen) return null;

  const guide = TOOL_GUIDES_DATA[selectedToolId] || TOOL_GUIDES_DATA.merge;

  const isCurrentLang = (key: 'ar' | 'en' | 'fa') => {
    if (lang === 'fa') return key === 'fa';
    if (lang === 'en') return key === 'en';
    return key === 'ar';
  };

  const getLangStr = (obj: { ar: string; en: string; fa: string }) => {
    if (lang === 'fa') return obj.fa || obj.en || obj.ar;
    if (lang === 'ar') return obj.ar;
    return obj.en || obj.ar;
  };

  const getLangArray = (obj: { ar: string[]; en: string[]; fa: string[] }) => {
    if (lang === 'fa') return obj.fa || obj.en || obj.ar;
    if (lang === 'ar') return obj.ar;
    return obj.en || obj.ar;
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/70 backdrop-blur-xs animate-fade-in"
      id="how-to-guide-modal-overlay"
      onClick={onClose}
    >
      <div 
        className={`relative w-full max-w-2xl max-h-[90vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden animate-scale-in ${
          theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
        }`}
        id="how-to-guide-modal-container"
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0 bg-stone-50/50 dark:bg-stone-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-brand-500 text-white flex items-center justify-center shadow-md shrink-0">
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2 text-stone-900 dark:text-stone-100">
                <span>{lang === 'ar' ? 'تعليمات الاستخدام والشرح' : lang === 'id' ? 'Panduan & Petunjuk Penggunaan' : lang === 'fa' ? 'راهنمای استفاده' : lang === 'tr' ? 'Kullanım Kılavuzu ve Talimatlar' : lang === 'bn' ? 'ব্যবহার নির্দেশিকা ও গাইড' : lang === 'ur' ? 'استعمال کی ہدایات اور رہنما' : 'How-to Guide & Instructions'}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                  {lang === 'ar' ? 'دليل مبسط' : lang === 'id' ? 'Langkah demi Langkah' : lang === 'tr' ? 'Adım Adım' : lang === 'bn' ? 'ধাপে ধাপে' : lang === 'ur' ? 'قدم بہ قدم' : 'Step-by-Step'}
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400">
                {lang === 'ar' ? 'طريقة التعامل مع الأداة بأسهل الإجراءات والمراحل' : lang === 'id' ? 'Langkah jelas untuk mendapatkan hasil terbaik' : lang === 'tr' ? 'En iyi sonuçları almak için net adımlar' : lang === 'bn' ? 'সর্বোত্তম ফলাফল পেতে সহজ নির্দেশিকা' : lang === 'ur' ? 'بہترین نتائج کے لیے آسان اور واضح مراحل' : 'Clear steps for getting optimal results'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            title={lang === 'ar' ? 'إغلاق' : lang === 'id' ? 'Tutup' : lang === 'tr' ? 'Kapat' : lang === 'bn' ? 'বন্ধ করুন' : lang === 'ur' ? 'بند کریں' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body with Tool Switcher and Steps */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
          
          {/* Tool Selector Custom Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <label className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-brand-500" />
              <span>{lang === 'ar' ? 'اختر الأداة لعرض تعليماتها:' : lang === 'id' ? 'Pilih alat untuk melihat panduan:' : lang === 'tr' ? 'Kılavuzu görüntülemek için araç seçin:' : lang === 'bn' ? 'গাইড দেখতে টুল নির্বাচন করুন:' : lang === 'ur' ? 'رہنمائی دیکھنے کے لیے ٹول منتخب کریں:' : 'Select Tool to view guide:'}</span>
            </label>
            
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className={`w-full py-2.5 px-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between transition-all duration-200 cursor-pointer ${
                theme === 'dark' 
                  ? 'bg-stone-800/90 border-stone-700 hover:border-brand-500/50 text-stone-100' 
                  : 'bg-stone-50/90 border-stone-250 hover:border-brand-500/50 text-stone-800'
              } ${isDropdownOpen ? 'ring-2 ring-brand-500/30 border-brand-500' : ''}`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-500 shrink-0"></span>
                <span className="truncate">{getLangStr(guide.title)}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-stone-400">
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-200/60 dark:bg-stone-700/60 text-stone-600 dark:text-stone-300 font-medium">
                  {Object.keys(TOOL_GUIDES_DATA).length}
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180 text-brand-500' : ''}`} />
              </div>
            </button>

            {isDropdownOpen && (
              <div 
                className={`absolute top-full left-0 right-0 mt-2 p-2 rounded-2xl border shadow-xl z-30 flex flex-col animate-scale-in max-h-72 ${
                  theme === 'dark' 
                    ? 'bg-stone-900 border-stone-750 text-stone-100' 
                    : 'bg-white border-stone-200 text-stone-800 shadow-stone-200/60'
                }`}
              >
                <div className="p-1 mb-1.5 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 text-stone-400 start-3 pointer-events-none" />
                    <input
                      type="text"
                      value={toolSearch}
                      onChange={(e) => setToolSearch(e.target.value)}
                      placeholder={lang === 'ar' ? 'بحث في الأدوات...' : 'Search tools...'}
                      className={`w-full py-1.5 ps-8 pe-3 rounded-xl border text-xs font-medium focus:outline-none focus:ring-1 focus:ring-brand-500 transition ${
                        theme === 'dark'
                          ? 'bg-stone-800 border-stone-700 text-stone-100 placeholder-stone-500'
                          : 'bg-stone-50 border-stone-200 text-stone-800 placeholder-stone-400'
                      }`}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="overflow-y-auto space-y-1 custom-scrollbar pe-1 flex-1">
                  {Object.keys(TOOL_GUIDES_DATA)
                    .filter((toolKey) => {
                      if (!toolSearch.trim()) return true;
                      const q = toolSearch.toLowerCase();
                      const item = TOOL_GUIDES_DATA[toolKey];
                      const title = getLangStr(item.title).toLowerCase();
                      const summary = getLangStr(item.summary).toLowerCase();
                      return title.includes(q) || summary.includes(q);
                    })
                    .map((toolKey) => {
                      const item = TOOL_GUIDES_DATA[toolKey];
                      const isSelected = toolKey === selectedToolId;
                      return (
                        <button
                          key={toolKey}
                          type="button"
                          onClick={() => {
                            setSelectedToolId(toolKey);
                            setIsDropdownOpen(false);
                            setToolSearch('');
                          }}
                          className={`w-full p-2.5 rounded-xl text-start text-xs sm:text-sm font-bold flex items-center justify-between transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-brand-500 text-white shadow-xs'
                              : theme === 'dark'
                                ? 'hover:bg-stone-800 text-stone-200 hover:text-white'
                                : 'hover:bg-brand-50 text-stone-700 hover:text-brand-600'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-brand-500/60'}`} />
                            <span className="truncate">{getLangStr(item.title)}</span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 shrink-0 text-white ms-2" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          {/* Active Tool Guide Card */}
          <div className={`p-5 rounded-2xl border transition-all duration-300 ${
            theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-brand-50/40 border-brand-200'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-brand-500" />
              <h3 className="text-base sm:text-lg font-bold text-brand-600 dark:text-brand-400">
                {getLangStr(guide.title)}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {getLangStr(guide.summary)}
            </p>
          </div>

          {/* Step-by-Step Instructions */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">
              {lang === 'ar' ? 'خطوات الاستخدام:' : lang === 'id' ? 'Langkah-langkah Penggunaan:' : lang === 'tr' ? 'Kullanım Adımları:' : lang === 'bn' ? 'ব্যবহারের ধাপসমূহ:' : lang === 'ur' ? 'استعمال کے مراحل:' : 'Interactive Steps:'}
            </h4>

            <div className="space-y-3">
              {getLangArray(guide.steps).map((stepText, idx) => (
                <div 
                  key={idx}
                  className={`p-4 rounded-2xl border flex items-start gap-3.5 transition-all duration-300 ${
                    theme === 'dark'
                      ? 'bg-stone-800/60 border-stone-750 hover:border-brand-500/50'
                      : 'bg-white border-stone-200 hover:border-brand-300 shadow-xs'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-brand-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    {idx + 1}
                  </div>
                  <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-200 leading-relaxed pt-0.5">
                    {stepText}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Pro Tip section */}
          {guide.tip && (
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 flex items-start gap-3 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block mb-0.5">{lang === 'ar' ? 'نصيحة هامة:' : lang === 'id' ? 'Tips Penting:' : lang === 'tr' ? 'Önemli İpucu:' : lang === 'bn' ? 'গুরুত্বপূর্ণ টিপ:' : lang === 'ur' ? 'اہم مشورہ:' : 'Pro Tip:'}</span>
                <span>{getLangStr(guide.tip)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-stone-200 dark:border-stone-800 flex justify-end shrink-0 bg-stone-50/50 dark:bg-stone-950/40">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-xs transition shadow-xs cursor-pointer"
          >
            {lang === 'ar' ? 'حسناً، فهمت' : lang === 'id' ? 'Mengerti' : lang === 'tr' ? 'Anladım' : lang === 'bn' ? 'ঠিক আছে' : lang === 'ur' ? 'ٹھیک ہے' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToolGuideButtonProps {
  toolId: string;
  className?: string;
  showTextLabel?: boolean;
}

export function ToolGuideButton(_props: ToolGuideButtonProps) {
  return null;
}
