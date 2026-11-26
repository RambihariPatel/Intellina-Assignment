import { useState } from 'react';
import { X, Search, ShieldCheck, Database, Cpu, BookOpen, Layers } from 'lucide-react';
import { apiRequest } from '../api';

export default function RAGInspectorModal({ isOpen, onClose }) {
  const [query, setQuery] = useState('First Law of Thermodynamics');
  const [docType, setDocType] = useState('notes');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleInspect = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/rag-inspector?query=${encodeURIComponent(query)}&doc_type=${encodeURIComponent(docType)}`);
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-400" />
              <h2 className="text-base font-bold text-white">RAG Architecture Inspector (Stage A vs Stage B)</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live proof of strict separation between deterministic vector search and constrained synthesis
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pipeline Diagram */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-start gap-2.5">
            <Database className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-indigo-300 uppercase tracking-wide">Stage A — Retrieval (No LLM)</div>
              <div className="text-slate-300 mt-0.5">
                ChromaDB semantic search with strict filters (`user_id`, `doc_type="notes"`).
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-300 uppercase tracking-wide">Stage B — Generation (Strict Context)</div>
              <div className="text-slate-300 mt-0.5">
                Prompt receives ONLY retrieved excerpts with citations. Internet lookups blocked.
              </div>
            </div>
          </div>
        </div>

        {/* Query Input */}
        <form onSubmit={handleInspect} className="p-4 border-b border-slate-800 flex gap-3 bg-slate-900">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a concept or past question to inspect vector retrieval..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
          />

          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
          >
            <option value="notes">Notes/Textbook</option>
            <option value="syllabus">Syllabus</option>
            <option value="past_paper">Past Paper</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" /> {loading ? 'Searching...' : 'Retrieve'}
          </button>
        </form>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {!results && !loading && (
            <div className="text-center py-10 text-slate-400 text-sm">
              Click "Retrieve" to inspect the top text chunks retrieved from ChromaDB for your query.
            </div>
          )}

          {results && results.chunks && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Retrieved Chunks ({results.chunks.length})</span>
                <span className="text-emerald-400 font-mono">Filter: doc_type = "{results.doc_type}"</span>
              </div>

              {results.chunks.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 text-slate-400 text-xs text-center">
                  No matching chunks found in ChromaDB for this document type.
                </div>
              ) : (
                results.chunks.map((ch, idx) => (
                  <div key={idx} className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-medium">
                        <BookOpen className="w-3 h-3" />
                        {ch.citation}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Section: <strong className="text-slate-300">{ch.section_heading}</strong>
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed font-sans">{ch.content}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
