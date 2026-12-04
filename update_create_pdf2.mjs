import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const exportOld = `      pdf.save(\`\${activeDoc.title.replace(/\\s+/g, '_')}.pdf\`);
    } catch (err) {
      console.error('PDF export error:', err);
      alert(lang === 'ar' ? 'حدث خطأ أثناء تصدير ملف الـ PDF.' : 'Failed to export PDF.');
    } finally {
      setIsExporting(false);
    }
  };`;
const exportNew = `      pdf.save(\`\${activeDoc.title.replace(/\\s+/g, '_')}.pdf\`);
    } catch (err) {
      console.error('PDF export error:', err);
      alert(lang === 'ar' ? 'حدث خطأ أثناء تصدير ملف الـ PDF.' : 'Failed to export PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportToNumbering = async () => {
    if (!activeDoc || !onSwitchToNumbering) return;
    setIsExporting(true);

    try {
      const widthMm = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
      const heightMm = activeDoc.orientation === 'landscape' ? activeDoc.widthMm : activeDoc.heightMm;

      const pdf = new jsPDF({
        orientation: activeDoc.orientation,
        unit: 'mm',
        format: [widthMm, heightMm]
      });

      for (let i = 0; i < activeDoc.pages.length; i++) {
        const pageEl = pageWrapperRefs.current[i];
        if (!pageEl) continue;
        
        window.getSelection()?.removeAllRanges();
        const originalTransform = pageEl.style.transform;
        pageEl.style.transform = 'none';

        if (i > 0) {
          pdf.addPage([widthMm, heightMm], activeDoc.orientation);
        }

        const canvas = await html2canvas(pageEl, {
          scale: 2.5,
          useCORS: true,
          logging: false,
          backgroundColor: activeDoc.pages[i].backgroundColor || '#FFFFFF'
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');
        pageEl.style.transform = originalTransform;
      }

      const pdfBlob = pdf.output('blob');
      const file = new File([pdfBlob], \`\${activeDoc.title.replace(/\\s+/g, '_')}.pdf\`, { type: 'application/pdf' });
      onSwitchToNumbering(file);
    } catch (err) {
      console.error('PDF export to numbering error:', err);
      alert(lang === 'ar' ? 'حدث خطأ أثناء معالجة المستند.' : 'Failed to process document.');
    } finally {
      setIsExporting(false);
    }
  };`;

code = code.replace(exportOld, exportNew);

const btnOld = `              {/* Direct Save & Export PDF */}
              <button
                onClick={handleExportPDF}
                disabled={isExporting}
                className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? (lang === 'ar' ? 'جاري التصدير...' : 'Exporting...') : (lang === 'ar' ? 'حفظ وتصدير PDF' : 'Save & Export PDF')}</span>
              </button>`;

const btnNew = `              {/* Direct Save & Export PDF */}
              <div className="flex items-center gap-2">
                {onSwitchToNumbering && (
                  <button
                    onClick={handleExportToNumbering}
                    disabled={isExporting}
                    className="px-4 py-2.5 bg-stone-800 hover:bg-stone-900 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    <FileDigit className="w-4 h-4" />
                    <span className="hidden sm:inline">{isExporting ? (lang === 'ar' ? 'جاري التصدير...' : 'Processing...') : (lang === 'ar' ? 'ترقيم الصفحات' : 'Number Pages')}</span>
                  </button>
                )}
                <button
                  onClick={handleExportPDF}
                  disabled={isExporting}
                  className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExporting ? (lang === 'ar' ? 'جاري التصدير...' : 'Exporting...') : (lang === 'ar' ? 'حفظ وتصدير PDF' : 'Save & Export PDF')}</span>
                </button>
              </div>`;

code = code.replace(btnOld, btnNew);

const pageNavOld = `            {activeDoc.pages.length > 15 ? (
              <select 
                value={activePageIndex}
                onChange={(e) => setActivePageIndex(Number(e.target.value))}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 focus:outline-none"
              >
                {activeDoc.pages.map((_, idx) => (
                  <option key={idx} value={idx}>
                    {lang === 'ar' ? 'صفحة' : 'Page'} {idx + 1}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-1 overflow-x-auto max-w-[200px] sm:max-w-md no-scrollbar">
                {activeDoc.pages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePageIndex(idx)}
                    className={\`min-w-[28px] h-7 rounded-lg transition font-bold \${
                      activePageIndex === idx
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                    }\`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            )}`;

const pageNavNew = `            {activeDoc.pages.length > 15 ? (
              <select 
                value={activePageIndex}
                onChange={(e) => setActivePageIndex(Number(e.target.value))}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 focus:outline-none font-bold min-w-[100px]"
              >
                {activeDoc.pages.map((_, idx) => (
                  <option key={idx} value={idx}>
                    {lang === 'ar' ? 'صفحة' : 'Page'} {idx + 1}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-1 overflow-x-auto max-w-[200px] sm:max-w-md no-scrollbar">
                {activeDoc.pages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePageIndex(idx)}
                    className={\`min-w-[28px] h-7 rounded-lg transition font-bold \${
                      activePageIndex === idx
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                    }\`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            )}`;

code = code.replace(pageNavOld, pageNavNew);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
