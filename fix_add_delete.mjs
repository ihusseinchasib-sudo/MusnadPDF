import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldAddDelete = `  // Add Page
  const handleAddPage = () => {
    if (!activeDoc) return;
    const newPage: PageContent = {
      id: \`page_\${Date.now()}_\${activeDoc.pages.length + 1}\`,
      htmlContent: \`<p dir="\${isRtl ? 'rtl' : 'ltr'}" style="text-align: \${isRtl ? 'right' : 'left'}; font-size: 16px; line-height: 1.8;">\${lang === 'ar' ? 'صفحة جديدة...' : 'New page...'}</p>\`,
      backgroundColor: '#FFFFFF'
    };
    const updatedDoc = {
      ...activeDoc,
      pages: [...activeDoc.pages, newPage]
    };
    triggerAutoSave(updatedDoc, true);
    setActivePageIndex(updatedDoc.pages.length - 1);
  };

  // Delete Page
  const handleDeletePage = (pageIdx: number) => {
    if (!activeDoc || activeDoc.pages.length <= 1) return;
    const updatedPages = activeDoc.pages.filter((_, idx) => idx !== pageIdx);
    const updatedDoc = { ...activeDoc, pages: updatedPages };
    triggerAutoSave(updatedDoc, true);
    setActivePageIndex(Math.max(0, pageIdx - 1));
  };`;

const newAddDelete = `  // Add Page
  const handleAddPage = () => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    const newPage: PageContent = {
      id: \`page_\${Date.now()}_\${currentDoc.pages.length + 1}\`,
      htmlContent: \`<p dir="\${isRtl ? 'rtl' : 'ltr'}" style="text-align: \${isRtl ? 'right' : 'left'}; font-size: 16px; line-height: 1.8;">\${lang === 'ar' ? 'صفحة جديدة...' : 'New page...'}</p>\`,
      backgroundColor: '#FFFFFF'
    };
    const updatedDoc = {
      ...currentDoc,
      pages: [...currentDoc.pages, newPage]
    };
    triggerAutoSave(updatedDoc, true);
    setActivePageIndex(updatedDoc.pages.length - 1);
  };

  // Delete Page
  const handleDeletePage = (pageIdx: number) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc || currentDoc.pages.length <= 1) return;
    const updatedPages = currentDoc.pages.filter((_, idx) => idx !== pageIdx);
    const updatedDoc = { ...currentDoc, pages: updatedPages };
    triggerAutoSave(updatedDoc, true);
    setActivePageIndex(Math.max(0, pageIdx - 1));
  };`;

code = code.replace(oldAddDelete, newAddDelete);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
