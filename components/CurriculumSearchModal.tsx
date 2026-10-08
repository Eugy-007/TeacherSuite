import React, { useState } from 'react';
import { X, Search, Loader2, FileText, ExternalLink } from 'lucide-react';
import { searchCurriculumDocs, generateGeminiResponse } from '../services/geminiService';
import { themes } from '../themes';

interface CurriculumSearchModalProps {
  onClose: () => void;
  isDark: boolean;
  themeId: string;
}

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
}

export const CurriculumSearchModal: React.FC<CurriculumSearchModalProps> = ({ onClose, isDark, themeId }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const theme = themes[themeId] || themes.dark;

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError('');
    setHasSearched(true);
    setResults([]);

    try {
      const response = await searchCurriculumDocs({ query });
      const data = response.data as any;
      if (data && data.results && Array.isArray(data.results) && data.results.length > 0) {
        setResults(data.results);
      } else {
        throw new Error('No datastore search results found. Switching to AI Curriculum Search.');
      }
    } catch (err: any) {
      console.warn('Primary Vertex search unconfigured or returned error. Falling back to Gemini AI Curriculum Search:', err);
      try {
        const aiAnswer = await generateGeminiResponse(
          `You are an expert Ghanaian NaCCA Curriculum Specialist. 
The user is searching the NaCCA curriculum database for: "${query}". 
Provide a comprehensive, accurate guide matching the relevant NaCCA curriculum standards, strands, sub-strands, learning indicators, key concepts, and practical teaching guidance.

Format your response in clean HTML tags (using <h3>, <p>, <ul>, <li>, <b>, <i> without markdown codeblock backticks).`
        );

        setResults([{
          title: `NaCCA Curriculum AI Search Result: "${query}"`,
          snippet: aiAnswer,
          link: ''
        }]);
      } catch (fallbackErr: any) {
        console.error('Curriculum AI fallback error:', fallbackErr);
        setError(fallbackErr.message || err.message || 'An error occurred while searching. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div 
        className={`${theme.cardBg} ${theme.cardBorder} border w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col`}
        style={{ maxHeight: '85vh' }}
      >
        {/* Header */}
        <div className={`p-6 flex items-center justify-between border-b ${theme.cardBorder}`}>
          <div>
            <h2 className={`text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r ${theme.gradient} flex items-center gap-2`}>
              <Search className={theme.textMuted} size={24} />
              Curriculum Search
            </h2>
            <p className={`text-sm mt-1 ${theme.textMuted}`}>
              Search the NaCCA Curriculum Database using Vertex AI
            </p>
          </div>
          <button 
            onClick={onClose}
            className={`p-2 rounded-full transition-colors ${theme.inputBg} ${theme.textMuted} hover:${theme.textBody}`}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col p-6">
          <form onSubmit={handleSearch} className="mb-6">
            <div className="relative flex items-center">
              <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`} size={20} />
              <input
                type="text"
                placeholder="E.g., What are the key objectives for JHS 2 Science?"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`w-full pl-12 pr-32 py-4 rounded-xl outline-none transition-all duration-200 font-medium ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} placeholder:${theme.textMuted} border focus:ring-2 ring-opacity-20 ${query.trim() ? theme.accentBorder : ''}`}
                autoFocus
              />
              <button 
                type="submit"
                disabled={loading || !query.trim()}
                className={`absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 rounded-lg text-white font-bold transition-all ${theme.primaryBg} ${
                  loading || !query.trim() ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'
                }`}
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : 'Search'}
              </button>
            </div>
          </form>

          {/* Results Area */}
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center text-[#64748b]">
                <Loader2 className={`animate-spin mb-4 ${theme.primaryText}`} size={32} />
                <p>Searching curriculum documents...</p>
              </div>
            ) : error ? (
              <div className="h-full flex flex-col items-center justify-center">
                <div className="bg-red-500/10 text-red-500 px-6 py-4 rounded-xl text-center max-w-lg border border-red-500/20">
                  <p className="font-bold mb-1">Search Error</p>
                  <p className="text-sm">{error}</p>
                </div>
              </div>
            ) : !hasSearched ? (
              <div className="h-full flex flex-col items-center justify-center opacity-50">
                <FileText size={48} className={`mb-4 ${isDark ? 'text-[#0f172a]' : 'text-[#cbd5e1]'}`} />
                <p className={`text-lg font-medium ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`}>Enter a topic to search the curriculum</p>
              </div>
            ) : results.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center">
                <div className={`p-6 rounded-2xl text-center border ${isDark ? 'border-[#1e243d] bg-[#111422]/30' : 'border-[#e1e7f0] bg-[#f6f8fc]'}`}>
                   <p className={`text-lg font-bold mb-2 ${isDark ? 'text-[#cbd5e1]' : 'text-[#0f172a]'}`}>No Results Found</p>
                   <p className={`text-sm ${isDark ? 'text-[#64748b]' : 'text-[#64748b]'} max-w-md`}>
                     We couldn't find any documents matching your query. 
                     <br/><br/>
                     <span className="opacity-80">Note: The Datastore primarily indexes text and PDF documents. If you recently uploaded a JPG, it may not be fully indexed for search.</span>
                   </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {results.map((res, index) => (
                  <div 
                    key={index} 
                    className={`p-5 rounded-2xl border transition-all ${theme.inputBg} ${theme.cardBorder} ${theme.textBody} shadow-sm`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <h3 className={`font-bold text-lg ${theme.textBody}`}>
                        {res.title || 'Untitled Document'}
                      </h3>
                      {res.link && (
                        <a 
                          href={res.link} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs font-medium text-blue-500 hover:text-blue-600 bg-blue-500/10 px-3 py-1.5 rounded-full"
                        >
                          View Original <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                    <div 
                      className={`text-sm leading-relaxed ${isDark ? 'text-[#94a3b8]' : 'text-[#334155]'} snippet-container`}
                      dangerouslySetInnerHTML={{ __html: res.snippet || 'No snippet available.' }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <style>{`
        .snippet-container b, .snippet-container strong {
          background-color: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'};
          padding: 0 2px;
          border-radius: 2px;
        }
      `}</style>
    </div>
  );
};
