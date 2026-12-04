import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Cpu, 
  Layers, 
  HardDrive, 
  CheckCircle2, 
  X, 
  ArrowRight, 
  ArrowLeft, 
  FilePlus, 
  Search,
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isRTL } from '../utils/appTranslations';

export interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCreatePdf?: () => void;
}

interface TourStep {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  tagAr: string;
  tagEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  pointsAr: string[];
  pointsEn: string[];
  isLast?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    icon: ShieldCheck,
    tagAr: 'مرحباً بك',
    tagEn: 'Welcome',
    titleAr: 'مرحباً بك في مسند (MusnadPDF)',
    titleEn: 'Welcome to MusnadPDF',
    subtitleAr: 'منظومة معالجة ملفات PDF بخصوصية تامة واستقلالية كاملة',
    subtitleEn: 'Comprehensive PDF platform with uncompromising privacy and independence',
    descriptionAr: 'صُممت منصة «مسند» لتوفر لك بيئة عمل موثوقة وهادئة لإنجاز معاملاتك ومستنداتك الحساسة، مع الحفاظ الكامل على سرية بياناتك وملفاتك دون أي تنازل.',
    descriptionEn: 'MusnadPDF was built to provide a dependable, quiet workspace for your documents and sensitive workflows, preserving complete confidentiality without compromise.',
    pointsAr: [
      'معالجة آمنة تعمل داخل متصفحك مباشرة',
      'حماية تامة للمستندات والوثائق الخاصة',
      'واجهة رصينة خالية من الإعلانات والتشتيت'
    ],
    pointsEn: [
      'Secure on-device processing directly in your browser',
      'Absolute protection for sensitive and confidential documents',
      'Refined workspace completely free of ads and distractions'
    ]
  },
  {
    id: 'privacy',
    icon: Cpu,
    tagAr: 'الخصوصية المعمارية',
    tagEn: 'Architectural Privacy',
    titleAr: 'مستنداتك لا تغادر جهازك أبداً',
    titleEn: 'Your documents never leave your device',
    subtitleAr: 'معالجة محلية داخل ذاكرة متصفحك دون وسطاء أو خوادم',
    subtitleEn: 'Client-side processing entirely in local browser memory',
    descriptionAr: 'على خلاف الخدمات التقليدية، تتم قراءة الملفات وتحويلها وتعديلها محلياً على جهازك باستخدام تقنيات المتصفح المتقدمة. لا يتم إرسال أو حفظ أي صفحة على أي خوادم خارجية، لتبقى وثائقك ملكاً لك وحدك.',
    descriptionEn: 'Unlike cloud services, all file reading, conversions, and modifications execute locally on your machine. No pages or text are transmitted to external servers.',
    pointsAr: [
      'عدم رفع أي مستندات إلى أي خادم خارجي',
      'إمكانية الاستخدام حتى عند انقطاع الاتصال',
      'تحكم كامل في مسار بياناتك دون أطراف ثالثة'
    ],
    pointsEn: [
      'Zero document uploads to any remote server',
      'Operates seamlessly even without an active internet connection',
      'Full ownership of your data with no third-party access'
    ]
  },
  {
    id: 'tools',
    icon: Layers,
    tagAr: 'منظومة الأدوات',
    tagEn: 'Comprehensive Suite',
    titleAr: 'أدوات شاملة تغطي كافة احتياجاتك',
    titleEn: 'Comprehensive tools for your daily tasks',
    subtitleAr: 'تنظيم، تحرير، حماية، وترقيم بدقة واحترافية',
    subtitleEn: 'Organize, edit, protect, and number with precision',
    descriptionAr: 'تضع المنصة بين يديك باقة واسعة من الأدوات المتخصصة: دمج المستندات، تقسيمها، ضغط الحجم، التوقيع، إضافة العلامات المائية، وتشفير الملفات بكلمة مرور، مع سهولة البحث وتفضيل الأدوات الأكثر استخداماً.',
    descriptionEn: 'Access a versatile suite of focused tools: merging, splitting, compressing, digital signing, watermarking, and password protection, backed by instant search and custom favorites.',
    pointsAr: [
      'أدوات تنظيم الصفحات، الدمج، والاستخراج',
      'أدوات التوقيع الرقمي وإضافة الملاحظات',
      'أدوات الأمان والتشفير وإدارة الصلاحيات'
    ],
    pointsEn: [
      'Page organization, merging, and extraction',
      'Digital signatures and document markup',
      'Document encryption and access security'
    ]
  },
  {
    id: 'vault',
    icon: HardDrive,
    tagAr: 'الخزينة والاستمرارية',
    tagEn: 'Local Vault',
    titleAr: 'خزينة محلية واسترجاع تلقائي للعمل',
    titleEn: 'Encrypted local vault & session continuity',
    subtitleAr: 'حفظ مستنداتك المنجزة محلياً مع ضمان عدم فقدان الجلسة',
    subtitleEn: 'Preserve finished files locally without losing active work',
    descriptionAr: 'تتيح لك الخزينة المحلية حفظ المستندات التي قمت بمعالجتها في ذاكرة جهازك الآمنة للرجوع إليها أو تنزيلها لاحقاً، مع حفظ تلقائي لمسودات العمل في حال إغلاق المتصفح، مع إمكانية مسح الذاكرة متى شئت.',
    descriptionEn: 'The local vault stores your processed outputs in your browser storage for easy re-download, with automatic crash recovery protecting in-progress sessions.',
    pointsAr: [
      'تخزين محلي مشفر على جهازك حصراً',
      'استرجاع تلقائي لحالة العمل عند إعادة الفتح',
      'تحكم فوري في مسح وتفريغ الذاكرة المؤقتة'
    ],
    pointsEn: [
      'Local on-device storage with zero external sync',
      'Automatic session recovery if accidentally closed',
      'One-click cache clearance and privacy wipe'
    ]
  },
  {
    id: 'ready',
    icon: CheckCircle2,
    tagAr: 'جاهزية فورية',
    tagEn: 'Instant Access',
    titleAr: 'أنت جاهز للبدء بكل سهولة',
    titleEn: 'You are ready to begin',
    subtitleAr: 'بدون تسجيل دخول أو خطوات معقدة',
    subtitleEn: 'No account registration, no paywalls, directly accessible',
    descriptionAr: 'يمكنك البدء فوراً باختيار أي أداة من الواجهة الرئيسية أو إنشاء مستند جديد بكل سهولة وطمأنينة.',
    descriptionEn: 'Start right away by selecting any tool from the dashboard or creating a new document with complete ease and peace of mind.',
    pointsAr: [
      'استخدام مباشر وفوري دون الحاجة لحساب',
      'تصميم متكيف مع المظهرين الفاتح والداكن',
      'دعم كامل لأكثر من 25 لغة حول العالم'
    ],
    pointsEn: [
      'Immediate access with zero account hurdles',
      'Adaptive interface supporting light and dark modes',
      'Full native support for 25+ world languages'
    ],
    isLast: true
  }
];

