import React, { useState, useRef, useEffect } from 'react';
import { X, Camera, Upload, RefreshCw, Check, Loader2, Image as ImageIcon, Sparkles, RotateCcw, Wand2, AlertCircle } from 'lucide-react';
import { BouncingDots } from './ui/bouncing-dots';

interface HandwritingScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (base64Data: string, mimeType: string) => void;
  isDark: boolean;
}

export const HandwritingScanModal: React.FC<HandwritingScanModalProps> = ({ isOpen, onClose, onScan, isDark }) => {
  const [step, setStep] = useState<'choice' | 'camera' | 'preview'>('choice');
  const [image, setImage] = useState<{ data: string; type: string; name?: string; sizeInBytes?: number; width?: number; height?: number } | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isPreparingScan, setIsPreparingScan] = useState(false);
  const [enhanceForOCR, setEnhanceForOCR] = useState(true);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;
  const stepIndex = step === 'choice' ? 1 : step === 'camera' ? 2 : 3;

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setStep('choice');
      setImage(null);
      setEnhanceForOCR(true);
      setRotation(0);
      setIsPreparingScan(false);
      setIsDragOver(false);
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPreparingScan) onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPreparingScan, onClose]);

  useEffect(() => {
    if (step === 'camera' && videoRef.current && !videoRef.current.srcObject) {
      const initCamera = async () => {
        try {
          setError(null);
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setIsCameraReady(true);
          }
        } catch (err) {
          console.error("Camera error:", err);
          setError("Could not access camera. Please check permissions.");
          setStep('choice');
        }
      };
      initCamera();
    }
  }, [step]);

  const startCamera = () => {
    setStep('camera');
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraReady(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        setImage({
          data: dataUrl.split(',')[1],
          type: 'image/jpeg',
          name: 'camera-capture.jpg',
          width: canvas.width,
          height: canvas.height
        });
        setStep('preview');
        setRotation(0);
        setEnhanceForOCR(true);
        stopCamera();
      }
    }
  };

  const readImageDimensions = (dataUrl: string) =>
    new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.onerror = () => reject(new Error('Unable to read image dimensions.'));
      img.src = dataUrl;
    });

  const handleFileSelection = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, or WebP).');
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setError('Image is too large. Please upload a file under 10MB.');
      return;
    }

    try {
      setError(null);
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read image.'));
        reader.readAsDataURL(file);
      });

      const dimensions = await readImageDimensions(dataUrl);
      const base64String = dataUrl.split(',')[1];

      setImage({
        data: base64String,
        type: file.type || 'image/jpeg',
        name: file.name,
        sizeInBytes: file.size,
        width: dimensions.width,
        height: dimensions.height
      });
      setStep('preview');
      setRotation(0);
      setEnhanceForOCR(true);
    } catch (err) {
      console.error('Image upload failed:', err);
      setError('Could not load this image. Please try another file.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await handleFileSelection(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await handleFileSelection(file);
  };

  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to process image.'));
      img.src = src;
    });

  const buildScanPayload = async () => {
    if (!image) throw new Error('No image selected.');
    if (rotation === 0 && !enhanceForOCR) return { data: image.data, type: image.type };
    if (!canvasRef.current) throw new Error('Canvas not available.');

    const src = `data:${image.type};base64,${image.data}`;
    const loaded = await loadImage(src);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to process image.');

    const shouldSwap = rotation === 90 || rotation === 270;
    canvas.width = shouldSwap ? loaded.height : loaded.width;
    canvas.height = shouldSwap ? loaded.width : loaded.height;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    if (enhanceForOCR) ctx.filter = 'grayscale(1) contrast(1.2) brightness(1.08)';
    ctx.drawImage(loaded, -loaded.width / 2, -loaded.height / 2);
    ctx.restore();

    const processedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return { data: processedDataUrl.split(',')[1], type: 'image/jpeg' };
  };

  const handleScan = async () => {
    if (!image) return;
    setIsPreparingScan(true);
    setError(null);
    try {
      const payload = await buildScanPayload();
      onScan(payload.data, payload.type);
      onClose();
    } catch (err: any) {
      console.error('Scan preparation failed:', err);
      setError(err?.message || 'Failed to prepare scan.');
    } finally {
      setIsPreparingScan(false);
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown size';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#080a10]/80 backdrop-blur-md animate-fade-in">
      <div className={`w-full max-w-xl ${isDark ? 'bg-[#080a10] border-[#1e243d]' : 'bg-white border-[#e1e7f0]'} border rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        
        <div className="p-6 border-b border-[#e1e7f0] dark:border-[#1e243d] flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" />
            <div>
              <h2 className={`text-base font-semibold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>Scan Handwritten Notes</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Convert notes into NaCCA lesson plans</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isPreparingScan}
            className="p-2 hover:bg-[#e1e7f0] dark:hover:bg-[#111422] rounded-xl text-[#94a3b8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center min-h-[300px]">
          <div className="w-full mb-5">
            <div className="grid grid-cols-3 gap-2">
              {[
                { index: 1, label: 'Capture' },
                { index: 2, label: 'Preview' },
                { index: 3, label: 'Scan' }
              ].map((item) => {
                const isActive = stepIndex >= item.index;
                return (
                  <div
                    key={item.label}
                    className={`rounded-xl border px-3 py-2 text-center transition-colors ${isActive
                      ? (isDark ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                      : (isDark ? 'bg-slate-900 border-slate-700/60 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600')
                    }`}
                  >
                    <p className="text-[10px] font-black uppercase tracking-[0.14em]">{item.label}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-2xl text-red-600 dark:text-red-400 text-xs font-medium text-center w-full">
              {error}
            </div>
          )}

          {step === 'choice' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              <button 
                onClick={startCamera}
                className={`flex flex-col items-center justify-center gap-4 p-8 rounded-3xl border-2 border-dashed transition-all hover:scale-[1.02] active:scale-95 ${isDark ? 'bg-slate-900/60 border-slate-700/60 hover:border-emerald-500/50 hover:bg-emerald-500/5' : 'bg-slate-50 border-slate-200 hover:border-emerald-500/50 hover:bg-emerald-50/50'}`}
              >
                <div className="p-4 bg-emerald-500/20 text-emerald-500 rounded-2xl">
                  <Camera size={32} />
                </div>
                <div className="text-center">
                  <div className={`font-black text-sm ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Use Camera</div>
                  <div className="text-[10px] text-[#64748b] font-bold uppercase tracking-wider mt-1">Take a photo now</div>
                </div>
              </button>

              <div
                className={`relative rounded-3xl border-2 border-dashed transition-all ${isDragOver
                  ? (isDark ? 'border-[#00c0f3] bg-[#456ef4]/10' : 'border-[#00c0f3] bg-indigo-50')
                  : 'border-transparent'
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
              >
                <input 
                  ref={fileInputRef}
                  type="file" 
                  id="modal-upload" 
                  className="hidden" 
                  accept=".jpg,.jpeg,.png,.webp,image/*" 
                  onChange={handleFileUpload}
                />
                <label 
                  htmlFor="modal-upload"
                  className={`flex flex-col items-center justify-center gap-4 p-8 rounded-3xl border-2 border-dashed cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${isDark ? 'bg-slate-900/60 border-slate-700/60 hover:border-[#456ef4]/50 hover:bg-[#456ef4]/5' : 'bg-slate-50 border-slate-200 hover:border-[#456ef4]/50 hover:bg-indigo-50/50'}`}
                >
                  <div className="p-4 bg-[#456ef4]/20 text-[#456ef4] rounded-2xl">
                    <Upload size={32} />
                  </div>
                  <div className="text-center">
                    <div className={`font-black text-sm ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Upload File</div>
                    <div className="text-[10px] text-[#64748b] font-bold uppercase tracking-wider mt-1">
                      {isDragOver ? 'Drop image to upload' : 'Select or drag image'}
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {step === 'camera' && (
            <div className="w-full flex flex-col items-center gap-6">
              <div className="relative w-full aspect-[3/4] max-h-[400px] bg-black rounded-3xl overflow-hidden shadow-2xl border-4 border-[#1e243d]">
                {!isCameraReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[#94a3b8]">
                    <BouncingDots className="w-2 h-2 bg-slate-400" />
                    <p className="text-[10px] font-bold uppercase tracking-widest">Starting Camera...</p>
                  </div>
                )}
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted
                  className={`w-full h-full object-cover transition-opacity duration-300 ${isCameraReady ? 'opacity-100' : 'opacity-0'}`}
                />
                <div className="absolute inset-0 border-2 border-white/20 pointer-events-none m-8 rounded-2xl border-dashed"></div>
              </div>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => { stopCamera(); setStep('choice'); }}
                  className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-slate-900 border-slate-700/60 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}
                >
                  <RefreshCw size={24} />
                </button>
                <button 
                  onClick={capturePhoto}
                  className="p-6 bg-emerald-500 text-white rounded-full shadow-xl shadow-emerald-500/30 hover:scale-110 active:scale-90 transition-all"
                >
                  <Check size={32} />
                </button>
              </div>
            </div>
          )}

          {step === 'preview' && image && (
            <div className="w-full flex flex-col items-center gap-6">
              <div className="relative w-full aspect-[3/4] max-h-[400px] bg-[#e1e7f0] dark:bg-[#111422] rounded-3xl overflow-hidden shadow-2xl border-4 border-[#1e243d]">
                <img 
                  src={`data:${image.type};base64,${image.data}`} 
                  alt="Handwriting Preview" 
                  className="w-full h-full object-contain transition-transform duration-200"
                  style={{ transform: `rotate(${rotation}deg)` }}
                />
              </div>

              <div className={`w-full rounded-2xl border px-4 py-3 text-xs flex flex-wrap items-center gap-3 ${isDark ? 'bg-slate-900/60 border-slate-700/60 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                <span className="font-semibold">{image.name || 'Captured image'}</span>
                <span>•</span>
                <span>{formatFileSize(image.sizeInBytes)}</span>
                {image.width && image.height && (
                  <>
                    <span>•</span>
                    <span>{image.width} × {image.height}</span>
                  </>
                )}
              </div>

              <div className="flex gap-4 w-full">
                <button
                  onClick={() => setRotation((prev) => (prev === 270 ? 0 : (prev + 90) as 0 | 90 | 180 | 270))}
                  className={`flex items-center justify-center gap-2 px-4 py-4 rounded-2xl border font-bold text-sm transition-all ${isDark ? 'bg-slate-900 border-slate-700/60 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                >
                  <RotateCcw size={18} /> Rotate
                </button>
                <button
                  onClick={() => setEnhanceForOCR((prev) => !prev)}
                  className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl border font-bold text-sm transition-all ${enhanceForOCR
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                    : (isDark ? 'bg-slate-900 border-slate-700/60 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50')
                  }`}
                >
                  <Wand2 size={18} /> {enhanceForOCR ? 'OCR Boost On' : 'Enable OCR Boost'}
                </button>
              </div>

              <div className={`w-full rounded-2xl border px-4 py-3 text-xs leading-relaxed flex items-start gap-2 ${isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                Keep page edges visible and avoid harsh shadows for better extraction accuracy.
              </div>

              <div className="flex gap-4 w-full">
                <button 
                  onClick={() => setStep('choice')}
                  className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl border font-bold text-sm transition-all ${isDark ? 'bg-slate-900 border-slate-700/60 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}
                >
                  <RefreshCw size={18} /> Retake
                </button>
                <button 
                  onClick={handleScan}
                  disabled={isPreparingScan}
                  className="flex-[2] flex items-center justify-center gap-2 py-4 bg-emerald-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-emerald-600/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {isPreparingScan ? <BouncingDots className="w-1.5 h-1.5 bg-current" /> : <Sparkles size={18} />}
                  {isPreparingScan ? 'Preparing Scan...' : 'Transcribe & Plan'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className={`p-6 border-t ${isDark ? 'bg-black/20 border-[#1e243d]' : 'bg-[#f6f8fc] border-[#e1e7f0]'}`}>
          <p className="text-[10px] text-[#64748b] text-center font-medium leading-relaxed">
            Extracts topic, grade, objectives, and activities from your notes and aligns them with the NaCCA curriculum.
          </p>
        </div>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
