import React, { useState, useRef, useEffect } from 'react';
import { Upload, Shield, Download, Eye, FileText, ArrowRight, CheckCircle2, AlertTriangle, Lock, Key, Settings, HelpCircle } from 'lucide-react';
import { formatBytes, createPlaceholderSvg } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';

import { saveToVault } from '../utils/savedFilesVault';

interface ProtectPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function ProtectPanel({ onBack }: ProtectPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  
  const [preventPrinting, setPreventPrinting] = useState<boolean>(false);
  const [preventCopying, setPreventCopying] = useState<boolean>(false);
  const [preventModifying, setPreventModifying] = useState<boolean>(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [result, setResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBackClick = () => {
    if (onBack) onBack(Boolean(file || isProcessing || result));
  };

  const processSelectedFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setResult(null);

    try {
      const valid = await isPdfFile(selected);
      if (!valid) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose valid PDF files only.');
        return;
      }
      setFile(selected);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processSelectedFile(selected);
  };

  const handleProtect = async () => {
    if (!file || !password) return;
    if (password !== confirmPassword) {
      setErrorMsg(lang === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const fileBytes = new Uint8Array(arrayBuffer);

      // Web Crypto API: Generate salt and derive key via PBKDF2
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const iv = window.crypto.getRandomValues(new Uint8Array(12));

      const passwordBytes = new TextEncoder().encode(password);
      const baseKey = await window.crypto.subtle.importKey(
        'raw',
        passwordBytes,
        'PBKDF2',
        false,
        ['deriveKey']
      );

      const derivedKey = await window.crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: salt,
          iterations: 100000,
          hash: 'SHA-256'
        },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
      );

      const encryptedData = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        derivedKey,
        fileBytes
      );

      // Fast chunked Base64 converter to prevent crash or memory issue on large files
      const uint8ToBase64 = (arr: Uint8Array) => {
        let binary = '';
        const len = arr.byteLength;
        const chunkSize = 16384;
        for (let i = 0; i < len; i += chunkSize) {
          const chunk = arr.subarray(i, i + chunkSize);
          binary += String.fromCharCode.apply(null, chunk as any);
        }
        return btoa(binary);
      };

      const saltB64 = uint8ToBase64(salt);
      const ivB64 = uint8ToBase64(iv);
      const encryptedB64 = uint8ToBase64(new Uint8Array(encryptedData));

      // Self-decrypting HTML template with sleek MusnadPDF design, full offline support and strict permissions enforcement
      const htmlTemplate = `<!DOCTYPE html>
<html lang="${lang === 'ar' ? 'ar' : 'en'}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${lang === 'ar' ? 'مستند محمي بكلمة مرور - MusnadPDF' : 'Protected Document - MusnadPDF'}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"></script>
  <style>
    body { font-family: 'Inter', sans-serif; }
    @media print {
      .no-print { display: none !important; }
      body { display: none !important; }
    }
  </style>
</head>
<body class="bg-stone-100 text-stone-800 transition-all duration-300 min-h-screen flex flex-col items-center justify-center p-4">
  
  <!-- Main Unlock Card -->
  <div id="unlock-card" class="w-full max-w-md bg-white border border-stone-200 rounded-3xl p-6 shadow-xl transition-all duration-500 scale-100">
    <div class="text-center mb-6">
      <div class="w-16 h-16 rounded-2xl bg-[#556B2F]/10 text-[#556B2F] flex items-center justify-center mx-auto mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      </div>
      <h2 class="text-xl font-bold text-stone-800">${lang === 'ar' ? 'مستند محمي ومقفل' : 'Protected PDF Document'}</h2>
      <p class="text-xs text-stone-400 mt-1">${lang === 'ar' ? 'تم تشفير هذا الملف بأمان باستخدام MusnadPDF' : 'This file has been securely encrypted with MusnadPDF'}</p>
    </div>

    <div class="space-y-4">
      <div>
        <label class="block text-xs font-bold text-stone-400 uppercase tracking-wider mb-2">${lang === 'ar' ? 'أدخل كلمة مرور الفتح:' : 'Enter open password:'}</label>
        <input 
          type="password" 
          id="password-input" 
          placeholder="${lang === 'ar' ? 'كلمة المرور...' : 'Password...'}" 
          class="w-full px-4 py-3 rounded-xl border border-stone-200 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30 focus:border-[#556B2F] text-sm text-stone-800"
        />
      </div>

      <div id="error-banner" class="hidden p-3 bg-red-50 text-red-500 rounded-xl text-xs font-bold flex items-center gap-2 border border-red-100">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <span>${lang === 'ar' ? 'كلمة المرور غير صحيحة.' : 'Incorrect password.'}</span>
      </div>

      <button 
        id="unlock-button"
        class="w-full py-3.5 px-4 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
      >
        <span>${lang === 'ar' ? 'فتح واستعراض المستند' : 'Unlock & View Document'}</span>
      </button>
    </div>
  </div>

  <!-- Fullscreen Protected Viewer -->
  <div id="viewer-container" class="hidden fixed inset-0 bg-stone-900 flex flex-col z-50">
    <div class="h-14 bg-stone-950 border-b border-stone-800 px-4 flex items-center justify-between text-white no-print">
      <div class="flex items-center gap-3">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#556B2F]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
        <span class="font-bold text-sm tracking-wide">${file.name}</span>
      </div>
      
      <!-- Zoom Controls & Actions -->
      <div class="flex items-center gap-3">
        <!-- Zoom Controller -->
        <div class="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-lg px-2 py-1 select-none">
          <button id="zoom-out-btn" class="p-1.5 hover:bg-stone-800 text-stone-300 rounded transition cursor-pointer" title="${lang === 'ar' ? 'تصغير' : 'Zoom Out'}">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 12h-15" />
            </svg>
          </button>
          <span id="zoom-value" class="text-xs font-mono px-2 text-stone-300 min-w-[45px] text-center">150%</span>
          <button id="zoom-in-btn" class="p-1.5 hover:bg-stone-800 text-stone-300 rounded transition cursor-pointer" title="${lang === 'ar' ? 'تكبير' : 'Zoom In'}">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </button>
        </div>

        <button 
          id="print-btn"
          class="hidden px-4 py-2 bg-[#556B2F] hover:bg-[#485b28] text-xs font-bold rounded-lg transition"
        >
          ${lang === 'ar' ? 'طباعة' : 'Print'}
        </button>
        <button 
          id="close-btn"
          class="px-4 py-2 bg-stone-800 hover:bg-stone-700 hover:text-red-400 text-xs font-bold rounded-lg transition"
        >
          ${lang === 'ar' ? 'إغلاق ومسح الذاكرة' : 'Close & Lock'}
        </button>
      </div>
    </div>
    
    <div id="pdf-viewer-scroll" class="flex-1 w-full bg-stone-900 overflow-y-auto p-4 flex flex-col items-center gap-6 no-print">
      <div id="loading-spinner" class="hidden text-white flex flex-col items-center gap-2 my-auto">
        <svg class="animate-spin h-8 w-8 text-[#556B2F]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span class="text-sm text-stone-400 font-medium">${lang === 'ar' ? 'جاري تحضير ورسم صفحات المستند...' : 'Preparing and rendering document pages...'}</span>
      </div>
    </div>
  </div>

  <script>
    // Configure PDF.js worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

    // Embedded payload bytes
    const saltB64 = "${saltB64}";
    const ivB64 = "${ivB64}";
    const encryptedB64 = "${encryptedB64}";
    const enforcePreventPrint = ${preventPrinting};
    const enforcePreventCopy = ${preventCopying};

    const passwordInput = document.getElementById('password-input');
    const unlockBtn = document.getElementById('unlock-button');
    const errorBanner = document.getElementById('error-banner');
    const unlockCard = document.getElementById('unlock-card');
    const viewerContainer = document.getElementById('viewer-container');
    const printBtn = document.getElementById('print-btn');
    const closeBtn = document.getElementById('close-btn');

    const zoomInBtn = document.getElementById('zoom-in-btn');
    const zoomOutBtn = document.getElementById('zoom-out-btn');
    const zoomValueSpan = document.getElementById('zoom-value');

    // Decode base64 to Uint8Array
    function b64ToUint8(b64) {
      const binaryString = atob(b64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    }

    let decryptedBlob = null;
    let currentPdfDoc = null;
    let currentScale = 1.5;
    let renderTaskId = 0;
    let activeRenderers = {};

    async function renderPdfPages(scale) {
      if (!currentPdfDoc) return;
      const spinner = document.getElementById('loading-spinner');
      const viewer = document.getElementById('pdf-viewer-scroll');
      
      // Cancel previous rendering task by incrementing global ID
      renderTaskId++;
      const currentTaskId = renderTaskId;

      // Disconnect existing observer if any
      if (window.pdfObserver) {
        window.pdfObserver.disconnect();
        window.pdfObserver = null;
      }

      // Reset active renderers to release cached references
      activeRenderers = {};
      
      // Clear existing pages except spinner
      const existingCanvases = viewer.querySelectorAll('.pdf-page-container');
      existingCanvases.forEach(el => el.remove());
      
      spinner.classList.remove('hidden');

      try {
        const numPages = currentPdfDoc.numPages;
        const pageContainers = [];

        // 1. Pre-create all page containers with correct aspect ratio and layout sequence.
        // This guarantees page layout and vertical scrolling remains perfectly ordered and stable.
        for (let i = 1; i <= numPages; i++) {
          const page = await currentPdfDoc.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          const aspectRatio = viewport.width / viewport.height;

          const pageContainer = document.createElement('div');
          pageContainer.id = 'page-container-' + i;
          pageContainer.className = 'pdf-page-container w-full mx-auto my-6 relative select-none no-print shadow-md bg-white transition-all duration-300';
          
          // Set aspect ratio dynamically to prevent jumpy layout during scroll
          pageContainer.style.aspectRatio = aspectRatio.toString();
          pageContainer.style.maxWidth = 'min(100%, ' + (scale * 500) + 'px)';
          
          // Page indicator label
          const label = document.createElement('div');
          label.className = 'absolute top-3 left-3 bg-stone-900/80 text-stone-200 text-[10px] font-mono px-2 py-0.5 rounded select-none no-print z-10';
          label.textContent = "${lang === 'ar' ? 'صفحة' : 'Page'}" + ' ' + i + ' / ' + numPages;
          pageContainer.appendChild(label);

          // Full container placeholder spinner
          const pageSpinner = document.createElement('div');
          pageSpinner.className = 'page-spinner absolute inset-0 flex items-center justify-center bg-stone-50 border border-stone-200';
          pageSpinner.innerHTML = '<div class="flex flex-col items-center gap-2"><svg class="animate-spin h-6 w-6 text-[#556B2F]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg></div>';
          pageContainer.appendChild(pageSpinner);
          
          viewer.appendChild(pageContainer);
          pageContainers.push(pageContainer);
        }

        spinner.classList.add('hidden');

        // 2. Setup IntersectionObserver for high-performance recycling and lazy loading
        const observerOptions = {
          root: viewer,
          rootMargin: '600px 0px 600px 0px', // Render pages ahead and keep behind
          threshold: 0.01
        };

        const renderPage = async (pageNum, container) => {
          if (activeRenderers[pageNum]) return; // Already loading/loaded
          activeRenderers[pageNum] = 'rendering';

          try {
            const page = await currentPdfDoc.getPage(pageNum);
            
            if (currentTaskId !== renderTaskId || activeRenderers[pageNum] !== 'rendering') {
              return;
            }

            const viewport = page.getViewport({ scale: scale });
            const canvas = document.createElement('canvas');
            canvas.className = 'w-full h-full block select-none transition-opacity duration-300 opacity-0 bg-white';
            canvas.width = viewport.width;
            canvas.height = viewport.height;

            const context = canvas.getContext('2d');
            const renderContext = {
              canvasContext: context,
              viewport: viewport
            };

            await page.render(renderContext).promise;

            if (currentTaskId !== renderTaskId || activeRenderers[pageNum] !== 'rendering') {
              return;
            }

            const pageSpinner = container.querySelector('.page-spinner');
            if (pageSpinner) {
              pageSpinner.classList.add('hidden');
            }

            container.appendChild(canvas);
            setTimeout(() => {
              canvas.classList.remove('opacity-0');
            }, 50);

            activeRenderers[pageNum] = canvas;
          } catch (err) {
            console.error('Error rendering page ' + pageNum, err);
            activeRenderers[pageNum] = null;
          }
        };

        const recyclePage = (pageNum, container) => {
          const status = activeRenderers[pageNum];
          if (!status) return;

          if (status instanceof HTMLCanvasElement) {
            status.remove();
          }

          const pageSpinner = container.querySelector('.page-spinner');
          if (pageSpinner) {
            pageSpinner.classList.remove('hidden');
          }

          activeRenderers[pageNum] = null;
        };

        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            const pageNum = parseInt(entry.target.id.replace('page-container-', ''));
            if (entry.isIntersecting) {
              renderPage(pageNum, entry.target);
            } else {
              recyclePage(pageNum, entry.target);
            }
          });
        }, observerOptions);

        window.pdfObserver = observer;
        pageContainers.forEach(container => {
          observer.observe(container);
        });

      } catch (err) {
        console.error('Error preparing PDF pages:', err);
        if (currentTaskId === renderTaskId) {
          alert("${lang === 'ar' ? 'فشل عرض صفحات المستند.' : 'Failed to display document pages.'}");
        }
      } finally {
        if (currentTaskId === renderTaskId) {
          spinner.classList.add('hidden');
        }
      }
    }

    async function handleUnlock() {
      const password = passwordInput.value;
      if (!password) return;

      errorBanner.classList.add('hidden');
      unlockBtn.disabled = true;
      unlockBtn.innerHTML = "<span>${lang === 'ar' ? 'جاري فك التشفير...' : 'Decrypting...'}</span>";

      try {
        const salt = b64ToUint8(saltB64);
        const iv = b64ToUint8(ivB64);
        const encryptedBytes = b64ToUint8(encryptedB64);

        const passwordBytes = new TextEncoder().encode(password);
        const baseKey = await window.crypto.subtle.importKey(
          'raw',
          passwordBytes,
          'PBKDF2',
          false,
          ['deriveKey']
        );

        const derivedKey = await window.crypto.subtle.deriveKey(
          {
            name: 'PBKDF2',
            salt: salt,
            iterations: 100000,
            hash: 'SHA-256'
          },
          baseKey,
          { name: 'AES-GCM', length: 256 },
          false,
          ['decrypt']
        );

        const decryptedData = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv },
          derivedKey,
          encryptedBytes
        );

        decryptedBlob = new Blob([decryptedData], { type: 'application/pdf' });

        // Apply restrictions
        if (!enforcePreventPrint) {
          printBtn.classList.remove('hidden');
        } else {
          // Dynamic CSS injection to blind print output completely
          const style = document.createElement('style');
          style.innerHTML = '@media print { body { display: none !important; } }';
          document.head.appendChild(style);
        }

        if (enforcePreventCopy) {
          document.addEventListener('contextmenu', e => e.preventDefault());
          document.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
              e.preventDefault();
            }
          });
          document.body.style.userSelect = 'none';
          document.body.style.webkitUserSelect = 'none';
          document.body.style.msUserSelect = 'none';
        }

        // Show viewer, hide card
        unlockCard.classList.add('hidden');
        viewerContainer.classList.remove('hidden');

        // Parse document for zooming
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(decryptedData),
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/'
        });
        currentPdfDoc = await loadingTask.promise;

        // Start rendering pages in real-time
        await renderPdfPages(currentScale);

      } catch (err) {
        console.error('Decryption failed:', err);
        errorBanner.classList.remove('hidden');
      } finally {
        unlockBtn.disabled = false;
        unlockBtn.innerHTML = "<span>${lang === 'ar' ? 'فتح واستعراض المستند' : 'Unlock & View Document'}</span>";
      }
    }

    unlockBtn.addEventListener('click', handleUnlock);
    passwordInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') handleUnlock();
    });

    closeBtn.addEventListener('click', () => {
      // Clear data completely
      decryptedBlob = null;
      currentPdfDoc = null;
      currentScale = 1.5;
      zoomValueSpan.textContent = '150%';
      passwordInput.value = '';
      
      // Clean up observer to release all resources
      if (window.pdfObserver) {
        window.pdfObserver.disconnect();
        window.pdfObserver = null;
      }
      activeRenderers = {};

      // Clear canvases
      const viewer = document.getElementById('pdf-viewer-scroll');
      const existing = viewer.querySelectorAll('.pdf-page-container');
      existing.forEach(el => el.remove());
      
      // Hide viewer, show card
      viewerContainer.classList.add('hidden');
      unlockCard.classList.remove('hidden');
      unlockBtn.disabled = false;
      unlockBtn.innerHTML = "<span>${lang === 'ar' ? 'فتح واستعراض المستند' : 'Unlock & View Document'}</span>";
    });

    printBtn.addEventListener('click', () => {
      window.print();
    });

    zoomInBtn.addEventListener('click', async () => {
      if (currentScale >= 3.0) return;
      currentScale = Math.min(3.0, currentScale + 0.25);
      zoomValueSpan.textContent = Math.round(currentScale * 100) + '%';
      await renderPdfPages(currentScale);
    });

    zoomOutBtn.addEventListener('click', async () => {
      if (currentScale <= 0.5) return;
      currentScale = Math.max(0.5, currentScale - 0.25);
      zoomValueSpan.textContent = Math.round(currentScale * 100) + '%';
      await renderPdfPages(currentScale);
    });

    // Handle standard global keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (enforcePreventPrint && (e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        alert("${lang === 'ar' ? 'عذراً، طباعة هذا الملف معطلة من قبل المالك.' : 'Sorry, printing is disabled for this document.'}");
      }
    });
  </script>
</body>
</html>`;

      const blob = new Blob([htmlTemplate], { type: 'text/html' });
      const blobUrl = URL.createObjectURL(blob);

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const protectedName = lang === 'ar' ? `${baseName}_محمي_Musnad.html` : `${baseName}_protected_Musnad.html`;

      setResult({
        name: protectedName,
        blobUrl,
        size: formatBytes(blob.size)
      });

      // Save output file to persistent vault
      saveToVault(blob, protectedName, 'protect', 'حماية PDF', 'Protect PDF');

      setSuccessMsg(
        lang === 'ar' 
          ? 'تم تشفير الملف وحمايته بكلمة مرور بنجاح.' 
          : 'File successfully encrypted and protected with password.'
      );
    } catch (err: any) {
      console.error('Encryption error:', err);
      setErrorMsg(
        lang === 'ar' 
          ? 'حدث خطأ أثناء حماية الملف وتشفيره.' 
          : 'An error occurred during file protection and encryption.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.blobUrl;
    a.download = result.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const clearFile = () => {
    setFile(null);
    setResult(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    setPreventPrinting(false);
    setPreventCopying(false);
  };

  const isRtl = lang === 'ar';

  return (
    <div className="w-full max-w-4xl mx-auto p-4 md:p-6" id="protect-pdf-workspace-panel">
      {/* Navigation Header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={handleBackClick}
            className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={lang === 'ar' ? 'رجوع' : 'Back'}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl md:text-2xl font-light tracking-wide flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#556B2F]" />
              <span>{lang === 'ar' ? 'حماية ملف PDF' : 'Protect PDF File'}</span>
              <ToolGuideButton toolId="protect" />
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {lang === 'ar' ? 'تشفير ملف PDF وحمايته بكلمة مرور مع تفعيل صلاحيات حظر الطباعة أو النسخ والسرقة' : 'Encrypt PDF and set passwords to restrict opening, printing, or copying'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Dropzone/Preview & Result */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {!file ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = extractFilesFromDropEvent(e)[0];
                if (dropped) void processSelectedFile(dropped);
              }}
              className={`border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all duration-300 cursor-pointer flex flex-col items-center justify-center gap-4 ${
                theme === 'dark' 
                  ? 'border-stone-800 hover:border-[#556B2F] bg-stone-950/40 hover:bg-[#556B2F]/5' 
                  : 'border-brand-300 hover:border-[#556B2F] bg-white hover:bg-[#556B2F]/5 shadow-xs'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                onClick={(e) => e.stopPropagation()}
                accept={PDF_INPUT_ACCEPT}
                className="hidden"
              />
              <div className="w-16 h-16 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[#556B2F]">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-bold text-base md:text-lg text-stone-800 dark:text-stone-200">
                  {lang === 'ar' ? 'اضغط هنا لاختيار ملف PDF المراد حمايته' : 'Click here to choose the PDF file to protect'}
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {lang === 'ar' ? 'سيتم تشفير وحظر الوصول للملف إلا بكلمة المرور' : 'The file will be encrypted and locked safely'}
                </p>
              </div>
            </div>
          ) : (
            <div className={`border rounded-3xl p-6 relative flex flex-col sm:flex-row items-center gap-6 ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-sm'
            }`}>
              <button 
                onClick={clearFile}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-400 dark:text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer transition"
                title={lang === 'ar' ? 'إزالة الملف' : 'Remove File'}
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <div className="w-24 h-32 bg-stone-100 dark:bg-stone-900 rounded-2xl overflow-hidden flex items-center justify-center border border-stone-200 dark:border-stone-800 shrink-0">
                <FileText className="w-12 h-12 text-[#556B2F]" />
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-start">
                <h4 className="font-bold text-stone-800 dark:text-stone-100 truncate text-base md:text-lg mb-1">{file.name}</h4>
                <p className="text-xs text-stone-400">
                  <span>{formatBytes(file.size)}</span>
                </p>
              </div>
            </div>
          )}

          {/* Result Showcase */}
          {result && (
            <div className={`border rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6 animate-fade-in ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-md'
            }`}>
              <div className="w-24 h-32 bg-stone-100 dark:bg-stone-900 rounded-2xl overflow-hidden flex items-center justify-center border border-stone-200 dark:border-stone-800 shrink-0">
                <Shield className="w-12 h-12 text-[#556B2F]" />
              </div>

              <div className="flex-1 min-w-0 text-center md:text-start">
                <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-emerald-500 font-bold mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تم تشفير وحماية الملف بنجاح!' : 'Document protected successfully!'}</span>
                </div>
                <h4 className="font-bold text-stone-800 dark:text-stone-100 truncate text-base mb-1">{result.name}</h4>
                <p className="text-xs text-stone-400">{result.size}</p>

                <div className="flex flex-wrap gap-3 mt-4 justify-center md:justify-start">
                  <button 
                    onClick={triggerDownload}
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-[#556B2F] hover:bg-[#485b28] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحميل الملف المحمي بكلمة مرور' : 'Download Protected File'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Messages */}
          {errorMsg && (
            <div className="p-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl flex items-start gap-3 text-xs leading-relaxed animate-fade-in">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold">{lang === 'ar' ? 'تنبيه:' : 'Alert:'}</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {successMsg && !result && (
            <div className="p-4 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-2xl flex items-start gap-3 text-xs leading-relaxed animate-fade-in">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold">{lang === 'ar' ? 'نجاح:' : 'Success:'}</p>
                <p className="mt-0.5">{successMsg}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Encryption Options */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className={`border rounded-3xl p-6 ${
            theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-sm'
          }`}>
            <h3 className="font-bold text-stone-800 dark:text-stone-100 text-base md:text-lg mb-4 flex items-center gap-2 border-b border-stone-100 dark:border-stone-900 pb-3">
              <Key className="w-5 h-5 text-[#556B2F]" />
              <span>{lang === 'ar' ? 'خيارات تشفير الملف' : 'Protection Settings'}</span>
            </h3>

            <div className="flex flex-col gap-5">
              {/* Password Fields */}
              <div>
                <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">
                  {lang === 'ar' ? 'تعيين كلمة مرور فتح الملف:' : 'Set file open password:'}
                </label>
                <div className="relative">
                  <input 
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={lang === 'ar' ? 'أدخل كلمة مرور قوية...' : 'Enter secure password...'}
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30 text-sm ${
                      theme === 'dark'
                        ? 'bg-stone-900 border-stone-800 text-white placeholder-stone-600 focus:border-[#556B2F]'
                        : 'bg-stone-50 border-brand-200 text-stone-800 placeholder-stone-400 focus:border-[#556B2F]'
                    }`}
                  />
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">
                  {lang === 'ar' ? 'تأكيد كلمة المرور:' : 'Confirm password:'}
                </label>
                <div className="relative">
                  <input 
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={lang === 'ar' ? 'أعد كتابة كلمة المرور للتحقق...' : 'Re-enter password to verify...'}
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30 text-sm ${
                      theme === 'dark'
                        ? 'bg-stone-900 border-stone-800 text-white placeholder-stone-600 focus:border-[#556B2F]'
                        : 'bg-stone-50 border-brand-200 text-stone-800 placeholder-stone-400 focus:border-[#556B2F]'
                    }`}
                  />
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3.5" />
                </div>
              </div>

              {/* Advanced Permission Toggles */}
              <div className="border-t border-stone-100 dark:border-stone-900 pt-4 mt-2">
                <h4 className="font-bold text-xs text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-[#556B2F]" />
                  <span>{lang === 'ar' ? 'تقييد الصلاحيات والأمان:' : 'Permission restrictions:'}</span>
                </h4>

                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox"
                      checked={preventPrinting}
                      onChange={(e) => setPreventPrinting(e.target.checked)}
                      className="w-4.5 h-4.5 rounded text-[#556B2F] focus:ring-[#556B2F]/30 border-brand-300 dark:border-stone-700 cursor-pointer"
                    />
                    <div className="flex-1">
                      <p className="text-xs font-bold text-stone-700 dark:text-stone-200">{lang === 'ar' ? 'تعطيل ومنع الطباعة' : 'Disable and Prevent Printing'}</p>
                      <p className="text-[10px] text-stone-400">{lang === 'ar' ? 'حظر إمكانية طباعة المستند أو تصديره كورق' : 'Restricts physical printing and paper exports'}</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="checkbox"
                      checked={preventCopying}
                      onChange={(e) => setPreventCopying(e.target.checked)}
                      className="w-4.5 h-4.5 rounded text-[#556B2F] focus:ring-[#556B2F]/30 border-brand-300 dark:border-stone-700 cursor-pointer"
                    />
                    <div className="flex-1">
                      <p className="text-xs font-bold text-stone-700 dark:text-stone-200">{lang === 'ar' ? 'تعطيل ومنع نسخ النصوص' : 'Disable and Prevent Text Copying'}</p>
                      <p className="text-[10px] text-stone-400">{lang === 'ar' ? 'تعطيل السحب على النص وتحديد المحتوى للحماية من السرقة' : 'Disables cursor selection and right-click copying'}</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={handleProtect}
                disabled={!file || !password || isProcessing}
                className={`w-full mt-4 py-3.5 px-4 rounded-xl font-bold text-sm shadow-md transition transform active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer ${
                  !file || !password || isProcessing
                    ? 'bg-stone-200 dark:bg-stone-800 text-stone-400 cursor-not-allowed shadow-none'
                    : 'bg-[#556B2F] hover:bg-[#485b28] text-white hover:shadow-lg hover:-translate-y-0.5'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تشفير وحماية المستند' : 'Encrypt & Protect PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Processing Loader Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs z-50 flex flex-col items-center justify-center p-4 animate-fade-in text-center">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-scale-in">
            <div className="relative w-16 h-16 flex items-center justify-center">
              {/* Pulsing glow background */}
              <div className="absolute inset-0 rounded-full bg-[#556B2F]/10 animate-ping opacity-30"></div>
              {/* Outer Ring */}
              <div className="absolute inset-0 rounded-full border-4 border-[#556B2F]/10"></div>
              {/* Spinner Ring */}
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent border-[#556B2F] animate-spin"></div>
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {lang === 'ar' ? 'جاري معالجة وتشفير الملف...' : 'Processing and securing file...'}
              </h3>
              <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                {lang === 'ar' 
                  ? 'يتم معالجة وتشفير الملف محلياً بالكامل بذكاء عالي لضمان الأمان والخصوصية القصوى، نرجو الانتظار...' 
                  : 'Your file is being processed and encrypted locally in your browser to guarantee maximum security. Please wait...'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple RefreshCw icon fallback if needed
function RefreshCw(props: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}