export function OnboardingTour({ isOpen, onClose, onSelectCreatePdf }: OnboardingTourProps) {
  const { lang, theme } = useApp();
  const [currentStep, setCurrentStep] = useState(0);
  const isRtl = isRTL(lang);
  const isArabic = lang === 'ar' || lang === 'ms_jawi' || lang === 'tk_arab';

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
      try {
        localStorage.setItem('musnad_onboarding_completed', 'true');
      } catch {}
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleFinish();
      } else if (e.key === 'ArrowRight') {
        if (isRtl) {
          handlePrev();
        } else {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) {
          handleNext();
        } else {
          handlePrev();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStep, isRtl]);

  if (!isOpen) return null;

  const handleFinish = () => {
    try {
      localStorage.setItem('musnad_onboarding_completed', 'true');
    } catch {}
    onClose();
  };

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const step = TOUR_STEPS[currentStep];
  const StepIcon = step.icon;

  return (
    <div 
      className={`fixed inset-0 z-[100] w-full h-full flex flex-col justify-between overflow-hidden transition-colors duration-300 ${
        theme === 'dark' 
          ? 'bg-stone-950 text-stone-100' 
          : 'bg-[#faf9f5] text-stone-900'
      }`}
      dir={isRtl ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-label="MusnadPDF Guide"
    >
      {/* Top Header Bar */}
      <header className="w-full max-w-4xl mx-auto px-5 sm:px-8 py-5 sm:py-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="MusnadPDF"
            className="w-9 h-9 object-contain shrink-0 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]"
          />
          <div>
            <span className="font-bold text-sm tracking-normal text-stone-900 dark:text-stone-100">
              Musnad<span className="text-[#556B2F] dark:text-[#88a953]">PDF</span>
            </span>
            <span className="text-[11px] text-stone-500 dark:text-stone-400 block -mt-0.5">
              {isArabic ? 'دليل المنظومة' : 'Platform Guide'}
            </span>
          </div>
        </div>

        {/* Step Indicator & Skip */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="text-xs font-mono font-medium text-stone-500 dark:text-stone-400 bg-stone-200/60 dark:bg-stone-800/80 px-2.5 py-1 rounded-lg">
            <span>0{currentStep + 1}</span>
            <span className="opacity-40 mx-1">/</span>
            <span>0{TOUR_STEPS.length}</span>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-200/50 dark:hover:bg-stone-800/60 transition cursor-pointer flex items-center gap-1.5"
            title={isArabic ? 'تخطي والعوة للرئيسية' : 'Skip & Close'}
          >
            <span className="hidden sm:inline">{isArabic ? 'تخطي' : 'Skip'}</span>
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content View with Smooth Transitions */}
      <main className="w-full max-w-2xl mx-auto px-5 sm:px-8 flex-1 flex flex-col justify-center py-4 overflow-y-auto">
        <div
          key={step.id}
          className="space-y-6 sm:space-y-7 animate-guide-step"
        >
          {/* Category Pill & Primary Icon */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#556B2F]/10 dark:bg-[#556B2F]/20 text-[#556B2F] dark:text-[#9dbf64] border border-[#556B2F]/20 flex items-center justify-center shrink-0">
                <StepIcon className="w-6 h-6 sm:w-7 sm:h-7 stroke-[1.8]" />
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold uppercase tracking-normal text-[#556B2F] dark:text-[#9dbf64]">
                  {isArabic ? step.tagAr : step.tagEn}
                </span>
                <h1 className="text-xl sm:text-2xl font-bold tracking-normal text-stone-900 dark:text-stone-100 break-words [word-break:normal] [overflow-wrap:break-word]">
                  {isArabic ? step.titleAr : step.titleEn}
                </h1>
              </div>
            </div>

            {/* Subtitle / Key Premise */}
            <p className="text-sm sm:text-base font-medium text-stone-700 dark:text-stone-300 leading-relaxed break-words [word-break:normal] [overflow-wrap:break-word]">
              {isArabic ? step.subtitleAr : step.subtitleEn}
            </p>

            {/* Detailed Description */}
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-loose break-words [word-break:normal] [overflow-wrap:break-word]">
              {isArabic ? step.descriptionAr : step.descriptionEn}
            </p>

            {/* Structured Points */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900/80 border border-stone-200/80 dark:border-stone-800 space-y-3 shadow-xs">
              {(isArabic ? step.pointsAr : step.pointsEn).map((point, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-md bg-[#556B2F]/15 text-[#556B2F] dark:text-[#9dbf64] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 leading-relaxed break-words [word-break:normal] [overflow-wrap:break-word]">
                    {point}
                  </span>
                </div>
              ))}
            </div>

            {/* Extra Action Buttons on the Last Step */}
            {step.isLast && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleFinish();
                    if (onSelectCreatePdf) onSelectCreatePdf();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#556B2F] hover:bg-[#475b28] text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>{isArabic ? 'إنشاء مستند جديد' : 'Create New Document'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleFinish}
                  className="w-full py-3 px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700/70 text-stone-800 dark:text-stone-200 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <Search className="w-4 h-4" />
                  <span>{isArabic ? 'استعراض جميع الأدوات' : 'Explore All Tools'}</span>
                </button>
              </div>
            )}
        </div>
      </main>

      {/* Bottom Footer Navigation */}
      <footer className="w-full max-w-4xl mx-auto px-5 sm:px-8 py-5 sm:py-6 border-t border-stone-200/70 dark:border-stone-800/80 flex items-center justify-between shrink-0">
        {/* Step Progress Dots */}
        <div className="flex items-center gap-2">
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentStep(idx)}
              className={`transition-all duration-300 rounded-full cursor-pointer ${
                idx === currentStep 
                  ? 'w-7 sm:w-8 h-2 bg-[#556B2F]' 
                  : idx < currentStep 
                  ? 'w-2 h-2 bg-[#556B2F]/40 hover:bg-[#556B2F]' 
                  : 'w-2 h-2 bg-stone-300 dark:bg-stone-700 hover:bg-stone-400'
              }`}
              title={isArabic ? `الخطوة ${idx + 1}` : `Step ${idx + 1}`}
              aria-label={isArabic ? `الانتقال إلى الخطوة ${idx + 1}` : `Go to step ${idx + 1}`}
            />
          ))}
        </div>

        {/* Navigation Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          {currentStep > 0 && (
            <button
              type="button"
              onClick={handlePrev}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{isArabic ? 'السابق' : 'Previous'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className="px-5 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#556B2F] hover:bg-[#475b28] text-white shadow-xs transition flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <span>
              {currentStep === TOUR_STEPS.length - 1
                ? (isArabic ? 'ابدأ الآن' : 'Get Started')
                : (isArabic ? 'التالي' : 'Next')}
            </span>
            {currentStep < TOUR_STEPS.length - 1 ? (
              isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}

export default OnboardingTour;
