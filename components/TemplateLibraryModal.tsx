import React, { useState, useEffect } from 'react';
import { PredefinedTemplate } from '../types';
import { PREDEFINED_TEMPLATES } from '../data/predefinedTemplates';
import { 
  X, Search, BookOpen, GraduationCap, Zap, ChevronRight, Target, 
  Globe, Heart, Clock, AlertCircle, BookOpenCheck, ChevronLeft 
} from 'lucide-react';

interface TemplateLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (template: PredefinedTemplate) => void;
  isDark: boolean;
}

const CATEGORY_CONFIG: Record<string, {
  icon: React.ComponentType<any>;
  color: string;
  darkColor: string;
  bgLight: string;
  bgDark: string;
  accent: string;
}> = {
  'General': {
    icon: GraduationCap,
    color: 'text-emerald-600',
    darkColor: 'text-emerald-400',
    bgLight: 'bg-emerald-500',
    bgDark: 'bg-emerald-400',
    accent: 'emerald',
  },
  'STEM': {
    icon: Zap,
    color: 'text-amber-600',
    darkColor: 'text-amber-400',
    bgLight: 'bg-amber-500',
    bgDark: 'bg-amber-400',
    accent: 'amber',
  },
  'Literacy': {
    icon: BookOpen,
    color: 'text-[#3a5ed8]',
    darkColor: 'text-[#00c0f3]',
    bgLight: 'bg-[#456ef4]',
    bgDark: 'bg-[#00c0f3]',
    accent: 'indigo',
  },
  'Humanities': {
    icon: Globe,
    color: 'text-sky-600',
    darkColor: 'text-sky-400',
    bgLight: 'bg-sky-500',
    bgDark: 'bg-sky-400',
    accent: 'sky',
  },
  'Special Needs': {
    icon: Heart,
    color: 'text-rose-600',
    darkColor: 'text-rose-400',
    bgLight: 'bg-rose-500',
    bgDark: 'bg-rose-400',
    accent: 'rose',
  },
};

const DEFAULT_CONFIG = {
  icon: BookOpenCheck,
  color: 'text-[#334155]',
  darkColor: 'text-[#94a3b8]',
  bgLight: 'bg-[#f6f8fc]0',
  bgDark: 'bg-slate-400',
  accent: 'slate',
};

