import { useState, useEffect } from 'react';
import { UploadCloud, FileText, CheckCircle2, RefreshCw, AlertCircle, Layers, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api';

export default function Upload({ onNavigateToQuiz }) {
  const [documents, setDocuments] = useState([]);
  const [topics, setTopics] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [docType, setDocType] = useState('notes');
  const [uploading, setUploading] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  const loadData = async () => {
    try {
      const [docs, tops] = await Promise.all([
        apiRequest('/api/documents'),
        apiRequest('/api/topics'),
      ]);
      setDocuments(docs);
      setTopics(tops);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setMessage({ text: '', type: '' });

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('doc_type', docType);

    try {
      const res = await apiRequest('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      setMessage({
        text: `Uploaded "${res.filename}" (${res.chunk_count} chunked sections indexed into ChromaDB).`,
        type: 'success',
      });
      setSelectedFile(null);
      e.target.reset();
      await loadData();
    } catch (err) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleRebuildTopics = async () => {
    setRebuilding(true);
    setMessage({ text: '', type: '' });
    try {
      const res = await apiRequest('/api/topics/rebuild', { method: 'POST' });
      setMessage({
        text: `Syllabus topic tree and exam weightages recalculated (${res.count} topics).`,
        type: 'success',
      });
      await loadData();
    } catch (err) {
      setMessage({ text: err.message, type: 'error' });
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Document Ingestion & Topic Mapping</h1>
        <p className="text-slate-400 text-sm mt-1">
          Upload your Syllabus, Study Notes, and Past Exam Papers. Text is chunked with page metadata and mapped into ChromaDB.
        </p>
      </div>

      {message.text && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-sm ${
            message.type === 'success'
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Upload Form Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <UploadCloud className="w-5 h-5 text-indigo-400" />
          Ingest Course Material (.pdf or .txt)
        </h2>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Material Category</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="syllabus">Syllabus (Topics & Subtopics tree)</option>
                <option value="notes">Study Material / Textbook (Grounded context for quizzes & tutor)</option>
                <option value="past_paper">Past Exam Papers (Calculates topic exam weightage)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Select File (.pdf, .txt)</label>
              <input
                type="file"
                accept=".pdf,.txt"
                required
                onChange={(e) => setSelectedFile(e.target.files[0])}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-300 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-400">
              * Overlapping 600-character chunks with page & heading metadata will be embedded into ChromaDB.
            </span>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm rounded-xl flex items-center gap-2 transition cursor-pointer"
            >
              {uploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Ingesting & Chunking...
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" /> Ingest Document
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Grid: Uploaded Documents & Topic Map */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Document Ingestion Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white flex items-center gap-2 text-sm">
                <FileText className="w-4 h-4 text-emerald-400" />
                Ingested Documents ({documents.length})
              </h3>
            </div>

            {documents.length === 0 ? (
              <div className="text-sm text-slate-400 py-6 text-center">
                No documents uploaded yet. Upload a syllabus and notes to get started.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-medium text-white truncate max-w-[200px]">{doc.filename}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        <span className="capitalize text-indigo-300 font-mono">{doc.doc_type.replace('_', ' ')}</span> • {doc.chunk_count} chunks indexed
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Grounded
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Syllabus Topic Map & Weightage */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-white flex items-center gap-2 text-sm">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  Syllabus Topic Map & Exam Weightage ({topics.length})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Calculated by cross-referencing past exam questions</p>
              </div>
              <button
                onClick={handleRebuildTopics}
                disabled={rebuilding}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                title="Re-extract syllabus hierarchy & recount past paper frequencies"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rebuilding ? 'animate-spin' : ''}`} />
                Recalculate
              </button>
            </div>

            {topics.length === 0 ? (
              <div className="text-sm text-slate-400 py-6 text-center">
                No syllabus topics detected yet. Upload a Syllabus file (.pdf or .txt) above.
              </div>
            ) : (
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {topics.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-white">{t.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {t.exam_weightage}x Weight ({t.past_paper_frequency} Past Qs)
                      </span>
                    </div>

                    {t.subtopics && t.subtopics.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {t.subtopics.map((sub, sidx) => (
                          <span
                            key={sidx}
                            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {topics.length > 0 && (
            <div className="pt-4 mt-4 border-t border-slate-800/80 flex justify-end">
              <button
                onClick={onNavigateToQuiz}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
              >
                Ready for Diagnosis: Take Quiz <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
