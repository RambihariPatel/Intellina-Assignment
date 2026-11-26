import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, HelpCircle, Flame, ArrowRight, RefreshCw, MessageSquare, BookOpen } from 'lucide-react';
import { apiRequest } from '../api';

export default function GapReport({ onNavigateToQuiz, onNavigateToPlan, onOpenChatWithTopic }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadGapReport = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/gap-report');
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGapReport();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
        <span className="text-sm">Synthesizing topic diagnostic reports...</span>
      </div>
    );
  }

  const { summary = {}, topics = [] } = report || {};

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-medium mb-2">
            <Flame className="w-3.5 h-3.5 text-rose-400" />
            Core Diagnostic Output
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Student Knowledge Gap Report</h1>
          <p className="text-slate-400 text-sm mt-1">
            Find what you don't know before the exam does. Prioritized by error frequency and exam weightage.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadGapReport}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={onNavigateToPlan}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer"
          >
            Generate Adaptive Plan <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-900 border border-rose-500/30 rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full blur-xl" />
          <div className="text-xs uppercase font-semibold text-rose-400 mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            Weak Areas
          </div>
          <div className="text-3xl font-extrabold text-white">{summary.weak_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">Accuracy &lt; 50% (Urgent review)</div>
        </div>

        <div className="p-4 bg-slate-900 border border-amber-500/30 rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl" />
          <div className="text-xs uppercase font-semibold text-amber-400 mb-1">Medium Mastery</div>
          <div className="text-3xl font-extrabold text-white">{summary.medium_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">50% - 79% accuracy</div>
        </div>

        <div className="p-4 bg-slate-900 border border-emerald-500/30 rounded-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl" />
          <div className="text-xs uppercase font-semibold text-emerald-400 mb-1">Strong Topics</div>
          <div className="text-3xl font-extrabold text-white">{summary.strong_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">80%+ (Ready for exam)</div>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-700 rounded-2xl relative overflow-hidden">
          <div className="text-xs uppercase font-semibold text-slate-400 mb-1">Unattempted</div>
          <div className="text-3xl font-extrabold text-white">{summary.unattempted_count || 0}</div>
          <div className="text-[11px] text-slate-400 mt-1">Needs diagnostic quiz</div>
        </div>
      </div>

      {/* Topics Breakdown List */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Diagnostic Tier Breakdown</h2>

        {topics.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
            No topics diagnosed yet. Ingest your syllabus or take a diagnostic quiz.
          </div>
        ) : (
          topics.map((t) => {
            const isWeak = t.status === 'Weak';
            const isMedium = t.status === 'Medium';
            const isStrong = t.status === 'Strong';

            const cardBorder = isWeak
              ? 'border-rose-500/40 bg-gradient-to-r from-rose-950/20 via-slate-900 to-slate-900'
              : isMedium
              ? 'border-amber-500/40 bg-gradient-to-r from-amber-950/20 via-slate-900 to-slate-900'
              : isStrong
              ? 'border-emerald-500/40 bg-gradient-to-r from-emerald-950/20 via-slate-900 to-slate-900'
              : 'border-slate-800 bg-slate-900';

            const statusBadge = isWeak ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Weak Tier (&lt;50%)
              </span>
            ) : isMedium ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" /> Medium Tier (50-79%)
              </span>
            ) : isStrong ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Strong Tier (80%+)
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
                Unattempted
              </span>
            );

            return (
              <div
                key={t.id}
                className={`p-6 rounded-2xl border shadow-xl transition space-y-4 ${cardBorder}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-bold text-white">{t.name}</h3>
                      {statusBadge}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex items-center gap-3">
                      <span>Exam Weightage: <strong className="text-indigo-300">{t.exam_weightage}x</strong></span>
                      <span>•</span>
                      <span>Past Paper Matches: <strong className="text-slate-200">{t.past_paper_frequency}</strong></span>
                      {t.latest_accuracy !== null && (
                        <>
                          <span>•</span>
                          <span>
                            Current Accuracy: <strong className="text-white">{Math.round(t.latest_accuracy * 100)}%</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenChatWithTopic(t.name)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      title="Explain using grounded context"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                      Explain Topic
                    </button>
                    <button
                      onClick={() => onNavigateToQuiz(t.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/20"
                    >
                      Retest Topic <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Medical-style Diagnosis Reason */}
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Diagnostic Finding:
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{t.diagnostic_reason}</p>
                </div>

                {/* Subtopics */}
                {t.subtopics && t.subtopics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-slate-500 mr-1">Covered Subtopics:</span>
                    {t.subtopics.map((sub, sidx) => (
                      <span
                        key={sidx}
                        className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-300"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
