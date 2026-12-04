import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldStart = `  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (!drawingMode) return;
    isDrawingRef.current = true;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };`;

const newStart = `  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (!drawingMode) return;
    isDrawingRef.current = true;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    ctx.beginPath();
    ctx.moveTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
  };`;

const oldDraw = `  const draw = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (!drawingMode || !isDrawingRef.current) return;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };`;

const newDraw = `  const draw = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (!drawingMode || !isDrawingRef.current) return;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth * Math.max(scaleX, scaleY);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
    ctx.stroke();
  };`;

code = code.replace(oldStart, newStart);
code = code.replace(oldDraw, newDraw);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
