import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Add state
const stateOld = `  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);`;

const stateNew = `  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);`;

code = code.replace(stateOld, stateNew);

const btnOld = `                onClick={() => {
                  const currentDoc = activeDocRef.current || activeDoc;
                  if (!currentDoc || currentDoc.pages.length <= 1) {
                    alert(lang === 'ar' ? 'لا يمكن حذف الصفحة الوحيدة في المستند.' : 'Cannot delete the only page in the document.');
                    return;
                  }
                  setShowDeleteConfirm(true);
                }}`;

const btnNew = `                onClick={() => {
                  const currentDoc = activeDocRef.current || activeDoc;
                  if (!currentDoc || currentDoc.pages.length <= 1) {
                    setToastMessage(lang === 'ar' ? 'لا يمكن حذف الصفحة الوحيدة في المستند' : 'Cannot delete the only page in the document');
                    setTimeout(() => setToastMessage(null), 3000);
                    return;
                  }
                  setShowDeleteConfirm(true);
                }}`;

code = code.replace(btnOld, btnNew);

const toastRenderOld = `      {/* MODAL 3: DELETE PAGE CONFIRMATION */}`;
const toastRenderNew = `      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
          <div className="bg-stone-900 text-white px-4 py-2 rounded-full text-sm font-semibold shadow-xl border border-stone-700 text-center">
            {toastMessage}
          </div>
        </div>
      )}
      
      {/* MODAL 3: DELETE PAGE CONFIRMATION */}`;

code = code.replace(toastRenderOld, toastRenderNew);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
