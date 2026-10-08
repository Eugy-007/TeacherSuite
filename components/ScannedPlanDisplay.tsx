import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ScannedWeeklyPlan, LessonPlan } from '../types';
import { ThemeColors, isDarkTheme } from '../themes';
import { 
  Printer, FileText, ChevronLeft, ChevronRight, BookOpen, Clock, Target, 
  Users, Zap, Hash, Link as LinkIcon, Check, Sparkles, ImageUp, Camera, 
  Upload, RotateCcw, Plus, Undo2, X, RefreshCw, AlertCircle
} from 'lucide-react';
import { useToast } from './GlobalToastContext';

interface ScannedPlanDisplayProps {
  plan: ScannedWeeklyPlan | null;
  isLoading: boolean;
  loadingStatus?: string;
  theme: ThemeColors;
  onPlanUpdate?: (plan: ScannedWeeklyPlan) => void;
  onScanImage?: (base64Data: string, mimeType: string) => void;
  onNewPlan?: () => void;
  savedHistory?: any[];
  onOpenHistoryEntry?: (entry: any) => void;
}

export const ScannedPlanDisplay: React.FC<ScannedPlanDisplayProps> = ({ 
  plan, 
  isLoading, 
  loadingStatus, 
  theme, 
  onPlanUpdate,
  onScanImage,
  onNewPlan,
  savedHistory = [],
  onOpenHistoryEntry
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<LessonPlan | null>(null);
  const [editWeek, setEditWeek] = useState<string>('');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isDark = theme ? isDarkTheme(theme.id) : true;
  const { showError, showSuccess } = useToast();

  // Studio Upload / Camera States
  const [mode, setMode] = useState<'upload' | 'camera' | 'preview'>('upload');
  const [image, setImage] = useState<{ data: string; type: string; name?: string; sizeInBytes?: number; width?: number; height?: number } | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [enhanceForOCR, setEnhanceForOCR] = useState(true);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

  // Global shortcut: Cmd+N / Ctrl+N to return to scan studio
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        if (onNewPlan) {
          onNewPlan();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNewPlan]);

  // Handle Camera stream lifecycle
  useEffect(() => {
    if (mode === 'camera' && videoRef.current && !videoRef.current.srcObject) {
      const initCamera = async () => {
        try {
          setScanError(null);
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setIsCameraReady(true);
          }
        } catch (err) {
          console.error("Camera access error:", err);
          setScanError("Could not access camera. Please check browser camera permissions.");
          setMode('upload');
        }
      };
      initCamera();
    }
  }, [mode]);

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
          name: 'camera-scan.jpg',
          width: canvas.width,
          height: canvas.height
        });
        setMode('preview');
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
      showError('Please upload an image file (JPG, PNG, WebP, or HEIC).');
      return;
    }
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      showError('Image is too large. Please upload a file under 10MB.');
      return;
    }

    try {
      setScanError(null);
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
      setMode('preview');
      setRotation(0);
      setEnhanceForOCR(true);
    } catch (err) {
      console.error('Image upload error:', err);
      showError('Could not process this image. Please try another file.');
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

  const handleExecuteScan = async () => {
    if (!image || !onScanImage) return;
    try {
      const payload = await buildScanPayload();
      onScanImage(payload.data, payload.type);
    } catch (err: any) {
      console.error('Scan execution error:', err);
      showError(err?.message || 'Failed to scan image.');
    }
  };

  const copySectionLink = (id: string) => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${id}`;
    navigator.clipboard.writeText(url);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handlePrint = () => {
    if (!currentPlan || !plan) return;
    
    const printPlan = isEditing && editForm ? editForm : currentPlan;
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = 'none';
    iframe.style.visibility = 'hidden';
    iframe.style.left = '-1000px';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const htmlContent = `
      <html>
        <head>
          <title>${printPlan.topic}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap');
            body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            .header { border-bottom: 4px solid #0f172a; padding-bottom: 20px; margin-bottom: 30px; }
            h1 { margin: 0; font-size: 32px; font-weight: 800; letter-spacing: -0.02em; text-transform: uppercase; }
            .meta { font-size: 14px; color: #64748b; font-weight: 700; text-transform: uppercase; margin-top: 8px; letter-spacing: 0.1em; }
            .section { margin-bottom: 25px; page-break-inside: avoid; }
            h3 { font-size: 12px; font-weight: 900; text-transform: uppercase; color: #10b981; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; letter-spacing: 0.15em; }
            .bold { font-weight: 700; }
            ul { padding-left: 20px; margin: 0; }
            li { margin-bottom: 8px; }
            .diff-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px; }
            .diff-box { padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 12px; }
            @media print {
              body { padding: 0; }
              @page { margin: 1cm; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${printPlan.topic}</h1>
            <div class="meta">${printPlan.gradeLevel} &bull; ${printPlan.subject} &bull; ${printPlan.duration} &bull; ${plan.week}</div>
          </div>
          
          <div class="section">
            <h3>Learning Objectives</h3>
            <ul>${printPlan.learningObjectives.map(o => `<li>${o}</li>`).join('')}</ul>
          </div>

          <div class="section">
            <h3>Key Vocabulary</h3>
            <p>${printPlan.keyVocabulary.join(', ')}</p>
          </div>

          <div class="section">
            <h3>Resources</h3>
            <ul>${(printPlan.resources || []).map(r => `<li>${r}</li>`).join('')}</ul>
          </div>

          <div class="section">
            <h3>Standards</h3>
            <p>${(printPlan.standards || []).join(', ')}</p>
          </div>

          <div class="section">
            <h3>Phase 1: Introduction</h3>
            <p>${printPlan.introduction}</p>
          </div>

          <div class="section">
            <h3>Phase 2: Main Activity</h3>
            <p>${printPlan.mainActivity}</p>
          </div>

          <div class="section">
            <h3>Phase 3: Plenary</h3>
            <p>${printPlan.plenary}</p>
          </div>

          <div class="section">
            <h3>Differentiation</h3>
            <div class="diff-grid">
              <div class="diff-box"><strong>LOW:</strong> ${printPlan.differentiation.low}</div>
              <div class="diff-box"><strong>MEDIUM:</strong> ${printPlan.differentiation.medium}</div>
              <div class="diff-box"><strong>HIGH:</strong> ${printPlan.differentiation.high}</div>
            </div>
          </div>

          <div class="section">
            <h3>Assessment</h3>
            <p>${printPlan.assessment}</p>
          </div>

          <div class="section">
            <h3>Teacher Notes</h3>
            <p>${printPlan.teacherNotes || 'None'}</p>
          </div>

          <div class="section">
            <h3>Cross-Curricula Links</h3>
            <p>${printPlan.crossCurriculaLinks || 'None'}</p>
          </div>

          <div style="margin-top: 40px; border-top: 1px solid #eee; padding-top: 10px; font-size: 10px; color: #999; text-align: center;">
            Generated by TeacherSuite Handwriting Intelligence &bull; ${new Date().toLocaleDateString()}
          </div>
        </body>
      </html>
    `;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      if (iframe.contentWindow) {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }
      document.body.removeChild(iframe);
    }, 500);
  };

  const startEditing = () => {
    if (!currentPlan) return;
    setIsEditing(true);
    setEditForm(JSON.parse(JSON.stringify(currentPlan)));
    setEditWeek(plan?.week || '');
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditForm(null);
  };

  const saveChanges = () => {
    if (!editForm || !plan || !onPlanUpdate) return;
    const newPlans = [...plan.plans];
    newPlans[currentIndex] = editForm;
    onPlanUpdate({
      ...plan,
      week: editWeek,
      plans: newPlans
    });
    setIsEditing(false);
    setEditForm(null);
  };

  const handleEditChange = (field: keyof LessonPlan, value: any) => {
    if (!editForm) return;
    setEditForm({
      ...editForm,
      [field]: value
    });
  };

  const nextPlan = () => {
    if (!plan) return;
    if (currentIndex < plan.plans.length - 1) {
      setCurrentIndex(currentIndex + 1);
      cancelEditing();
    }
  };

  const prevPlan = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      cancelEditing();
    }
  };

  if (isLoading) {
    return (
      <div className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar flex flex-col justify-center items-center p-4 sm:p-6`}>
        <div className="w-full max-w-2xl animate-fade-in space-y-4 my-auto">
          <div className="space-y-1 text-center">
            <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Analyzing Handwritten Lesson Plan
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {loadingStatus || 'Enhancing contrast and parsing pedagogical sections...'}
            </p>
          </div>

          <div className={`rounded-xl border p-5 space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                <span className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Optical Character Recognition & Alignment Engine
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">NaCCA OCR</span>
            </div>

            <div className="space-y-2.5">
              {['Extracting Title & Standards', 'Transcribing Phase Activities', 'Structuring Scaffolding & TLMs'].map((step, i) => (
                <div key={step} className={`p-3 rounded-lg border flex items-center justify-between ${
                  isDark ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50/70 border-slate-200/80'
                }`}>
                  <span className="text-xs font-semibold text-indigo-500">{step}</span>
                  <div className={`h-2 rounded w-20 animate-pulse ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} style={{ animationDelay: `${i * 200}ms` }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STUDIO EMPTY STATE: Active upload & scan studio
  if (!plan || plan.plans.length === 0) {
    const recentScannedDrafts = savedHistory ? savedHistory.filter(h => h.type === 'scanned').slice(0, 3) : [];

    return (
      <div className={`flex-1 overflow-y-auto ${theme.bgBody} h-full w-full custom-scrollbar flex flex-col justify-center items-center p-4 sm:p-6`}>
        {/* Hidden Canvas for OCR prep */}
        <canvas ref={canvasRef} className="hidden" />
        <input 
          ref={fileInputRef} 
          type="file" 
          accept="image/*" 
          onChange={handleFileUpload} 
          className="hidden" 
        />

        <div className="w-full max-w-2xl animate-fade-in space-y-5 my-auto">
          
          {/* Header */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
              }`}>
                Handwriting Intelligence
              </span>
              <span className="text-xs text-slate-400">OCR & Table Synthesis</span>
            </div>
            <h1 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Scan Handwritten Lesson Plan
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Capture or upload handwritten lesson notes to convert them into structured NaCCA lesson sheets.
            </p>
          </div>

          {/* Main Card */}
          <div className={`rounded-xl border p-5 shadow-xs space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            
            {/* Mode: Camera Capture Stream */}
            {mode === 'camera' ? (
              <div className="space-y-3">
                <div className="relative aspect-4/3 w-full bg-black rounded-lg overflow-hidden flex items-center justify-center">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover" 
                  />
                  {!isCameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400 bg-slate-950/80">
                      Starting camera...
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setMode('upload');
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-700 text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={capturePhoto}
                    disabled={!isCameraReady}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-40"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture Photo</span>
                  </button>
                </div>
              </div>
            ) : mode === 'preview' && image ? (
              /* Mode: Image Selected Preview */
              <div className="space-y-4">
                <div className="flex items-start gap-4 p-3 rounded-lg border bg-slate-950/40 border-slate-800">
                  <div className="relative w-24 h-24 rounded border border-slate-700 overflow-hidden bg-black shrink-0">
                    <img 
                      src={`data:${image.type};base64,${image.data}`} 
                      alt="Handwriting scan preview" 
                      className="w-full h-full object-cover transition-transform duration-200"
                      style={{
                        transform: `rotate(${rotation}deg)`,
                        filter: enhanceForOCR ? 'grayscale(100%) contrast(120%)' : 'none'
                      }}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white truncate">{image.name || 'Handwritten Document'}</span>
                      <button 
                        type="button"
                        onClick={() => {
                          setImage(null);
                          setMode('upload');
                        }}
                        className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                        title="Remove image"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {image.sizeInBytes ? `${(image.sizeInBytes / (1024 * 1024)).toFixed(2)} MB · ` : ''}
                      Ready for OCR extraction
                    </p>

                    {/* Preview Tools */}
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setRotation((prev) => ((prev + 90) % 360) as any)}
                        className="px-2 py-1 text-[11px] font-semibold rounded border border-slate-700 hover:border-slate-500 text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Rotate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEnhanceForOCR(!enhanceForOCR)}
                        className={`px-2 py-1 text-[11px] font-semibold rounded border flex items-center gap-1 cursor-pointer ${
                          enhanceForOCR 
                            ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400 font-bold' 
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>OCR Enhance</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Submit Action */}
                <button
                  type="button"
                  onClick={handleExecuteScan}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Convert Handwritten Notes to Lesson Plan</span>
                </button>
              </div>
            ) : (
              /* Mode: Initial Dropzone & Action Buttons */
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-8 rounded-xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center space-y-3 ${
                    isDragOver
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : isDark
                      ? 'border-slate-800 hover:border-slate-700 bg-slate-950/40 hover:bg-slate-900/40'
                      : 'border-slate-300 hover:border-slate-400 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    isDark ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                  }`}>
                    <ImageUp className="w-6 h-6" />
                  </div>

                  <div className="space-y-0.5">
                    <p className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      Drop handwritten plan photo here, or <span className="text-indigo-500 font-bold">browse</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Supports JPG, PNG, WebP up to 10MB
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Upload className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <span className="text-xs font-bold block">Upload Image File</span>
                      <span className="text-[10px] text-slate-400">Select file from device</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('camera')}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Camera className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <span className="text-xs font-bold block">Take Photo with Camera</span>
                      <span className="text-[10px] text-slate-400">Scan directly via webcam</span>
                    </div>
                  </button>
                </div>
              </div>
            )}

          </div>

          {/* Minimal Recent Drafts Strip */}
          {recentScannedDrafts.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
                <span className="font-semibold uppercase tracking-wider">Recent Scanned Plans</span>
              </div>
              <div className="space-y-1.5">
                {recentScannedDrafts.map((d: any) => (
                  <div
                    key={d.id}
                    onClick={() => onOpenHistoryEntry && onOpenHistoryEntry(d)}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isDark 
                        ? 'bg-slate-950/40 border-slate-800 hover:bg-slate-900/60 hover:border-slate-700' 
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className={`font-medium truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {d.topic || 'Scanned Plan'}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">· {d.grade}</span>
                    </div>
                    <span className="text-[11px] text-indigo-500 shrink-0 font-medium">Open →</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    );
  }

  const currentPlan = plan.plans[currentIndex];
  if (!currentPlan) return null;

  return (
    <div className={`flex-1 overflow-y-auto p-4 md:p-8 transition-colors duration-300 custom-scrollbar ${theme.bgBody}`}>
      <div className="max-w-5xl mx-auto space-y-4">
        
        {/* Top Breadcrumb Navigation Bar */}
        <div className={`px-4 py-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isDark ? 'bg-[#0f1422] border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
        }`}>
          {/* Left Breadcrumbs */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={onNewPlan}
              className="font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>← Studio Canvas (⌘N)</span>
            </button>
            <span className="text-slate-400">/</span>
            <span className="font-semibold">{plan.gradeLevel}</span>
            <span className="text-slate-400">/</span>
            <span className="font-semibold">{plan.week}</span>
            <span className="text-slate-400">/</span>
            <span className="font-bold text-slate-900 dark:text-white">
              Sheet {currentIndex + 1} of {plan.plans.length}
            </span>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Sheet Pagination */}
            <div className={`flex items-center rounded-lg border text-xs font-bold ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <button 
                onClick={prevPlan}
                disabled={currentIndex === 0 || isEditing}
                className="p-1.5 hover:bg-slate-800/40 rounded-l disabled:opacity-20 cursor-pointer"
                title="Previous Sheet"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-2 text-[11px]">{currentIndex + 1} / {plan.plans.length}</span>
              <button 
                onClick={nextPlan}
                disabled={currentIndex === plan.plans.length - 1 || isEditing}
                className="p-1.5 hover:bg-slate-800/40 rounded-r disabled:opacity-20 cursor-pointer"
                title="Next Sheet"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={onNewPlan}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-white' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ New Scan</span>
            </button>

            <button 
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border bg-white text-slate-800 border-slate-300 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Content Sheet */}
        <div ref={contentRef} className="shadow-xl bg-white p-6 md:p-12 text-[#0f172a] min-h-[800px] rounded-2xl border border-[#e1e7f0]">
          
          <div className="border-b-2 border-slate-900 pb-4 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600">
                  NaCCA Scanned Lesson Plan Sheet
                </span>
                {isEditing && editForm ? (
                  <input 
                    type="text" 
                    value={editForm.topic} 
                    onChange={e => handleEditChange('topic', e.target.value)}
                    className="w-full text-2xl font-black uppercase text-slate-900 border-b border-indigo-500 outline-none mt-1"
                  />
                ) : (
                  <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight text-slate-900 mt-0.5">
                    {currentPlan.topic}
                  </h2>
                )}
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  {currentPlan.gradeLevel} · {currentPlan.subject}
                </span>
                <span className="text-[11px] text-slate-400">
                  Duration: {currentPlan.duration || '60 mins'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Objectives */}
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 border-b pb-1">
                Learning Objectives
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                {currentPlan.learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>

            {/* Key Vocabulary & TLMs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Key Vocabulary</span>
                <p className="text-xs text-slate-800">{currentPlan.keyVocabulary.join(', ')}</p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Teaching Resources (TLMs)</span>
                <p className="text-xs text-slate-800">{(currentPlan.resources || []).join(', ') || 'Standard classroom materials'}</p>
              </div>
            </div>

            {/* Phases */}
            <div className="space-y-3 pt-2">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Phase 1: Starter (The Hook)</span>
                <p className="text-xs text-slate-800 leading-relaxed">{currentPlan.introduction}</p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Phase 2: Main Activity</span>
                <p className="text-xs text-slate-800 leading-relaxed">{currentPlan.mainActivity}</p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Phase 3: Plenary / Review</span>
                <p className="text-xs text-slate-800 leading-relaxed">{currentPlan.plenary}</p>
              </div>
            </div>

            {/* Scaffolding & Differentiation */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-800">Scaffolding & Differentiation</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div><strong className="text-emerald-700">Support:</strong> {currentPlan.differentiation.low}</div>
                <div><strong className="text-blue-700">Core:</strong> {currentPlan.differentiation.medium}</div>
                <div><strong className="text-indigo-700">Challenge:</strong> {currentPlan.differentiation.high}</div>
              </div>
            </div>

            {/* Assessment */}
            <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-lg space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-900">Assessment for Learning</span>
              <p className="text-xs text-indigo-950 leading-relaxed">{currentPlan.assessment}</p>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span>TeacherSuite Handwriting Intelligence</span>
            <span>NaCCA GES Curriculum Aligned</span>
          </div>

        </div>

        {/* End of Document Completion Strip */}
        <div className={`p-4 rounded-xl border flex items-center justify-between ${
          isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Scanned sheet review complete
            </span>
          </div>
          <button
            type="button"
            onClick={onNewPlan}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Scan Another Document</span>
          </button>
        </div>

      </div>
    </div>
  );
};
