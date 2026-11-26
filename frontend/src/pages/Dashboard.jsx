import { useState, useEffect } from 'react';
import { TrendingUp, FileText, Layers, Award, Calendar, ArrowRight, RefreshCw, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api';

export default function Dashboard({ onNavigateToQuiz, onNavigateToGapReport }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/dashboard');
      setDashboardData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
        <span className="text-sm">Loading diagnostic progress records...</span>
      </div>
    );
  }

  const { total_documents = 0, total_topics = 0, total_attempts = 0, history = [] } = dashboardData || {};

  // Group attempts by topic to show attempt-over-attempt growth
  const topicProgress = {};
  history.forEach((h) => {
    if (!topicProgress[h.topic_name]) {
      topicProgress[h.topic_name] = [];
    }
    topicProgress[h.topic_name].push(h);
  });

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Student Progress & Attempt Tracking</h1>
        <p className="text-slate-400 text-sm mt-1">
          Monitor your score improvements across diagnostic quiz attempts.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs uppercase font-semibold text-slate-400">Ingested Docs</div>
            <div className="text-2xl font-bold text-white">{total_documents}</div>
          </div>
        </div>

        <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs uppercase font-semibold text-slate-400">Mapped Topics</div>
            <div className="text-2xl font-bold text-white">{total_topics}</div>
          </div>
        </div>

        <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs uppercase font-semibold text-slate-400">Quizzes Taken</div>
            <div className="text-2xl font-bold text-white">{total_attempts}</div>
          </div>
        </div>
      </div>

      {/* Attempt-over-Attempt Topic Progression */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-400" />
          Topic-by-Topic Score Evolution
        </h2>

        {Object.keys(topicProgress).length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
            No quiz attempts recorded yet. Take your first diagnostic quiz to begin tracking.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {Object.entries(topicProgress).map(([tName, attempts]) => {
              const first = attempts[0];
              const latest = attempts[attempts.length - 1];
              const diff = latest.accuracy_pct - first.accuracy_pct;

              return (
                <div
                  key={tName}
                  className="p-5 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-white text-base">{tName}</h3>
                    {attempts.length > 1 && (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          diff >= 0
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {diff >= 0 ? `+${diff}%` : `${diff}%`} growth
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-400">
                    Latest score:{' '}
                    <strong className="text-white text-sm">
                      {latest.score}/{latest.total_questions} ({latest.accuracy_pct}%)
                    </strong>
                    {attempts.length > 1 && ` • First attempt was ${first.accuracy_pct}%`}
                  </div>

                  {/* Visual Progression Pills */}
                  <div className="flex items-center gap-2 pt-1">
                    {attempts.map((att, aIdx) => (
                      <div
                        key={att.attempt_id}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-medium flex items-center gap-1.5 ${
                          att.accuracy_pct >= 80
                            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                            : att.accuracy_pct >= 50
                            ? 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                            : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        <span>Att #{aIdx + 1}:</span>
                        <span>{att.accuracy_pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Attempt History Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-semibold text-white">Full Attempt Log</h2>

        {history.length === 0 ? (
          <div className="text-sm text-slate-400 py-4 text-center">No quiz history available yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/60 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Attempt #</th>
                  <th className="py-3 px-4">Topic</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {history.map((h, idx) => (
                  <tr key={h.attempt_id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono">#{idx + 1}</td>
                    <td className="py-3 px-4 font-medium text-white">{h.topic_name}</td>
                    <td className="py-3 px-4 font-mono">
                      {h.score} / {h.total_questions}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-semibold ${
                          h.accuracy_pct >= 80
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : h.accuracy_pct >= 50
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {h.accuracy_pct}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {h.created_at ? new Date(h.created_at).toLocaleString() : 'Just now'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