export const TemplateLibraryModal: React.FC<TemplateLibraryModalProps> = ({ isOpen, onClose, onSelect, isDark }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('All');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'list' | 'preview'>('list');

  useEffect(() => {
    if (isOpen) {
      if (PREDEFINED_TEMPLATES.length > 0) {
        setSelectedTemplateId(PREDEFINED_TEMPLATES[0].id);
      }
      setViewMode('list');
    }
  }, [isOpen]);

  useEffect(() => {
    setViewMode('list');
  }, [search, filter]);

  if (!isOpen) return null;

  const categories = ['All', ...new Set(PREDEFINED_TEMPLATES.map(t => t.category))];
  
  const filtered = PREDEFINED_TEMPLATES.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase()) || 
                          t.description.toLowerCase().includes(search.toLowerCase()) ||
                          t.data.subject.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'All' || t.category === filter;
    return matchesSearch && matchesFilter;
  });

  const activeTemplate = filtered.find(t => t.id === selectedTemplateId) || filtered[0] || null;
  const config = activeTemplate ? (CATEGORY_CONFIG[activeTemplate.category] || DEFAULT_CONFIG) : DEFAULT_CONFIG;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: isDark ? 'rgba(2,6,23,0.75)' : 'rgba(15,23,42,0.4)', backdropFilter: 'blur(8px)' }}
    >
      <div 
        className="w-full max-w-4xl flex flex-col overflow-hidden"
        style={{
          height: 'min(78vh, 680px)',
          borderRadius: '20px',
          backgroundColor: isDark ? 'rgba(15,23,42,0.97)' : 'rgba(255,255,255,0.98)',
          border: `1px solid ${isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'}`,
          boxShadow: isDark 
            ? '0 25px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(51,65,85,0.2)' 
            : '0 25px 60px rgba(0,0,0,0.12), 0 0 0 1px rgba(226,232,240,0.5)',
        }}
      >
        {/* ─── Compact Header ─── */}
        <div 
          className="flex items-center justify-between flex-shrink-0"
          style={{
            padding: '14px 20px',
            borderBottom: `1px solid ${isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.8)'}`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div 
              className="flex-shrink-0 flex items-center justify-center"
              style={{
                width: 32, height: 32, borderRadius: 10,
                background: isDark 
                  ? 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(79,70,229,0.08))' 
                  : 'linear-gradient(135deg, rgba(20,184,166,0.1), rgba(6,182,212,0.06))',
              }}
            >
              <BookOpenCheck size={16} className={isDark ? 'text-[#00c0f3]' : 'text-teal-600'} />
            </div>
            <div className="min-w-0">
              <h2 
                className="font-semibold truncate"
                style={{ fontSize: 15, lineHeight: '20px', color: isDark ? '#e2e8f0' : '#1e293b' }}
              >
                Template Library
              </h2>
              <p 
                className="truncate"
                style={{ fontSize: 11, lineHeight: '14px', color: isDark ? '#64748b' : '#94a3b8', marginTop: 1 }}
              >
                NaCCA-aligned pedagogical frameworks
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="flex-shrink-0 flex items-center justify-center transition-colors"
            style={{
              width: 32, height: 32, borderRadius: 8,
              color: isDark ? '#64748b' : '#94a3b8',
            }}
            onMouseEnter={(e) => { 
              e.currentTarget.style.backgroundColor = isDark ? 'rgba(51,65,85,0.5)' : 'rgba(241,245,249,1)';
              e.currentTarget.style.color = isDark ? '#e2e8f0' : '#334155';
            }}
            onMouseLeave={(e) => { 
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = isDark ? '#64748b' : '#94a3b8';
            }}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* ─── Body: Master-Detail ─── */}
        <div className="tl-modal-body flex-1 flex min-h-0 overflow-hidden">
          
          {/* ── Left: List Panel ── */}
          <div 
            className="tl-list-panel flex flex-col min-h-0 overflow-hidden"
            style={{
              width: viewMode === 'preview' ? '0px' : '100%',
              minWidth: viewMode === 'preview' ? 0 : undefined,
              flex: viewMode === 'preview' ? '0 0 0px' : undefined,
              borderRight: isDark ? '1px solid rgba(51,65,85,0.3)' : '1px solid rgba(226,232,240,0.6)',
              display: viewMode === 'preview' ? 'none' : 'flex',
            }}
            // On large screens, always show list panel
            // We handle this with a CSS class override below
          >
            {/* Search + Filters */}
            <div 
              className="flex-shrink-0"
              style={{
                padding: '12px 16px',
                borderBottom: `1px solid ${isDark ? 'rgba(51,65,85,0.3)' : 'rgba(226,232,240,0.5)'}`,
              }}
            >
              {/* Search */}
              <div className="relative">
                <Search 
                  size={14} 
                  style={{ 
                    position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)',
                    color: isDark ? '#475569' : '#94a3b8',
                  }} 
                />
                <input 
                  type="text"
                  placeholder="Search templates..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '7px 12px 7px 30px',
                    borderRadius: 10,
                    fontSize: 13,
                    border: `1px solid ${isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,1)'}`,
                    backgroundColor: isDark ? 'rgba(30,41,59,0.5)' : '#fff',
                    color: isDark ? '#e2e8f0' : '#1e293b',
                    outline: 'none',
                  }}
                  aria-label="Search templates"
                />
              </div>

              {/* Category Tabs */}
              <div 
                className="flex gap-1 overflow-x-auto" 
                style={{ marginTop: 10, paddingBottom: 2 }}
              >
                {categories.map(cat => {
                  const isActive = filter === cat;
                  const catConfig = CATEGORY_CONFIG[cat];
                  return (
                    <button
                      key={cat}
                      onClick={() => setFilter(cat)}
                      className="flex-shrink-0 transition-all"
                      style={{
                        padding: '4px 10px',
                        borderRadius: 7,
                        fontSize: 11,
                        fontWeight: isActive ? 600 : 500,
                        whiteSpace: 'nowrap',
                        color: isActive 
                          ? (isDark ? '#e2e8f0' : '#1e293b')
                          : (isDark ? '#64748b' : '#64748b'),
                        backgroundColor: isActive 
                          ? (isDark ? 'rgba(51,65,85,0.5)' : 'rgba(241,245,249,1)')
                          : 'transparent',
                      }}
                      aria-label={`Filter by ${cat}`}
                    >
                      {cat === 'All' ? 'All' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Template List */}
            <div 
              className="flex-1 overflow-y-auto custom-scrollbar"
              style={{ padding: '8px 8px' }}
            >
              {filtered.length > 0 ? (
                filtered.map(template => {
                  const tConfig = CATEGORY_CONFIG[template.category] || DEFAULT_CONFIG;
                  const isSelected = activeTemplate?.id === template.id;

                  return (
                    <button
                      key={template.id}
                      onClick={() => {
                        setSelectedTemplateId(template.id);
                        setViewMode('preview');
                      }}
                      className="group w-full text-left transition-all"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 12,
                        marginBottom: 2,
                        backgroundColor: isSelected
                          ? (isDark ? 'rgba(51,65,85,0.4)' : 'rgba(241,245,249,0.8)')
                          : 'transparent',
                        border: isSelected 
                          ? `1px solid ${isDark ? 'rgba(71,85,105,0.4)' : 'rgba(203,213,225,0.6)'}` 
                          : '1px solid transparent',
                        cursor: 'pointer',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,1)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      {/* Category color dot */}
                      <div 
                        className="flex-shrink-0"
                        style={{
                          width: 8, height: 8, borderRadius: '50%',
                          backgroundColor: isDark
                            ? (tConfig.accent === 'emerald' ? '#34d399' :
                               tConfig.accent === 'amber' ? '#fbbf24' :
                               tConfig.accent === 'indigo' ? '#818cf8' :
                               tConfig.accent === 'sky' ? '#38bdf8' :
                               tConfig.accent === 'rose' ? '#fb7185' : '#94a3b8')
                            : (tConfig.accent === 'emerald' ? '#059669' :
                               tConfig.accent === 'amber' ? '#d97706' :
                               tConfig.accent === 'indigo' ? '#4f46e5' :
                               tConfig.accent === 'sky' ? '#0284c7' :
                               tConfig.accent === 'rose' ? '#e11d48' : '#64748b'),
                          opacity: isSelected ? 1 : 0.6,
                        }}
                      />

                      {/* Text content */}
                      <div className="min-w-0 flex-1">
                        <div 
                          className="truncate"
                          style={{
                            fontSize: 13,
                            fontWeight: isSelected ? 600 : 500,
                            lineHeight: '18px',
                            color: isSelected 
                              ? (isDark ? '#f1f5f9' : '#0f172a')
                              : (isDark ? '#cbd5e1' : '#334155'),
                          }}
                        >
                          {template.name}
                        </div>
                        <div 
                          className="truncate"
                          style={{
                            fontSize: 11,
                            lineHeight: '15px',
                            marginTop: 2,
                            color: isDark ? '#475569' : '#94a3b8',
                          }}
                        >
                          {template.data.subject} · {template.data.grade}
                        </div>
                      </div>

                      {/* Chevron */}
                      <ChevronRight 
                        size={14} 
                        className="flex-shrink-0 transition-colors"
                        style={{ 
                          color: isSelected 
                            ? (isDark ? '#94a3b8' : '#64748b') 
                            : (isDark ? '#334155' : '#cbd5e1'),
                        }} 
                      />
                    </button>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <AlertCircle size={24} style={{ color: isDark ? '#334155' : '#cbd5e1', marginBottom: 10 }} />
                  <p style={{ fontSize: 13, fontWeight: 600, color: isDark ? '#94a3b8' : '#475569' }}>
                    No templates found
                  </p>
                  <p style={{ fontSize: 12, color: isDark ? '#475569' : '#94a3b8', marginTop: 4, maxWidth: 200 }}>
                    No frameworks match "{search}"
                  </p>
                  <button
                    onClick={() => { setSearch(''); setFilter('All'); }}
                    className="transition-colors"
                    style={{
                      marginTop: 12,
                      padding: '6px 14px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 600,
                      color: isDark ? '#818cf8' : '#0d9488',
                      backgroundColor: isDark ? 'rgba(51,65,85,0.4)' : 'rgba(241,245,249,1)',
                      border: `1px solid ${isDark ? 'rgba(71,85,105,0.3)' : 'rgba(203,213,225,0.5)'}`,
                    }}
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Right: Detail Panel ── */}
          <div 
            className="tl-detail-panel flex flex-col min-h-0 overflow-hidden"
            style={{
              flex: '1 1 auto',
              display: viewMode === 'list' ? 'none' : 'flex',
              backgroundColor: isDark ? 'rgba(15,23,42,0.3)' : 'rgba(248,250,252,0.5)',
            }}
          >
            {activeTemplate ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                
                {/* Back button (mobile) + Template header */}
                <div 
                  className="flex-shrink-0 relative overflow-hidden"
                  style={{
                    padding: '16px 20px',
                    borderBottom: `1px solid ${isDark ? 'rgba(51,65,85,0.3)' : 'rgba(226,232,240,0.5)'}`,
                  }}
                >
                  {/* Ambient glow */}
                  <div 
                    style={{
                      position: 'absolute', top: -60, right: -60,
                      width: 160, height: 160, borderRadius: '50%',
                      filter: 'blur(60px)', opacity: isDark ? 0.15 : 0.1,
                      pointerEvents: 'none',
                      backgroundColor: config.accent === 'amber' ? '#f59e0b' :
                        config.accent === 'indigo' ? '#6366f1' :
                        config.accent === 'sky' ? '#0ea5e9' :
                        config.accent === 'rose' ? '#f43f5e' : '#10b981',
                    }}
                  />

                  {/* Back button */}
                  <button
                    onClick={() => setViewMode('list')}
                    className="tl-back-btn flex items-center gap-1 transition-colors"
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: isDark ? '#64748b' : '#94a3b8',
                      marginBottom: 12,
                      padding: 0,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = isDark ? '#cbd5e1' : '#475569'}
                    onMouseLeave={(e) => e.currentTarget.style.color = isDark ? '#64748b' : '#94a3b8'}
                  >
                    <ChevronLeft size={14} /> Back to list
                  </button>

                  {/* Title area */}
                  <div style={{ position: 'relative', zIndex: 1 }}>
                    {/* Category pill */}
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 10,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 6,
                        color: isDark 
                          ? (config.accent === 'amber' ? '#fbbf24' :
                             config.accent === 'indigo' ? '#a5b4fc' :
                             config.accent === 'sky' ? '#7dd3fc' :
                             config.accent === 'rose' ? '#fda4af' : '#6ee7b7')
                          : (config.accent === 'amber' ? '#92400e' :
                             config.accent === 'indigo' ? '#3730a3' :
                             config.accent === 'sky' ? '#075985' :
                             config.accent === 'rose' ? '#9f1239' : '#065f46'),
                        backgroundColor: isDark 
                          ? (config.accent === 'amber' ? 'rgba(251,191,36,0.1)' :
                             config.accent === 'indigo' ? 'rgba(99,102,241,0.1)' :
                             config.accent === 'sky' ? 'rgba(14,165,233,0.1)' :
                             config.accent === 'rose' ? 'rgba(244,63,94,0.1)' : 'rgba(16,185,129,0.1)')
                          : (config.accent === 'amber' ? 'rgba(251,191,36,0.1)' :
                             config.accent === 'indigo' ? 'rgba(99,102,241,0.08)' :
                             config.accent === 'sky' ? 'rgba(14,165,233,0.08)' :
                             config.accent === 'rose' ? 'rgba(244,63,94,0.08)' : 'rgba(16,185,129,0.08)'),
                      }}
                    >
                      {activeTemplate.category}
                    </span>

                    <h3 
                      style={{ 
                        fontSize: 18, fontWeight: 700, lineHeight: '24px', 
                        marginTop: 8,
                        color: isDark ? '#f1f5f9' : '#0f172a',
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {activeTemplate.name}
                    </h3>
                    <p style={{ 
                      fontSize: 12, lineHeight: '18px', marginTop: 6,
                      color: isDark ? '#64748b' : '#64748b',
                    }}>
                      {activeTemplate.description}
                    </p>
                  </div>
                </div>

                {/* Scrollable details */}
                <div 
                  className="flex-1 overflow-y-auto custom-scrollbar"
                  style={{ padding: '16px 20px' }}
                >
                  {/* Specs Row */}
                  <div 
                    className="flex items-stretch"
                    style={{
                      borderRadius: 12,
                      border: `1px solid ${isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.8)'}`,
                      backgroundColor: isDark ? 'rgba(30,41,59,0.4)' : '#fff',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Subject */}
                    <div className="flex-1 text-center" style={{ padding: '12px 8px' }}>
                      <div className="flex items-center justify-center gap-1" style={{ marginBottom: 4 }}>
                        <Target size={11} className="text-emerald-500" />
                        <span style={{ fontSize: 9, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Subject
                        </span>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: isDark ? '#cbd5e1' : '#334155' }}>
                        {activeTemplate.data.subject}
                      </span>
                    </div>

                    <div style={{ width: 1, backgroundColor: isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.8)' }} />

                    {/* Grade */}
                    <div className="flex-1 text-center" style={{ padding: '12px 8px' }}>
                      <div className="flex items-center justify-center gap-1" style={{ marginBottom: 4 }}>
                        <GraduationCap size={11} className="text-blue-500" />
                        <span style={{ fontSize: 9, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Grade
                        </span>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: isDark ? '#cbd5e1' : '#334155' }}>
                        {activeTemplate.data.grade}
                      </span>
                    </div>

                    <div style={{ width: 1, backgroundColor: isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.8)' }} />

                    {/* Duration */}
                    <div className="flex-1 text-center" style={{ padding: '12px 8px' }}>
                      <div className="flex items-center justify-center gap-1" style={{ marginBottom: 4 }}>
                        <Clock size={11} className="text-amber-500" />
                        <span style={{ fontSize: 9, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Duration
                        </span>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: isDark ? '#cbd5e1' : '#334155' }}>
                        {activeTemplate.data.duration}
                      </span>
                    </div>
                  </div>

                  {/* Detail sections */}
                  <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* Curriculum Standard */}
                    <div 
                      style={{
                        paddingLeft: 14,
                        borderLeft: `2px solid ${
                          config.accent === 'amber' ? (isDark ? 'rgba(251,191,36,0.4)' : 'rgba(217,119,6,0.5)') :
                          config.accent === 'indigo' ? (isDark ? 'rgba(99,102,241,0.4)' : 'rgba(79,70,229,0.5)') :
                          config.accent === 'sky' ? (isDark ? 'rgba(14,165,233,0.4)' : 'rgba(2,132,199,0.5)') :
                          config.accent === 'rose' ? (isDark ? 'rgba(244,63,94,0.4)' : 'rgba(225,29,72,0.5)') :
                          (isDark ? 'rgba(16,185,129,0.4)' : 'rgba(5,150,105,0.5)')
                        }`,
                      }}
                    >
                      <h4 style={{ 
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase', 
                        letterSpacing: '0.05em', color: isDark ? '#64748b' : '#94a3b8',
                        marginBottom: 6,
                      }}>
                        Curriculum Standard
                      </h4>
                      <p style={{ fontSize: 12, lineHeight: '18px', color: isDark ? '#94a3b8' : '#475569', fontWeight: 500 }}>
                        {activeTemplate.data.standard}
                      </p>
                    </div>

                    {/* Inclusion & Class Needs */}
                    <div 
                      style={{
                        paddingLeft: 14,
                        borderLeft: `2px solid ${
                          config.accent === 'amber' ? (isDark ? 'rgba(251,191,36,0.4)' : 'rgba(217,119,6,0.5)') :
                          config.accent === 'indigo' ? (isDark ? 'rgba(99,102,241,0.4)' : 'rgba(79,70,229,0.5)') :
                          config.accent === 'sky' ? (isDark ? 'rgba(14,165,233,0.4)' : 'rgba(2,132,199,0.5)') :
                          config.accent === 'rose' ? (isDark ? 'rgba(244,63,94,0.4)' : 'rgba(225,29,72,0.5)') :
                          (isDark ? 'rgba(16,185,129,0.4)' : 'rgba(5,150,105,0.5)')
                        }`,
                      }}
                    >
                      <h4 style={{ 
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase', 
                        letterSpacing: '0.05em', color: isDark ? '#64748b' : '#94a3b8',
                        marginBottom: 6,
                      }}>
                        Inclusion & Class Needs
                      </h4>
                      <p style={{ fontSize: 12, lineHeight: '18px', color: isDark ? '#94a3b8' : '#475569', fontWeight: 500 }}>
                        {activeTemplate.data.diffProfile}
                      </p>
                    </div>

                    {/* Assessment Focus */}
                    <div 
                      style={{
                        paddingLeft: 14,
                        borderLeft: `2px solid ${
                          config.accent === 'amber' ? (isDark ? 'rgba(251,191,36,0.4)' : 'rgba(217,119,6,0.5)') :
                          config.accent === 'indigo' ? (isDark ? 'rgba(99,102,241,0.4)' : 'rgba(79,70,229,0.5)') :
                          config.accent === 'sky' ? (isDark ? 'rgba(14,165,233,0.4)' : 'rgba(2,132,199,0.5)') :
                          config.accent === 'rose' ? (isDark ? 'rgba(244,63,94,0.4)' : 'rgba(225,29,72,0.5)') :
                          (isDark ? 'rgba(16,185,129,0.4)' : 'rgba(5,150,105,0.5)')
                        }`,
                      }}
                    >
                      <h4 style={{ 
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase', 
                        letterSpacing: '0.05em', color: isDark ? '#64748b' : '#94a3b8',
                        marginBottom: 6,
                      }}>
                        Assessment Focus
                      </h4>
                      <p style={{ fontSize: 12, lineHeight: '18px', color: isDark ? '#94a3b8' : '#475569', fontWeight: 500 }}>
                        {activeTemplate.data.assessmentFocus}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Apply Button */}
                <div 
                  className="flex-shrink-0"
                  style={{
                    padding: '14px 20px',
                    borderTop: `1px solid ${isDark ? 'rgba(51,65,85,0.3)' : 'rgba(226,232,240,0.5)'}`,
                  }}
                >
                  <button
                    onClick={() => onSelect(activeTemplate)}
                    className="transition-all"
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: 12,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#fff',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      backgroundColor: config.accent === 'amber' ? '#d97706' :
                        config.accent === 'indigo' ? '#4f46e5' :
                        config.accent === 'sky' ? '#0284c7' :
                        config.accent === 'rose' ? '#e11d48' : '#059669',
                      boxShadow: `0 4px 12px ${
                        config.accent === 'amber' ? 'rgba(217,119,6,0.25)' :
                        config.accent === 'indigo' ? 'rgba(79,70,229,0.25)' :
                        config.accent === 'sky' ? 'rgba(2,132,199,0.25)' :
                        config.accent === 'rose' ? 'rgba(225,29,72,0.25)' : 'rgba(5,150,105,0.25)'
                      }`,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-1px)';
                      e.currentTarget.style.filter = 'brightness(1.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.filter = 'brightness(1)';
                    }}
                    onMouseDown={(e) => e.currentTarget.style.transform = 'translateY(0) scale(0.99)'}
                    onMouseUp={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                  >
                    Apply Framework <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <AlertCircle size={22} style={{ color: isDark ? '#334155' : '#cbd5e1', marginBottom: 8 }} />
                <p style={{ fontSize: 12, color: isDark ? '#475569' : '#94a3b8' }}>
                  Select a template to view details
                </p>
              </div>
            )}
          </div>

          {/* ── Desktop: Show both panels side by side ── */}
          {/* This CSS-only layer re-shows the list on large screens when in preview mode */}
          <style>{`
            @media (min-width: 768px) {
              .tl-modal-body { display: flex !important; }
              .tl-list-panel { 
                display: flex !important; 
                width: 320px !important; 
                min-width: 320px !important;
                max-width: 320px !important;
                flex: 0 0 320px !important; 
              }
              .tl-detail-panel { 
                display: flex !important; 
                flex: 1 1 auto !important; 
              }
              .tl-back-btn { display: none !important; }
            }
          `}</style>
        </div>
      </div>
    </div>
  );
};