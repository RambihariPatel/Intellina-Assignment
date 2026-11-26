import { useState } from 'react';
import { X, Send, BookOpen, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { apiRequest } from '../api';

export default function TopicChat({ isOpen, onClose, topics }) {
  const [selectedTopic, setSelectedTopic] = useState(topics?.[0]?.name || 'Thermodynamics');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Ask me to explain any concept from your uploaded Study Material. I am strictly constrained to your files and will cite every page.',
      citations: [],
      chunks: [],
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [expandedChunksIdx, setExpandedChunksIdx] = useState(null);

  if (!isOpen) return null;

  const activeTopic = selectedTopic || topics?.[0]?.name || 'General';

  const handleSend = async (e) => {
    e.preventDefault();
    if (!question.trim() || loading) return;

    const userMsg = question.trim();
    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const res = await apiRequest('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ topic_name: activeTopic, question: userMsg }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          citations: res.citations || [],
          chunks: res.retrieved_chunks || [],
          mode: res.mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message}`, citations: [], chunks: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[440px] bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="font-semibold text-white text-sm">Explain This Topic (Grounded RAG)</h3>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Answers strictly from your uploaded notes</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-slate-950/60 border-b border-slate-800">
        <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">Target Syllabus Topic</label>
        <select
          value={activeTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
        >
          {(topics || []).map((t) => (
            <option key={t.id} value={t.name}>
              {t.name} ({t.status})
            </option>
          ))}
          {(!topics || topics.length === 0) && <option value="General">General Study Material</option>}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 border border-slate-700 text-slate-200'
              }`}
            >
              {m.text}
            </div>

            {m.citations && m.citations.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[90%]">
                {m.citations.map((c, ci) => (
                  <span
                    key={ci}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px]"
                  >
                    <BookOpen className="w-3 h-3" />
                    {c}
                  </span>
                ))}
                {m.chunks && m.chunks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExpandedChunksIdx(expandedChunksIdx === idx ? null : idx)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[11px] hover:bg-slate-700 cursor-pointer"
                  >
                    Stage A Context ({m.chunks.length})
                    {expandedChunksIdx === idx ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
              </div>
            )}

            {expandedChunksIdx === idx && m.chunks && (
              <div className="mt-2 w-full space-y-2 bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[11px] font-semibold text-indigo-300 uppercase">Retrieved Source Chunks (Stage A)</div>
                {m.chunks.map((ch, ci) => (
                  <div key={ci} className="text-xs text-slate-300 border-t border-slate-800 pt-1.5">
                    <span className="text-emerald-400 font-medium">[{ch.citation}]</span> {ch.content}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 animate-pulse">
            Running Stage A retrieval & Stage B grounded synthesis...
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-slate-800 bg-slate-900 flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ask about ${activeTopic}...`}
          className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg flex items-center justify-center cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
