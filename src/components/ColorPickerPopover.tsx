import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import tinycolor from 'tinycolor2';
import { X, Check, Pipette, LayoutGrid, SlidersHorizontal, Share2, Square, Circle } from 'lucide-react';

interface ColorPickerPopoverProps {
  color: string;
  onChange: (newColor: string) => void;
  lang?: string;
  theme: 'light' | 'dark';
  title?: string;
  customTrigger?: (openModal: () => void) => React.ReactNode;
  isOpenExternal?: boolean;
  onCloseExternal?: () => void;
}

type TabType = 'swatches' | 'value' | 'harmony' | 'classic' | 'wheel';

const DEFAULT_SWATCHES = [
  '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', 
  '#03A9F4', '#00BCD4', '#009688', '#4CAF50', '#8BC34A', '#CDDC39', 
  '#FFEB3B', '#FFC107', '#FF9800', '#FF5722', '#795548', '#9E9E9E', 
  '#607D8B', '#000000', '#FFFFFF'
];

/**
 * Pure Native Canvas Color Wheel Component (No external dependencies)
 */
function NativeColorWheel({
  hue,
  saturation,
  onChange,
  size = 280
}: {
  hue: number;
  saturation: number;
  onChange: (h: number, s: number) => void;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingRef = useRef(false);

  // Render the circular color wheel gradient
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const radius = size / 2;
    const cx = radius;
    const cy = radius;

    ctx.clearRect(0, 0, size, size);

    // Render hue-saturation conic gradient using radial segments
    const numSlices = 360;
    for (let angle = 0; angle < numSlices; angle++) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle = ((angle + 1) * Math.PI) / 180;

      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, `hsl(${angle}, 100%, 50%)`);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }, [size]);

  // Handle touch / mouse coordinate mapping
  const handleInteraction = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const radius = size / 2;
    const x = clientX - rect.left - radius;
    const y = clientY - rect.top - radius;

    // Calculate angle in degrees (0 to 360)
    let angleRad = Math.atan2(y, x);
    if (angleRad < 0) angleRad += 2 * Math.PI;
    const h = (angleRad * 180) / Math.PI;

    // Calculate distance from center (saturation 0 to 1)
    const dist = Math.sqrt(x * x + y * y);
    const s = Math.min(1, dist / radius);

    onChange(Math.round(h), s);
  }, [size, onChange]);

  const onPointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    handleInteraction(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    handleInteraction(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  // Calculate handle position on the wheel
  const radius = size / 2;
  const angleRad = (hue * Math.PI) / 180;
  const handleDist = saturation * radius;
  const handleX = radius + handleDist * Math.cos(angleRad);
  const handleY = radius + handleDist * Math.sin(angleRad);

  return (
    <div 
      className="relative select-none touch-none cursor-crosshair flex items-center justify-center rounded-full p-2 bg-stone-900 border-2 border-stone-800 shadow-2xl"
      style={{ width: size + 16, height: size + 16 }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="rounded-full shadow-inner"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      {/* Handle Marker */}
      <div
        className="absolute w-6 h-6 rounded-full border-2 border-white shadow-lg pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-transform"
        style={{
          left: handleX + 8,
          top: handleY + 8,
          backgroundColor: `hsl(${hue}, ${Math.round(saturation * 100)}%, 50%)`
        }}
      />
    </div>
  );
}

/**
 * Pure Native 2D Saturation / Value Area Picker
 */
function NativeClassicPicker({
  hue,
  saturation,
  value,
  onChange
}: {
  hue: number;
  saturation: number;
  value: number;
  onChange: (s: number, v: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const handleInteraction = useCallback((clientX: number, clientY: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));

    const s = x / rect.width;
    const v = 1 - y / rect.height;

    onChange(s, v);
  }, [onChange]);

  const onPointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    handleInteraction(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    handleInteraction(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative w-full h-[240px] sm:h-[280px] rounded-2xl overflow-hidden cursor-crosshair select-none touch-none border-2 border-stone-800 shadow-2xl"
      style={{ backgroundColor: `hsl(${hue}, 100%, 50%)` }}
    >
      {/* White gradient (horizontal: left to right) */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }}
      />
      {/* Black gradient (vertical: top to bottom) */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(to top, #000000, transparent)' }}
      />
      {/* Handle Marker */}
      <div
        className="absolute w-6 h-6 rounded-full border-2 border-white shadow-xl pointer-events-none -translate-x-1/2 -translate-y-1/2 ring-2 ring-black/40"
        style={{
          left: `${saturation * 100}%`,
          top: `${(1 - value) * 100}%`,
          backgroundColor: tinycolor({ h: hue, s: saturation, v: value }).toHexString()
        }}
      />
    </div>
  );
}

export function ColorPickerPopover({ color, onChange, lang, theme, title, customTrigger, isOpenExternal, onCloseExternal }: ColorPickerPopoverProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalIsOpen;

  const handleClose = () => {
    setInternalIsOpen(false);
    if (onCloseExternal) onCloseExternal();
  };

  const handleOpen = () => {
    setInternalIsOpen(true);
  };

  const [tempColor, setTempColor] = useState(color);
  const [activeTab, setActiveTab] = useState<TabType>('classic');
  const [savedSwatches, setSavedSwatches] = useState<string[]>(DEFAULT_SWATCHES);
  
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const initialColorRef = useRef<string>(color);

  // Sync initial color when opening, but don't overwrite if user is interacting
  useEffect(() => {
    if (isOpen) {
      setTempColor(color);
      initialColorRef.current = color;
    }
  }, [isOpen, color]);

  const handleColorChange = useCallback((newColor: string) => {
    setTempColor(newColor);
    
    const now = Date.now();
    // Throttle parent onChange to ~60fps to prevent lag
    if (now - lastUpdateRef.current > 16) {
      onChange(newColor);
      lastUpdateRef.current = now;
    }
    
    // Ensure final precise value is sent when dragging stops
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      onChange(newColor);
    }, 50);
  }, [onChange]);

  const isRtl = lang === 'ar' || lang === 'fa' || lang === 'ms_jawi';

  const t = {
    wheel: isRtl ? 'عجلة' : 'Wheel',
    classic: isRtl ? 'كلاسيكي' : 'Classic',
    harmony: isRtl ? 'إيقاع' : 'Harmony',
    value: isRtl ? 'قيمة' : 'Value',
    swatches: isRtl ? 'عينة' : 'Swatches',
    hexCode: isRtl ? 'الرمز' : 'Hex Code',
  };

  // Safe parsing
  const tc = tinycolor(tempColor);
  const hsv = tc.toHsv();

  const handleWheelChange = (h: number, s: number) => {
    const newHex = tinycolor({ 
      h, 
      s, 
      v: hsv.v > 0.05 ? hsv.v : 1, 
      a: hsv.a 
    }).toHex8String();
    handleColorChange(newHex);
  };

  const handleClassicChange = (s: number, v: number) => {
    const newHex = tinycolor({ 
      h: hsv.h, 
      s, 
      v, 
      a: hsv.a 
    }).toHex8String();
    handleColorChange(newHex);
  };

  const addSwatch = () => {
    if (!savedSwatches.includes(tempColor)) {
      setSavedSwatches([tempColor, ...savedSwatches].slice(0, 25)); // keep max 25
    }
  };

  return (
    <>
      {customTrigger ? (
        customTrigger(handleOpen)
      ) : (
        <div
          onClick={handleOpen}
          className="w-8 h-8 rounded-full border-2 border-stone-300 dark:border-stone-600 cursor-pointer shadow-sm flex items-center justify-center overflow-hidden relative transition-transform hover:scale-105"
          title={title}
        >
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNlNWU1ZTUiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlNWU1Ii8+PHJlY3QgeD0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjQiIHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48L3N2Zz4=')] opacity-50 pointer-events-none" />
          <div className="absolute inset-0 z-10" style={{ backgroundColor: color }} />
        </div>
      )}

      {isOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex flex-col bg-stone-900 text-white animate-fade-in" dir={isRtl ? 'rtl' : 'ltr'}>
          
          {/* Header */}
          <div className="flex items-center justify-between p-4 bg-stone-950 shadow-md z-10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <div className="w-10 h-10 rounded-full border-2 border-white relative overflow-hidden shadow-md">
                   <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNlNWU1ZTUiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlNWU1Ii8+PHJlY3QgeD0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjQiIHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48L3N2Zz4=')] opacity-20" />
                   <div className="absolute inset-0" style={{ backgroundColor: tempColor }} />
                </div>
                <div className="w-10 h-10 rounded-full border-2 border-stone-600 relative overflow-hidden -ml-4 shadow-sm">
                   <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNlNWU1ZTUiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlNWU1Ii8+PHJlY3QgeD0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjQiIHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48L3N2Zz4=')] opacity-20" />
                   <div className="absolute inset-0" style={{ backgroundColor: color }} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={() => { onChange(initialColorRef.current); handleClose(); }} className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-full transition cursor-pointer">
                <X className="w-7 h-7" />
              </button>
              <button onClick={() => handleClose()} className="p-2 text-brand-400 hover:text-brand-300 bg-brand-400/10 hover:bg-brand-400/20 rounded-full transition cursor-pointer">
                <Check className="w-7 h-7" />
              </button>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col items-center justify-start p-6 overflow-y-auto w-full">
            
            {activeTab === 'wheel' && (
              <div className="flex flex-col items-center gap-6 w-full max-w-sm mt-2">
                <NativeColorWheel
                  hue={Math.round(hsv.h)}
                  saturation={hsv.s}
                  onChange={handleWheelChange}
                  size={260}
                />
                
                <div className="w-full space-y-4 bg-stone-950 p-5 rounded-2xl border border-stone-800 shadow-lg">
                  <ColorSlider 
                    label="Luminance (إضاءة)" 
                    value={Math.round(hsv.v * 100)} 
                    min={0} max={100} 
                    onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: parseFloat(e.target.value) / 100, a: hsv.a }).toHex8String())} 
                    background={`linear-gradient(to right, #000000, ${tinycolor({ h: hsv.h, s: hsv.s, v: 1 }).toHexString()})`} 
                  />
                  <ColorSlider 
                    label="Opacity (شفافية)" 
                    value={Math.round(hsv.a * 100)} 
                    min={0} max={100} 
                    onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: parseFloat(e.target.value) / 100 }).toHex8String())} 
                    background={`linear-gradient(to right, transparent, ${tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: 1 }).toHexString()})`} 
                  />
                </div>
              </div>
            )}
            
            {activeTab === 'classic' && (
              <div className="w-full max-w-md flex flex-col items-center gap-5 mt-2">
                <NativeClassicPicker
                  hue={Math.round(hsv.h)}
                  saturation={hsv.s}
                  value={hsv.v}
                  onChange={handleClassicChange}
                />

                <div className="w-full space-y-4 bg-stone-950 p-5 rounded-2xl border border-stone-800 shadow-lg">
                  <ColorSlider 
                    label="H (Hue)" 
                    value={Math.round(hsv.h)} 
                    min={0} max={360} 
                    onChange={(e:any) => handleColorChange(tinycolor({ h: parseFloat(e.target.value), s: hsv.s, v: hsv.v, a: hsv.a }).toHex8String())} 
                    background="linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)" 
                  />
                  <ColorSlider 
                    label="Opacity (شفافية)" 
                    value={Math.round(hsv.a * 100)} 
                    min={0} max={100} 
                    onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: parseFloat(e.target.value) / 100 }).toHex8String())} 
                    background={`linear-gradient(to right, transparent, ${tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: 1 }).toHexString()})`} 
                  />
                </div>

                <div className="w-full bg-stone-950 p-3.5 rounded-2xl border border-stone-800 flex items-center justify-between gap-4">
                  <label className="text-sm font-bold text-stone-400">{t.hexCode}</label>
                  <input
                    type="text"
                    value={tempColor}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="w-32 bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-sm font-mono focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/50 text-center uppercase shadow-inner text-white"
                  />
                </div>
              </div>
            )}

            {activeTab === 'value' && (
              <div className="w-full max-w-sm space-y-6 mt-2 bg-stone-950 p-6 rounded-2xl border border-stone-800 shadow-xl">
                <div className="space-y-5">
                  <ColorSlider label="H (Hue)" value={Math.round(hsv.h)} min={0} max={360} onChange={(e:any) => handleColorChange(tinycolor({ h: parseFloat(e.target.value), s: hsv.s, v: hsv.v, a: hsv.a }).toHex8String())} background="linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)" />
                  <ColorSlider label="S (Saturation)" value={Math.round(hsv.s * 100)} min={0} max={100} onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: parseFloat(e.target.value) / 100, v: hsv.v, a: hsv.a }).toHex8String())} background={`linear-gradient(to right, #ffffff, ${tinycolor({ h: hsv.h, s: 1, v: 1 }).toHexString()})`} />
                  <ColorSlider label="V (Value)" value={Math.round(hsv.v * 100)} min={0} max={100} onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: parseFloat(e.target.value) / 100, a: hsv.a }).toHex8String())} background={`linear-gradient(to right, #000000, ${tinycolor({ h: hsv.h, s: 1, v: 1 }).toHexString()})`} />
                  
                  <div className="h-px bg-stone-800 my-4" />
                  
                  <ColorSlider label="R (Red)" value={tc.toRgb().r} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.r = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHex8String()); }} background={`linear-gradient(to right, #000000, #ff0000)`} />
                  <ColorSlider label="G (Green)" value={tc.toRgb().g} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.g = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHex8String()); }} background={`linear-gradient(to right, #000000, #00ff00)`} />
                  <ColorSlider label="B (Blue)" value={tc.toRgb().b} min={0} max={255} onChange={(e:any) => { const rgb = tc.toRgb(); rgb.b = parseInt(e.target.value); handleColorChange(tinycolor(rgb).toHex8String()); }} background={`linear-gradient(to right, #000000, #0000ff)`} />
                  
                  <div className="h-px bg-stone-800 my-4" />

                  <ColorSlider label="A (Alpha)" value={Math.round(hsv.a * 100)} min={0} max={100} onChange={(e:any) => handleColorChange(tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: parseFloat(e.target.value) / 100 }).toHex8String())} background={`linear-gradient(to right, transparent, ${tinycolor({ h: hsv.h, s: hsv.s, v: hsv.v, a: 1 }).toHexString()})`} />
                </div>
              </div>
            )}

            {activeTab === 'harmony' && (
              <div className="w-full max-w-sm mt-2 space-y-4">
                <div className="bg-stone-950 p-5 rounded-2xl border border-stone-800 shadow-xl">
                  <p className="text-stone-400 font-bold text-xs mb-3">{t.harmony} - Analogous</p>
                  <div className="grid grid-cols-5 gap-2.5">
                    {tc.analogous().map((c, i) => (
                      <div 
                        key={`ana-${i}`} 
                        className="aspect-square rounded-xl cursor-pointer hover:scale-110 transition shadow-lg border border-stone-700"
                        style={{ backgroundColor: c.toHexString() }}
                        onClick={() => handleColorChange(c.toHexString())}
                      />
                    ))}
                  </div>
                </div>
                
                <div className="bg-stone-950 p-5 rounded-2xl border border-stone-800 shadow-xl">
                  <p className="text-stone-400 font-bold text-xs mb-3">{t.harmony} - Monochromatic</p>
                  <div className="grid grid-cols-5 gap-2.5">
                    {tc.monochromatic().map((c, i) => (
                      <div 
                        key={`mono-${i}`} 
                        className="aspect-square rounded-xl cursor-pointer hover:scale-110 transition shadow-lg border border-stone-700"
                        style={{ backgroundColor: c.toHexString() }}
                        onClick={() => handleColorChange(c.toHexString())}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'swatches' && (
              <div className="w-full max-w-sm mt-2 bg-stone-950 p-6 rounded-2xl border border-stone-800 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-stone-400">{t.swatches}</span>
                  <button
                    type="button"
                    onClick={addSwatch}
                    className="text-xs px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded-lg font-bold transition cursor-pointer"
                  >
                    + إضافة اللون الحالي
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-3">
                  {savedSwatches.map((swatch, idx) => (
                    <div
                      key={idx}
                      className="aspect-square rounded-xl border-2 border-stone-700 cursor-pointer hover:scale-110 transition shadow-md relative overflow-hidden"
                      onClick={() => handleColorChange(swatch)}
                    >
                      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNlNWU1ZTUiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlNWU1Ii8+PHJlY3QgeD0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjQiIHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48L3N2Zz4=')] opacity-20 pointer-events-none" />
                      <div className="absolute inset-0" style={{ backgroundColor: swatch }} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Navigation */}
          <div className="bg-stone-950 p-3 pb-7 sm:pb-5 border-t border-stone-800 shadow-2xl relative z-10 shrink-0">
            <div className="flex items-center justify-around max-w-md mx-auto">
              <NavButton active={activeTab === 'classic'} onClick={() => setActiveTab('classic')} icon={<Square />} label={t.classic} />
              <NavButton active={activeTab === 'wheel'} onClick={() => setActiveTab('wheel')} icon={<Circle />} label={t.wheel} />
              <NavButton active={activeTab === 'value'} onClick={() => setActiveTab('value')} icon={<SlidersHorizontal />} label={t.value} />
              <NavButton active={activeTab === 'harmony'} onClick={() => setActiveTab('harmony')} icon={<Share2 />} label={t.harmony} />
              <NavButton active={activeTab === 'swatches'} onClick={() => setActiveTab('swatches')} icon={<LayoutGrid />} label={t.swatches} />
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 transition-all duration-300 cursor-pointer ${active ? 'text-brand-400 scale-105' : 'text-stone-500 hover:text-stone-300'}`}
    >
      <div className={`p-2.5 rounded-2xl ${active ? 'bg-brand-400/20 shadow-inner' : ''}`}>
        {React.cloneElement(icon as React.ReactElement<any>, { className: 'w-5 h-5' })}
      </div>
      <span className="text-[11px] font-bold tracking-wide">{label}</span>
    </button>
  );
}

function ColorSlider({ label, value, min, max, onChange, background }: any) {
  return (
    <div>
      <div className="flex justify-between text-xs text-stone-300 font-bold mb-2">
        <span>{label}</span> <span>{value}{label.includes('Hue') ? '°' : ''}</span>
      </div>
      <div className="relative h-7 flex items-center">
        {/* Checkered pattern for alpha transparency visualization */}
        <div className="absolute inset-0 rounded-full overflow-hidden bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNlNWU1ZTUiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZTVlNWU1Ii8+PHJlY3QgeD0iNCIgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjQiIHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48L3N2Zz4=')]" />
        
        {/* The color gradient */}
        <div className="absolute inset-0 rounded-full overflow-hidden" style={{ background }} />
        
        {/* The Native Input Slider */}
        <input 
          type="range" 
          min={min} 
          max={max} 
          value={value} 
          onChange={onChange} 
          className="relative w-full h-full appearance-none bg-transparent cursor-pointer z-20 focus:outline-none 
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:bg-transparent hover:[&::-webkit-slider-thumb]:scale-110 transition-transform
          [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-lg [&::-moz-range-thumb]:bg-transparent" 
        />
      </div>
    </div>
  );
}
