import React from 'react';

export interface ExamDiagramProps {
  diagramType?: 'mouse' | 'computer_hardware' | 'desktop_screen' | 'plant_cell' | 'science_apparatus' | 'electric_circuit' | 'food_web' | 'geometry' | 'bar_chart' | 'custom_image' | 'none';
  diagramUrl?: string;
  diagramPrompt?: string;
  isScheme?: boolean;
}

export const ExamDiagramRenderer: React.FC<ExamDiagramProps> = ({
  diagramType,
  diagramUrl,
  diagramPrompt,
  isScheme = false,
}) => {
  if (!diagramType || diagramType === 'none') {
    if (!diagramUrl) return null;
  }
  // 0. CUSTOM IMAGE
  if (diagramUrl || diagramType === 'custom_image') {
    return (
      <div className="my-3 p-3 bg-white border border-slate-300 rounded text-center space-y-2 max-w-md mx-auto">
        {diagramUrl ? (
          <img 
            src={diagramUrl} 
            alt="Exam Question Diagram" 
            className="max-h-56 mx-auto object-contain border border-slate-200 rounded shadow-sm"
          />
        ) : (
          <div className="h-32 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs italic">
            [No Image URL Provided]
          </div>
        )}
        {diagramPrompt && (
          <p className="text-xs italic text-slate-700 font-sans">{diagramPrompt}</p>
        )}
      </div>
    );
  }

  // 1. COMPUTER MOUSE (High-Fidelity Ergonomic Hardware Illustration)
  if (diagramType === 'mouse') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 1: Anatomy of an Optical Computer Mouse
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-56 h-60 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 240 260" className="w-full h-full text-slate-900 stroke-current fill-none">
              <defs>
                <linearGradient id="mouseBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="50%" stopColor="#f1f5f9" />
                  <stop offset="100%" stopColor="#e2e8f0" />
                </linearGradient>
                <linearGradient id="scrollGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="50%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>

              {/* USB Cable with Strain Relief Collar */}
              <path d="M 120,42 C 120,20 135,15 135,5" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
              <rect x="116" y="38" width="8" height="8" rx="2" fill="#475569" stroke="#0f172a" strokeWidth="1.5" />

              {/* Outer Mouse Chassis Outline with Ergonomic Bevel */}
              <path 
                d="M 68,90 C 68,44 100,42 120,42 C 140,42 172,44 172,90 L 174,180 C 174,235 66,235 66,180 Z" 
                fill="url(#mouseBodyGrad)" 
                stroke="#0f172a" 
                strokeWidth="2.5" 
              />
              
              {/* Inner Palm Arch Shadow Contour */}
              <path 
                d="M 78,165 C 78,215 162,215 162,165" 
                stroke="#94a3b8" 
                strokeWidth="1.5" 
                strokeDasharray="4 2" 
              />

              {/* Button Separation Seam Line */}
              <path d="M 68,105 C 100,115 140,115 172,105" stroke="#0f172a" strokeWidth="2" />
              {/* Central Divider between Left & Right Click */}
              <line x1="120" y1="42" x2="120" y2="108" stroke="#0f172a" strokeWidth="2" />

              {/* Scroll Wheel Housing Well */}
              <rect x="110" y="60" width="20" height="38" rx="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
              {/* Textured Scroll Wheel with Ridges */}
              <rect x="114" y="64" width="12" height="30" rx="4" fill="url(#scrollGrad)" stroke="#0f172a" strokeWidth="1.5" />
              <line x1="114" y1="72" x2="126" y2="72" stroke="#94a3b8" strokeWidth="1" />
              <line x1="114" y1="79" x2="126" y2="79" stroke="#94a3b8" strokeWidth="1" />
              <line x1="114" y1="86" x2="126" y2="86" stroke="#94a3b8" strokeWidth="1" />

              {/* Left Grip Texture */}
              <path d="M 67,130 C 65,150 65,170 67,190" stroke="#64748b" strokeWidth="2" />
              <path d="M 173,130 C 175,150 175,170 173,190" stroke="#64748b" strokeWidth="2" />

              {/* Callout A: Left Mouse Button */}
              <circle cx="92" cy="75" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="92" y1="75" x2="28" y2="55" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="12" y="44" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="21" y="57" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* Callout B: Scroll Wheel */}
              <circle cx="120" cy="79" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="120" y1="79" x2="212" y2="55" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="210" y="44" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="219" y="57" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* Callout C: Right Mouse Button */}
              <circle cx="148" cy="75" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="148" y1="75" x2="212" y2="105" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="210" y="94" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="219" y="107" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* Callout D: Palm Rest / Body */}
              <circle cx="120" cy="180" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="120" y1="180" x2="28" y2="195" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="12" y="184" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="21" y="197" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Left Mouse Button (Primary Button for Clicking & Opening)' },
              { label: 'B', answer: 'Scroll Wheel (for Navigating up and down documents)' },
              { label: 'C', answer: 'Right Mouse Button (Secondary Button for Context Menus)' },
              { label: 'D', answer: 'Palm Rest / Mouse Chassis / Body' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. COMPUTER HARDWARE SYSTEM (Desktop PC, VDU, Tower, Keyboard, Mouse)
  if (diagramType === 'computer_hardware') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 2: Basic Hardware Components of a Desktop Computer
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-52 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 200" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* MONITOR / DISPLAY */}
              {/* Outer Bezel */}
              <rect x="25" y="20" width="105" height="75" rx="4" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
              {/* Inner Active Screen */}
              <rect x="31" y="26" width="93" height="60" rx="1" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
              {/* Desktop Window Simulation on Screen */}
              <rect x="36" y="32" width="45" height="30" fill="#ffffff" stroke="#64748b" strokeWidth="1" />
              <line x1="36" y1="38" x2="81" y2="38" stroke="#64748b" strokeWidth="1" />
              {/* Stand Neck & Base */}
              <polygon points="70,95 85,95 88,110 67,110" fill="#64748b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="77.5" cy="112" rx="22" ry="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />

              {/* SYSTEM UNIT / CPU TOWER */}
              <rect x="150" y="15" width="60" height="110" rx="3" fill="#f1f5f9" stroke="#0f172a" strokeWidth="2.5" />
              {/* Optical Drive Slot */}
              <rect x="158" y="28" width="44" height="8" rx="1" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1" />
              <circle cx="196" cy="32" r="1.5" fill="#0f172a" />
              {/* Power Button & LED */}
              <circle cx="180" cy="50" r="4.5" fill="#0f172a" stroke="none" />
              <circle cx="180" cy="50" r="2" fill="#38bdf8" stroke="none" />
              {/* Front USB Ports */}
              <rect x="162" y="65" width="8" height="4" fill="#0f172a" />
              <rect x="174" y="65" width="8" height="4" fill="#0f172a" />
              {/* Cooling Ventilation Louvers */}
              <line x1="158" y1="88" x2="202" y2="88" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="158" y1="94" x2="202" y2="94" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="158" y1="100" x2="202" y2="100" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="158" y1="106" x2="202" y2="106" stroke="#94a3b8" strokeWidth="1.5" />

              {/* KEYBOARD */}
              <polygon points="20,135 125,135 120,165 15,165" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
              {/* Key Matrix Rows */}
              <line x1="24" y1="142" x2="120" y2="142" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 2" />
              <line x1="22" y1="149" x2="118" y2="149" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 2" />
              <line x1="20" y1="156" x2="116" y2="156" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 2" />
              {/* Spacebar */}
              <line x1="45" y1="161" x2="90" y2="161" stroke="#0f172a" strokeWidth="2" />

              {/* MOUSE & MOUSEPAD */}
              <rect x="145" y="140" width="38" height="32" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
              <ellipse cx="164" cy="156" rx="9" ry="12" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              <line x1="164" y1="144" x2="164" y2="152" stroke="#0f172a" strokeWidth="1" />

              {/* Callouts */}
              {/* A: Monitor */}
              <circle cx="77" cy="30" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="77" y1="30" x2="15" y2="15" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="5" y="5" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="14" y="18" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: System Unit */}
              <circle cx="180" cy="20" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="180" y1="20" x2="235" y2="15" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="230" y="5" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="239" y="18" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Keyboard */}
              <circle cx="70" cy="150" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="70" y1="150" x2="15" y2="185" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="5" y="175" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="14" y="188" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: Mouse */}
              <circle cx="164" cy="156" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="164" y1="156" x2="235" y2="165" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="230" y="155" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="239" y="168" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Monitor / Visual Display Unit (VDU) - Output device' },
              { label: 'B', answer: 'System Unit / CPU Tower (Houses the processor, motherboard, memory)' },
              { label: 'C', answer: 'Keyboard (Primary text input device)' },
              { label: 'D', answer: 'Mouse (Pointing and selection input device)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 3. DESKTOP GUI & OPERATING SYSTEM ENVIRONMENT
  if (diagramType === 'desktop_screen') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 3: The Graphical User Interface (GUI) Desktop Environment
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-52 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 200" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* Monitor Screen Frame */}
              <rect x="15" y="15" width="230" height="155" rx="6" fill="#0f172a" stroke="#0f172a" strokeWidth="2" />
              {/* Screen Display Area */}
              <rect x="22" y="22" width="216" height="141" rx="2" fill="#f8fafc" stroke="none" />

              {/* Desktop Icons (A) */}
              {/* Icon 1: Folder */}
              <rect x="30" y="32" width="14" height="11" rx="2" fill="#f59e0b" stroke="#0f172a" strokeWidth="1" />
              <rect x="30" y="30" width="6" height="3" rx="1" fill="#d97706" />
              <line x1="28" y1="46" x2="46" y2="46" stroke="#475569" strokeWidth="1.5" />

              {/* Icon 2: Document */}
              <rect x="30" y="55" width="14" height="14" rx="2" fill="#3b82f6" stroke="#0f172a" strokeWidth="1" />
              <line x1="33" y1="60" x2="41" y2="60" stroke="#ffffff" strokeWidth="1" />
              <line x1="33" y1="64" x2="39" y2="64" stroke="#ffffff" strokeWidth="1" />
              <line x1="28" y1="72" x2="46" y2="72" stroke="#475569" strokeWidth="1.5" />

              {/* Icon 3: Recycle Bin */}
              <rect x="30" y="81" width="14" height="14" rx="2" fill="#10b981" stroke="#0f172a" strokeWidth="1" />
              <line x1="28" y1="98" x2="46" y2="98" stroke="#475569" strokeWidth="1.5" />

              {/* Open Application Window in Foreground */}
              <rect x="75" y="35" width="125" height="85" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              {/* Window Title Bar */}
              <rect x="75" y="35" width="125" height="16" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="1" />
              <text x="82" y="46" fill="#ffffff" fontSize="7" fontWeight="bold" fontFamily="sans-serif">Word Processor - Document1</text>
              {/* Window Control Buttons: Min, Max, Close */}
              <rect x="174" y="39" width="6" height="6" rx="1" fill="#94a3b8" />
              <rect x="182" y="39" width="6" height="6" rx="1" fill="#94a3b8" />
              <rect x="190" y="39" width="6" height="6" rx="1" fill="#ef4444" />
              {/* Window Document Content Lines */}
              <line x1="85" y1="62" x2="185" y2="62" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="85" y1="72" x2="175" y2="72" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="85" y1="82" x2="155" y2="82" stroke="#cbd5e1" strokeWidth="1.5" />

              {/* TASKBAR (C) */}
              <rect x="22" y="141" width="216" height="22" fill="#1e293b" stroke="none" />
              {/* Start Button (B) */}
              <rect x="26" y="144" width="22" height="16" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1" />
              {/* Start Logo Squares */}
              <rect x="30" y="148" width="4" height="4" fill="#ffffff" />
              <rect x="36" y="148" width="4" height="4" fill="#ffffff" />
              <rect x="30" y="153" width="4" height="4" fill="#ffffff" />
              <rect x="36" y="153" width="4" height="4" fill="#ffffff" />

              {/* Pinned Taskbar Apps */}
              <rect x="54" y="146" width="12" height="12" rx="2" fill="#38bdf8" />
              <rect x="70" y="146" width="12" height="12" rx="2" fill="#f59e0b" />

              {/* Notification Area / System Tray (D) */}
              <rect x="175" y="144" width="58" height="16" rx="3" fill="#334155" />
              <circle cx="183" cy="152" r="2" fill="#22c55e" />
              <text x="192" y="155" fill="#f8fafc" fontSize="8" fontWeight="bold" fontFamily="monospace">10:45 AM</text>

              {/* Monitor Stand Base */}
              <polygon points="115,170 145,170 152,190 108,190" fill="#64748b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="130" cy="192" rx="35" ry="5" fill="#94a3b8" stroke="#0f172a" strokeWidth="2" />

              {/* Callouts */}
              {/* A: Desktop Icons */}
              <circle cx="38" cy="62" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="38" y1="62" x2="10" y2="62" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="2" y="52" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="11" y="65" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Start Button */}
              <circle cx="37" cy="152" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="37" y1="152" x2="37" y2="182" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="28" y="180" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="37" y="193" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Taskbar */}
              <circle cx="115" cy="152" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="115" y1="152" x2="115" y2="128" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="106" y="112" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="115" y="125" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: System Tray */}
              <circle cx="204" cy="152" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="204" y1="152" x2="242" y2="152" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="238" y="142" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="247" y="155" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Desktop Icons (Files, Folders, Application Shortcuts)' },
              { label: 'B', answer: 'Start Button / Start Menu (Access to all programs & power settings)' },
              { label: 'C', answer: 'Taskbar (Displays running applications & pinned taskbar items)' },
              { label: 'D', answer: 'Notification Area / System Tray (Displays System Clock, Network & Volume)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. PLANT CELL (Biological Cross-Section with Detailed Organelles)
  if (diagramType === 'plant_cell') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 4: Detailed Structure of a Typical Plant Cell
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-56 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 220" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* Outer Primary Cell Wall (Thick Rigid Hexagonal Shell) */}
              <polygon 
                points="40,25 215,20 245,175 195,205 35,200 15,65" 
                fill="#ecfdf5" 
                stroke="#065f46" 
                strokeWidth="4" 
              />
              {/* Secondary Cell Wall & Middle Lamella */}
              <polygon 
                points="43,29 212,24 241,172 193,201 38,196 19,67" 
                fill="#f0fdf4" 
                stroke="#10b981" 
                strokeWidth="2" 
              />
              {/* Plasma Membrane */}
              <polygon 
                points="48,34 207,30 235,167 188,195 44,190 25,72" 
                fill="#ffffff" 
                stroke="#0f172a" 
                strokeWidth="1.5" 
              />

              {/* Cytoplasm Matrix Stippling Points */}
              <circle cx="55" cy="50" r="1" fill="#94a3b8" />
              <circle cx="75" cy="40" r="1" fill="#94a3b8" />
              <circle cx="185" cy="45" r="1" fill="#94a3b8" />
              <circle cx="170" cy="180" r="1" fill="#94a3b8" />
              <circle cx="50" cy="165" r="1" fill="#94a3b8" />

              {/* Large Central Vacuole (Takes up majority of mature plant cell) */}
              <path 
                d="M 95,65 C 160,50 210,90 205,145 C 200,185 130,190 90,175 C 65,160 60,110 80,75 Z" 
                fill="#f0f9ff" 
                stroke="#0284c7" 
                strokeWidth="2" 
              />
              {/* Vacuolar Sap Texture Lines */}
              <path d="M 110,95 Q 140,110 170,95" stroke="#bae6fd" strokeWidth="1" strokeDasharray="3 3" />
              <path d="M 100,135 Q 140,150 180,135" stroke="#bae6fd" strokeWidth="1" strokeDasharray="3 3" />

              {/* NUCLEUS with Double Envelope, Nuclear Pores & Nucleolus */}
              <circle cx="65" cy="100" r="22" fill="#faf5ff" stroke="#7e22ce" strokeWidth="2" strokeDasharray="6 2" />
              {/* Chromatin Network */}
              <path d="M 55,90 Q 65,85 75,95 Q 60,105 70,115" stroke="#c084fc" strokeWidth="1" />
              {/* Dense Nucleolus */}
              <circle cx="68" cy="98" r="7" fill="#6b21a8" stroke="none" />

              {/* CHLOROPLASTS (with Thylakoid Stacks / Grana) */}
              {/* Chloroplast 1 (Top Left) */}
              <g transform="translate(70, 38) rotate(15)">
                <ellipse cx="0" cy="0" rx="14" ry="8" fill="#dcfce7" stroke="#15803d" strokeWidth="1.5" />
                <line x1="-8" y1="-3" x2="-8" y2="3" stroke="#166534" strokeWidth="1.5" />
                <line x1="-3" y1="-4" x2="-3" y2="4" stroke="#166534" strokeWidth="1.5" />
                <line x1="2" y1="-4" x2="2" y2="4" stroke="#166534" strokeWidth="1.5" />
                <line x1="7" y1="-3" x2="7" y2="3" stroke="#166534" strokeWidth="1.5" />
              </g>

              {/* Chloroplast 2 (Bottom Right) */}
              <g transform="translate(195, 80) rotate(-20)">
                <ellipse cx="0" cy="0" rx="14" ry="8" fill="#dcfce7" stroke="#15803d" strokeWidth="1.5" />
                <line x1="-7" y1="-3" x2="-7" y2="3" stroke="#166534" strokeWidth="1.5" />
                <line x1="-2" y1="-4" x2="-2" y2="4" stroke="#166534" strokeWidth="1.5" />
                <line x1="3" y1="-4" x2="3" y2="4" stroke="#166534" strokeWidth="1.5" />
                <line x1="8" y1="-3" x2="8" y2="3" stroke="#166534" strokeWidth="1.5" />
              </g>

              {/* Mitochondria with Cristae Foldings */}
              <g transform="translate(50, 160) rotate(-40)">
                <ellipse cx="0" cy="0" rx="12" ry="6" fill="#ffedd5" stroke="#c2410c" strokeWidth="1.5" />
                <path d="M -8,0 Q -4,-3 0,0 Q 4,3 8,0" stroke="#ea580c" strokeWidth="1" fill="none" />
              </g>

              {/* Callouts */}
              {/* A: Cell Wall */}
              <circle cx="130" cy="22" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="130" y1="22" x2="130" y2="5" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="121" y="-5" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="130" y="8" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Nucleus */}
              <circle cx="68" cy="98" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="68" y1="98" x2="12" y2="105" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="2" y="96" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="11" y="109" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Large Central Vacuole */}
              <circle cx="140" cy="120" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="140" y1="120" x2="140" y2="205" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="131" y="196" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="140" y="209" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: Chloroplast */}
              <circle cx="195" cy="80" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="195" y1="80" x2="242" y2="80" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="238" y="71" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="247" y="84" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Cell Wall (Rigid outer boundary made of cellulose for support and shape)' },
              { label: 'B', answer: 'Nucleus / Nucleolus (Controls cellular activities and stores genetic DNA)' },
              { label: 'C', answer: 'Large Central Vacuole (Stores cell sap, maintains turgor pressure)' },
              { label: 'D', answer: 'Chloroplast (Contains chlorophyll pigments for Photosynthesis)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 5. SCIENCE LABORATORY APPARATUS (Thermometer, Beaker, Tripod, Bunsen Burner)
  if (diagramType === 'science_apparatus') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 5: Laboratory Heating Setup & Apparatus
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-60 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 240" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* LABORATORY THERMOMETER (A) */}
              <rect x="127" y="10" width="6" height="95" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              {/* Capillary Tube Bore & Mercury Thread */}
              <line x1="130" y1="40" x2="130" y2="98" stroke="#ef4444" strokeWidth="2" />
              <circle cx="130" cy="100" r="4.5" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
              {/* Graduation Markings */}
              <line x1="128" y1="25" x2="132" y2="25" stroke="#0f172a" strokeWidth="0.8" />
              <line x1="128" y1="35" x2="132" y2="35" stroke="#0f172a" strokeWidth="0.8" />
              <line x1="128" y1="45" x2="132" y2="45" stroke="#0f172a" strokeWidth="0.8" />
              <line x1="128" y1="55" x2="132" y2="55" stroke="#0f172a" strokeWidth="0.8" />

              {/* BEAKER WITH LIQUID (B) */}
              {/* Glass Beaker Outline */}
              <path 
                d="M 95,45 L 95,115 C 95,125 165,125 165,115 L 165,45" 
                stroke="#0f172a" 
                strokeWidth="2.5" 
                fill="none" 
              />
              {/* Beaker Spout Lip & Rim */}
              <line x1="91" y1="45" x2="95" y2="47" stroke="#0f172a" strokeWidth="2" />
              <line x1="95" y1="47" x2="165" y2="47" stroke="#0f172a" strokeWidth="1.5" />
              {/* Graduation Volume Lines (50ml, 100ml, 150ml) */}
              <line x1="98" y1="65" x2="110" y2="65" stroke="#64748b" strokeWidth="1" />
              <line x1="98" y1="80" x2="115" y2="80" stroke="#64748b" strokeWidth="1" />
              <line x1="98" y1="95" x2="110" y2="95" stroke="#64748b" strokeWidth="1" />
              {/* Liquid with Curved Meniscus */}
              <path 
                d="M 97,72 Q 130,76 163,72 L 163,115 C 163,123 97,123 97,115 Z" 
                fill="#e0f2fe" 
                stroke="#38bdf8" 
                strokeWidth="1" 
              />

              {/* WIRE GAUZE with Ceramic Center (C) */}
              <line x1="75" y1="126" x2="185" y2="126" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
              <rect x="105" y="124" width="50" height="4" rx="1" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1" />

              {/* TRIPOD STAND */}
              {/* Left Leg */}
              <line x1="88" y1="127" x2="60" y2="215" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
              {/* Right Leg */}
              <line x1="172" y1="127" x2="200" y2="215" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
              {/* Center Rear Leg */}
              <line x1="130" y1="127" x2="130" y2="215" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />

              {/* BUNSEN BURNER (D) */}
              {/* Cast Iron Heavy Base */}
              <ellipse cx="130" cy="216" rx="28" ry="6" fill="#334155" stroke="#0f172a" strokeWidth="2" />
              {/* Gas Intake Tube */}
              <path d="M 130,205 Q 160,205 175,215" stroke="#64748b" strokeWidth="3" fill="none" />
              {/* Air-Hole Collar */}
              <rect x="123" y="185" width="14" height="12" rx="1" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
              <circle cx="130" cy="191" r="2.5" fill="#0f172a" />
              {/* Metallic Barrel Tube */}
              <rect x="125" y="152" width="10" height="33" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />
              {/* Roaring Two-Zone Flame */}
              {/* Outer Oxidizing Flame Zone */}
              <path 
                d="M 125,152 C 118,140 120,130 130,127 C 140,130 142,140 135,152 Z" 
                fill="#fde047" 
                stroke="#f97316" 
                strokeWidth="1" 
              />
              {/* Inner Unburnt Gas Cone */}
              <path 
                d="M 127,152 C 124,146 126,140 130,137 C 134,140 136,146 133,152 Z" 
                fill="#60a5fa" 
                stroke="none" 
              />

              {/* Callouts */}
              {/* A: Thermometer */}
              <circle cx="130" cy="25" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="130" y1="25" x2="45" y2="25" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="36" y="16" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="45" y="29" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Beaker */}
              <circle cx="165" cy="80" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="165" y1="80" x2="225" y2="80" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="220" y="71" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="229" y="84" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Wire Gauze & Tripod */}
              <circle cx="75" cy="126" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="75" y1="126" x2="25" y2="126" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="16" y="117" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="25" y="130" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: Bunsen Burner */}
              <circle cx="130" cy="170" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="130" y1="170" x2="225" y2="170" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="220" y="161" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="229" y="174" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Laboratory Thermometer (for Measuring liquid temperature)' },
              { label: 'B', answer: 'Graduated Glass Beaker (contains liquid being heated)' },
              { label: 'C', answer: 'Wire Gauze with Ceramic Mat (Distributes heat evenly) on Tripod Stand' },
              { label: 'D', answer: 'Bunsen Burner (Gas heat source with adjustable air-hole collar)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 6. SIMPLE ELECTRIC CIRCUIT (Standard Schematic with Battery, Switch, Lamp, Wire)
  if (diagramType === 'electric_circuit') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 6: Schematic of a Simple Electric Circuit Loop
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-56 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 200" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* Circuit Conductor Wire Loop */}
              <path 
                d="M 100,30 L 40,30 L 40,165 L 105,165 M 155,165 L 220,165 L 220,115 M 220,70 L 220,30 L 160,30" 
                stroke="#0f172a" 
                strokeWidth="2.5" 
                strokeLinecap="round" 
              />

              {/* BATTERY / DRY CELL (A) */}
              {/* Long Positive Plate */}
              <line x1="115" y1="18" x2="115" y2="42" stroke="#0f172a" strokeWidth="3" />
              {/* Short Thick Negative Plate */}
              <line x1="125" y1="24" x2="125" y2="36" stroke="#0f172a" strokeWidth="5" />
              {/* Long Positive Plate 2 */}
              <line x1="135" y1="18" x2="135" y2="42" stroke="#0f172a" strokeWidth="3" />
              {/* Short Thick Negative Plate 2 */}
              <line x1="145" y1="24" x2="145" y2="36" stroke="#0f172a" strokeWidth="5" />
              {/* Polarities */}
              <text x="106" y="18" fill="#0f172a" fontSize="12" fontWeight="bold" fontFamily="sans-serif">+</text>
              <text x="151" y="18" fill="#0f172a" fontSize="14" fontWeight="bold" fontFamily="sans-serif">-</text>

              {/* KNIFE SWITCH (B) */}
              {/* Pivot Terminal Terminal Dot */}
              <circle cx="220" cy="115" r="4" fill="#0f172a" />
              {/* Open Contact Terminal Dot */}
              <circle cx="220" cy="70" r="4" fill="#0f172a" />
              {/* Open Switch Lever Arm */}
              <line x1="220" y1="115" x2="238" y2="72" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
              {/* Insulated Handle Tip */}
              <circle cx="239" cy="71" r="3" fill="#dc2626" />

              {/* ELECTRIC LAMP / BULB (C) */}
              {/* Outer Circular Envelope */}
              <circle cx="130" cy="165" r="16" fill="#fefce8" stroke="#0f172a" strokeWidth="2" />
              {/* Internal Crossed Filament */}
              <line x1="119" y1="154" x2="141" y2="176" stroke="#d97706" strokeWidth="2.5" />
              <line x1="119" y1="176" x2="141" y2="154" stroke="#d97706" strokeWidth="2.5" />

              {/* CONNECTING WIRE CORNER (D) */}
              <circle cx="40" cy="100" r="3" fill="#0f172a" />

              {/* Callouts */}
              {/* A: Battery */}
              <circle cx="130" cy="30" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="130" y1="30" x2="130" y2="5" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="121" y="-5" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="130" y="8" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Switch */}
              <circle cx="230" cy="95" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="230" y1="95" x2="252" y2="95" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="242" y="86" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="251" y="99" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Lamp / Bulb */}
              <circle cx="130" cy="165" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="130" y1="165" x2="130" y2="192" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="121" y="183" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="130" y="196" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: Connecting Wire */}
              <circle cx="40" cy="100" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="40" y1="100" x2="12" y2="100" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="2" y="91" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="11" y="104" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Electric Dry Cell / Battery (DC Power Source)' },
              { label: 'B', answer: 'Open Switch / Key (Controls the flow of current in the circuit)' },
              { label: 'C', answer: 'Electric Lamp / Filament Bulb (Converts electrical energy to light)' },
              { label: 'D', answer: 'Connecting Wire / Copper Conductor (Provides closed path for current)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 7. BAR CHART & DATA HANDLING (High-Precision Technical Histogram)
  if (diagramType === 'bar_chart') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 7: Bar Graph of Student Terminal Assessment Scores
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-56 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 260 210" className="w-full h-full text-slate-900 stroke-current fill-none">
              <defs>
                <pattern id="diagHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#64748b" strokeWidth="1.5" />
                </pattern>
              </defs>

              {/* Grid Lines */}
              <line x1="45" y1="35" x2="235" y2="35" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="2 2" />
              <line x1="45" y1="65" x2="235" y2="65" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="2 2" />
              <line x1="45" y1="95" x2="235" y2="95" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="2 2" />
              <line x1="45" y1="125" x2="235" y2="125" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="2 2" />

              {/* Coordinate Axes */}
              <line x1="45" y1="20" x2="45" y2="155" stroke="#0f172a" strokeWidth="2.5" />
              <line x1="45" y1="155" x2="245" y2="155" stroke="#0f172a" strokeWidth="2.5" />
              {/* Axis Arrows */}
              <polygon points="45,15 41,25 49,25" fill="#0f172a" />
              <polygon points="250,155 240,151 240,159" fill="#0f172a" />

              {/* Y-Axis Calibration Ticks & Numbers */}
              <text x="35" y="38" textAnchor="end" fill="#0f172a" fontSize="9" fontWeight="bold" fontFamily="monospace">40</text>
              <text x="35" y="68" textAnchor="end" fill="#0f172a" fontSize="9" fontWeight="bold" fontFamily="monospace">30</text>
              <text x="35" y="98" textAnchor="end" fill="#0f172a" fontSize="9" fontWeight="bold" fontFamily="monospace">20</text>
              <text x="35" y="128" textAnchor="end" fill="#0f172a" fontSize="9" fontWeight="bold" fontFamily="monospace">10</text>
              <text x="35" y="158" textAnchor="end" fill="#0f172a" fontSize="9" fontWeight="bold" fontFamily="monospace">0</text>

              {/* BARS */}
              {/* Bar 1: Math (Score 30) */}
              <rect x="60" y="65" width="26" height="90" fill="#93c5fd" stroke="#0f172a" strokeWidth="2" />
              <text x="73" y="172" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">Math</text>

              {/* Bar 2: Science (Score 40 - Peak B) */}
              <rect x="102" y="35" width="26" height="120" fill="url(#diagHatch)" stroke="#0f172a" strokeWidth="2" />
              <text x="115" y="172" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">Sci</text>

              {/* Bar 3: English (Score 10 - Minimum C) */}
              <rect x="144" y="125" width="26" height="30" fill="#fcd34d" stroke="#0f172a" strokeWidth="2" />
              <text x="157" y="172" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">Eng</text>

              {/* Bar 4: Computing (Score 35) */}
              <rect x="186" y="50" width="26" height="105" fill="#86efac" stroke="#0f172a" strokeWidth="2" />
              <text x="199" y="172" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">Comp</text>

              {/* Callouts */}
              {/* A: Y-Axis (Frequency) */}
              <circle cx="45" cy="40" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="45" y1="40" x2="12" y2="40" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="2" y="31" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="11" y="44" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Peak Category Bar */}
              <circle cx="115" cy="35" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="115" y1="35" x2="115" y2="12" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="106" y="2" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="115" y="15" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Lowest Category Bar */}
              <circle cx="157" cy="125" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="157" y1="125" x2="157" y2="105" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="148" y="88" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="157" y="101" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>

              {/* D: X-Axis Categories */}
              <circle cx="230" cy="155" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="230" y1="155" x2="230" y2="195" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="221" y="186" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="230" y="199" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">D</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Vertical Axis / Y-Axis (Frequency / Number of Students)' },
              { label: 'B', answer: 'Modal / Peak Bar (Highest score category = Science)' },
              { label: 'C', answer: 'Minimum Bar (Lowest score category = English)' },
              { label: 'D', answer: 'Horizontal Axis / X-Axis (Curriculum Subject Categories)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 8. GEOMETRY / MATHEMATICS (Euclidean Right-Angled Triangle)
  if (diagramType === 'geometry') {
    return (
      <div className="my-4 p-4 bg-white border-2 border-slate-800 rounded-lg max-w-xl mx-auto space-y-4">
        <div className="text-center font-bold text-xs uppercase tracking-widest text-slate-900 border-b border-slate-300 pb-1.5">
          Figure 8: Right-Angled Triangle Trigonometric Geometry
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="relative w-64 h-56 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 240 200" className="w-full h-full text-slate-900 stroke-current fill-none">
              {/* Right Triangle Body */}
              <polygon points="50,30 50,160 190,160" fill="#f8fafc" stroke="#0f172a" strokeWidth="3" />
              {/* 90-Degree Right Angle Symbol */}
              <rect x="50" y="142" width="18" height="18" fill="none" stroke="#0f172a" strokeWidth="2" />

              {/* Angle Theta θ Arc */}
              <path d="M 160,160 A 30,30 0 0,0 170,146" stroke="#0f172a" strokeWidth="2" />
              <text x="150" y="152" fill="#0f172a" fontSize="13" fontWeight="bold" fontFamily="serif">θ</text>

              {/* Vertices */}
              <text x="45" y="22" fill="#0f172a" fontSize="12" fontWeight="bold" fontFamily="serif">P</text>
              <text x="32" y="172" fill="#0f172a" fontSize="12" fontWeight="bold" fontFamily="serif">Q</text>
              <text x="198" y="172" fill="#0f172a" fontSize="12" fontWeight="bold" fontFamily="serif">R</text>

              {/* Callouts */}
              {/* A: Opposite Side */}
              <circle cx="50" cy="95" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="50" y1="95" x2="15" y2="95" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="5" y="86" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="14" y="99" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">A</text>

              {/* B: Adjacent Side */}
              <circle cx="120" cy="160" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="120" y1="160" x2="120" y2="190" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="111" y="180" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="120" y="193" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">B</text>

              {/* C: Hypotenuse */}
              <circle cx="120" cy="95" r="3.5" fill="#0f172a" stroke="none" />
              <line x1="120" y1="95" x2="155" y2="65" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="155" y="55" width="18" height="18" rx="3" fill="#0f172a" stroke="none" />
              <text x="164" y="68" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">C</text>
            </svg>
          </div>

          <div className="space-y-2 flex-1 w-full text-xs font-serif">
            {[
              { label: 'A', answer: 'Opposite Side / Perpendicular Height (relative to angle θ)' },
              { label: 'B', answer: 'Adjacent Side / Base' },
              { label: 'C', answer: 'Hypotenuse (Longest side opposite the right angle)' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-950 w-7">({item.label})</span>
                {isScheme ? (
                  <div className="flex-1 p-1 bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold rounded">
                    {item.answer}
                  </div>
                ) : (
                  <div className="flex-1 border-b border-dotted border-slate-700 h-5 flex items-end">
                    <span className="text-[10px] text-slate-400">...........................................................................</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
