import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { initPdfWorker } from './pdfWorkerSetup';

// Initialize PDF.js workerSrc safely
initPdfWorker();

// Helper to escape XML characters
function cleanXmlString(text: string): string {
  if (!text) return '';
  return text.replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD]/g, '');
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const encodeRtfUnicode = (text: string): string => {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    if (charCode > 127) {
      const signedCode = charCode > 32767 ? charCode - 65536 : charCode;
      result += `\\u${signedCode}?`;
    } else if (text[i] === '\n') {
      result += '\\par\n';
    } else if (text[i] === '\\' || text[i] === '{' || text[i] === '}') {
      result += '\\' + text[i];
    } else {
      result += text[i];
    }
  }
  return result;
};

const makeRtfDocument = (title: string, text: string) => {
  const encodedTitle = encodeRtfUnicode(title);
  const encodedBody = encodeRtfUnicode(text);
  return `{\\rtf1\\ansi\\ansicpg1256\\deff0\\deflang1025{\\fonttbl{\\f0\\fnil\\fcharset178 Arial;}}\n` +
         `{\\info{\\title ${encodedTitle}}{\\author MusnadPDF}}\n` +
         `\\paperw11906\\paperh16840\\margl1440\\margr1440\\margt1440\\margb1440\\rtlch\\f0\\fs28\n` +
         `${encodedBody}\n}`;
};

const makeOdtContentXml = (title: string, pages: string[]) => {
  let pXml = '';
  pages.forEach((pageText, idx) => {
    pXml += `<text:p text:style-name="ArabicTitle">--- الصفحة ${idx + 1} ---</text:p>`;
    const paragraphs = pageText.split('\n');
    paragraphs.forEach(p => {
      const trimmed = p.trim();
      if (!trimmed) return;
      const safeText = escapeXml(cleanXmlString(trimmed));
      pXml += `<text:p text:style-name="ArabicP">${safeText}</text:p>`;
    });
  });

  const safeTitle = escapeXml(cleanXmlString(title));

  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content 
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" 
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" 
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" 
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="ArabicP" style:family="paragraph" style:class="text">
      <style:paragraph-properties fo:text-align="end" style:writing-mode="rl-tb"/>
    </style:style>
    <style:style style:name="ArabicTitle" style:family="paragraph" style:class="text">
      <style:paragraph-properties fo:text-align="center" style:writing-mode="rl-tb"/>
      <style:text-properties fo:font-size="14pt" fo:font-weight="bold"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>
      <text:p text:style-name="ArabicTitle">${safeTitle}</text:p>
      ${pXml}
    </office:text>
  </office:body>
</office:document-content>`;
};

const makeEpubContentHtml = (title: string, pages: string[]) => {
  let pagesHtml = '';
  pages.forEach((pageText, idx) => {
    const trimmedPage = pageText.trim();
    const paras = trimmedPage
      .split('\n')
      .filter(p => p.trim())
      .map(p => {
        const safeP = escapeXml(cleanXmlString(p));
        return `<p>${safeP}</p>`;
      })
      .join('\n');
    
    pagesHtml += `
      <div style="margin-bottom: 2.5em; border-bottom: 1px dashed #cccccc; padding-bottom: 1.5em;">
        <h2 style="font-size: 1.2em; color: #5a5a40; margin-bottom: 1em;">الصفحة ${idx + 1}</h2>
        ${paras || '<p style="color: #999; font-style: italic;">صفحة فارغة</p>'}
      </div>
    `;
  });

  const safeTitle = escapeXml(cleanXmlString(title));

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" dir="rtl" xml:lang="ar">
<head>
  <title>${safeTitle}</title>
  <style>
    body { font-family: sans-serif; direction: rtl; text-align: right; padding: 5%; background-color: #ffffff; color: #000000; }
    h1 { text-align: center; color: #5a5a40; margin-bottom: 1.5em; }
    p { margin-bottom: 1em; line-height: 1.6; font-size: 1.1em; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  ${pagesHtml}
</body>
</html>`;
};

const makeFb2Xml = (title: string, pages: string[]) => {
  const safeTitle = escapeXml(cleanXmlString(title));
  let fbParagraphs = '';
  pages.forEach((pageText, idx) => {
    fbParagraphs += `<title><p>--- الصفحة ${idx + 1} ---</p></title>\n`;
    const paragraphs = pageText.split('\n');
    paragraphs.forEach(p => {
      const trimmed = p.trim();
      if (!trimmed) return;
      const safeText = escapeXml(cleanXmlString(trimmed));
      fbParagraphs += `<p>${safeText}</p>\n`;
    });
  });

  return `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <book-title>${safeTitle}</book-title>
      <lang>ar</lang>
    </title-info>
  </description>
  <body>
    <section>
      <title><p>${safeTitle}</p></title>
      ${fbParagraphs}
    </section>
  </body>
</FictionBook>`;
};

// Listen for messages from the main thread
self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === 'extract') {
    const { arrayBuffer } = payload;
    try {
      // Configure PDF.js to NOT spawn a nested worker since we are already in a worker
      let pdf: any = null;
      try {
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/'
        });
        pdf = await loadingTask.promise;
      } catch (docErr) {
        console.warn('Converter worker PDF load notice, resetting workerSrc and retrying:', docErr);
        pdfjsLib.GlobalWorkerOptions.workerSrc = '';
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/'
        });
        pdf = await loadingTask.promise;
      }
      
      const total = pdf.numPages;
      const pages: string[] = [];

      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        // Filter out items without string representation
        const textItems = textContent.items.filter((item: any) => item.str !== undefined) as any[];
        
        // Group items by their Y coordinate with a small tolerance
        const linesMap: { [key: number]: any[] } = {};
        for (const item of textItems) {
          const y = item.transform && item.transform[5] !== undefined ? Math.round(item.transform[5] * 2) / 2 : 0;
          let foundGroup = false;
          for (const lineY of Object.keys(linesMap).map(Number)) {
            if (Math.abs(lineY - y) < 4) {
              linesMap[lineY].push(item);
              foundGroup = true;
              break;
            }
          }
          if (!foundGroup) {
            linesMap[y] = [item];
          }
        }

        // Sort lines from top to bottom (descending Y)
        const sortedY = Object.keys(linesMap).map(Number).sort((a, b) => b - a);
        const pageLines: string[] = [];

        for (const y of sortedY) {
          const lineItems = linesMap[y];
          const hasArabic = lineItems.some(it => /[\u0600-\u06FF]/.test(it.str));
          
          // Sort items by X coordinate
          lineItems.sort((a, b) => {
            const xA = a.transform ? a.transform[4] : 0;
            const xB = b.transform ? b.transform[4] : 0;
            return hasArabic ? xB - xA : xA - xB;
          });

          const lineStr = lineItems.map(it => it.str).join(' ').replace(/\s+/g, ' ').trim();
          if (lineStr) {
            pageLines.push(lineStr);
          }
        }

        // Fallback if structured parsing yields nothing but we have raw text items
        if (pageLines.length === 0 && textItems.length > 0) {
          pageLines.push(textItems.map(it => it.str).join(' '));
        }

        const pageText = pageLines.join('\n').trim();
        pages.push(pageText);

        // Post progress update
        self.postMessage({
          type: 'progress',
          payload: {
            current: i,
            total,
            text: pageText
          }
        });
      }

      self.postMessage({
        type: 'extract_done',
        payload: { pages }
      });

    } catch (err: any) {
      self.postMessage({
        type: 'error',
        payload: { message: err.message || 'خطأ غير معروف أثناء استخراج النص' }
      });
    }
  }

  if (type === 'convert') {
    const { pages, format, title } = payload;
    try {
      const sourceText = pages.join('\n\n');
      let resultData: any;
      let mime = 'text/plain;charset=utf-8';
      let extension = '.txt';

      if (format === 'DOCX') {
        const paragraphs = sourceText.split('\n');
        const docChildren: Paragraph[] = [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 300 },
            children: [
              new TextRun({
                text: title,
                bold: true,
                size: 32, // 16pt
                font: "Arial",
                color: "2D2D2D",
              }),
            ],
          }),
        ];

        paragraphs.forEach(p => {
          const trimmed = p.trim();
          if (!trimmed) {
            docChildren.push(new Paragraph({ spacing: { after: 100 } }));
            return;
          }
          
          const isArabic = /[\u0600-\u06FF]/.test(trimmed);

          docChildren.push(
            new Paragraph({
              alignment: isArabic ? AlignmentType.RIGHT : AlignmentType.LEFT,
              spacing: { after: 120 },
              bidirectional: isArabic,
              children: [
                new TextRun({
                  text: trimmed,
                  size: 24, // 12pt
                  font: "Arial",
                  color: "1A1A1A"
                }),
              ],
            })
          );
        });

        const doc = new Document({
          sections: [
            {
              properties: {},
              children: docChildren,
            },
          ],
        });

        const docBlob = await Packer.toBlob(doc);
        resultData = await docBlob.arrayBuffer();
        mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        extension = '.docx';
      } else if (format === 'TXT') {
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + sourceText;
        mime = 'text/plain;charset=utf-8';
        extension = '.txt';
      } else if (format === 'MD') {
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + `# ${title}\n\n_تم الاستخراج والتحويل تلقائياً بواسطة منصة MusnadPDF_:\n\n` + sourceText;
        mime = 'text/markdown;charset=utf-8';
        extension = '.md';
      } else if (format === 'HTML') {
        let htmlPages = '';
        pages.forEach((p: string, idx: number) => {
          const cleanP = p.trim();
          const pageParas = cleanP
            .split('\n')
            .filter(line => line.trim())
            .map(line => `<p>${escapeXml(cleanXmlString(line))}</p>`)
            .join('\n');
          
          htmlPages += `<div class="page-container" id="page-${idx + 1}"><h2 class="page-title">الصفحة ${idx + 1}</h2>\n${pageParas || '<p style="color: #999; font-style: italic;">صفحة فارغة</p>'}</div>\n`;
        });

        const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>${escapeXml(cleanXmlString(title))}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8f9fa; color: #2d3748; padding: 40px; direction: rtl; text-align: right; }
    .page-container { background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 40px; margin-bottom: 30px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
    .page-title { color: #5a5a40; border-bottom: 2px solid #5a5a40; padding-bottom: 8px; font-size: 1.1rem; margin-bottom: 24px; }
    p { line-height: 1.8; margin-bottom: 16px; font-size: 1.05rem; text-align: justify; }
    .footer { text-align: center; font-size: 0.8rem; color: #a0aec0; margin-top: 40px; }
  </style>
</head>
<body>
  ${htmlPages}
  <div class="footer">توليد تلقائي آمن بالكامل عبر منصة MusnadPDF</div>
</body>
</html>`;
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + html;
        mime = 'text/html;charset=utf-8';
        extension = '.html';
      } else if (format === 'XML') {
        let xmlPages = '';
        pages.forEach((p: string, idx: number) => {
          const cleanP = escapeXml(cleanXmlString(p));
          xmlPages += `  <page number="${idx + 1}">\n    <content>${cleanP.trim()}</content>\n  </page>\n`;
        });
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<document>\n  <metadata>\n    <title>${escapeXml(cleanXmlString(title))}</title>\n    <producer>MusnadPDF Converter</producer>\n  </metadata>\n<pages>\n${xmlPages}</pages>\n</document>`;
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + xml;
        mime = 'application/xml;charset=utf-8';
        extension = '.xml';
      } else if (format === 'FB2') {
        const fb2Text = makeFb2Xml(title, pages);
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + fb2Text;
        mime = 'application/fb2+xml;charset=utf-8';
        extension = '.fb2';
      } else if (format === 'TEX') {
        const cleanTexText = cleanXmlString(sourceText)
          .replace(/%/g, '\\%')
          .replace(/_/g, '\\_')
          .replace(/#/g, '\\#')
          .replace(/&/g, '\\&')
          .replace(/{/g, '\\{')
          .replace(/}/g, '\\}')
          .split(/--- الصفحة \d+ ---/)
          .join('\n\\newpage\n');
        const tex = `\\documentclass{article}\n\\usepackage[utf8]{inputenc}\n\\title{${title}}\n\\author{MusnadPDF}\n\\date{\\today}\n\\begin{document}\n\\maketitle\n${cleanTexText}\n\\end{document}`;
        const utf8Bom = '\uFEFF';
        resultData = utf8Bom + tex;
        mime = 'application/x-tex;charset=utf-8';
        extension = '.tex';
      } else if (format === 'RTF' || format === 'DOC') {
        resultData = makeRtfDocument(title, sourceText);
        mime = format === 'DOC' ? 'application/msword' : 'application/rtf;charset=utf-8';
        extension = format === 'DOC' ? '.doc' : '.rtf';
      } else if (format === 'ODT') {
        const zip = new JSZip();
        zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });
        zip.file('META-INF/manifest.xml', `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">
  <manifest:file-entry manifest:media-type="application/vnd.oasis.opendocument.text" manifest:full-path="/"/>
  <manifest:file-entry manifest:media-type="text/xml" manifest:full-path="content.xml"/>
</manifest:manifest>`);
        zip.file('content.xml', makeOdtContentXml(title, pages));
        
        const zipBlob = await zip.generateAsync({ type: 'arraybuffer' });
        resultData = zipBlob;
        mime = 'application/vnd.oasis.opendocument.text';
        extension = '.odt';
      } else if (format === 'EPUB' || format === 'MOBI') {
        const zip = new JSZip();
        zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
        zip.file('META-INF/container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);
        zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(cleanXmlString(title))}</dc:title>
    <dc:language>ar</dc:language>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="content" href="content.html" media-type="application/xhtml+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="content"/>
  </spine>
</package>`);
        zip.file('OEBPS/toc.ncx', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:12345"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escapeXml(cleanXmlString(title))}</text></docTitle>
  <navMap>
    <navPoint id="navpoint-1" playOrder="1">
      <navLabel><text>Content</text></navLabel>
      <content src="content.html"/>
    </navPoint>
  </navMap>
</ncx>`);
        zip.file('OEBPS/content.html', makeEpubContentHtml(title, pages));
        
        const zipBlob = await zip.generateAsync({ type: 'arraybuffer' });
        resultData = zipBlob;
        mime = format === 'MOBI' ? 'application/x-mobipocket-ebook' : 'application/epub+zip';
        extension = format === 'MOBI' ? '.mobi' : '.epub';
      }

      // If text/string format, convert to arraybuffer for Transferable object performance
      if (typeof resultData === 'string') {
        const encoder = new TextEncoder();
        const typedArray = encoder.encode(resultData);
        resultData = typedArray.buffer;
      }

      (self as any).postMessage({
        type: 'convert_done',
        payload: {
          arrayBuffer: resultData,
          mime,
          extension
        }
      }, [resultData]);

    } catch (err: any) {
      self.postMessage({
        type: 'error',
        payload: { message: err.message || 'خطأ غير معروف أثناء معالجة الملف وتحويله' }
      });
    }
  }
};
