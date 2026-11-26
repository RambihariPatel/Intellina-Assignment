import { useState, useEffect } from 'react';
import { Calendar, Clock, Sparkles, RefreshCw, AlertCircle, ArrowRight, ShieldCheck, CheckSquare } from 'lucide-react';
import { apiRequest } from '../api';

export default function RevisionPlan({ onNavigateToQuiz, onOpenChatWithTopic }) {
  const [daysAvailable, setDaysAvailable] = useState(5);
  const [hoursPerDay, setHoursPerDay] = useState(2.0);
  const [planData, setPlanData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadLatestPlan = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/revision-plan/latest');
      setPlanData(data);
      if (data.days_available) setDaysAvailable(data.days_available);
      if (data.hours_per_day) setHoursPerDay(data.hours_per_day);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLatestPlan();
  }, []);

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      const data = await apiRequest('/api/revision-plan/generate', {
        method: 'POST',
        body: JSON.stringify({
          days_available: parseInt(daysAvailable),
          hours_per_day: parseFloat(hoursPerDay),
        }),
      });
      setPlanData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
        <span className="text-sm">Calculating adaptive revision schedule...</span>
      </div>
    );
  }

  const { schedule = [], priority_list = [] } = planData || {};

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          Adaptive Study Doctor Treatment Plan
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Personalized Revision Plan</h1>
        <p className="text-slate-400 text-sm mt-1">
          Prioritizes your weakest, highest-weightage topics. Adapts automatically as your quiz scores improve.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Constraints Config Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <form onSubmit={handleGeneratePlan} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                Days Left Until Exam
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={daysAvailable}
                onChange={(e) => setDaysAvailable(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-400" />
                Daily Study Hours Available
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="16"
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={generating}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Recalculating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Update Schedule
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-2 pt-1 border-t border-slate-800">
            <span className="font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
              Formula: Priority = (1 - Accuracy) × Exam_Weightage
            </span>
            <span>Total Study Budget: {daysAvailable * hoursPerDay} Hours</span>
          </div>
        </form>
      </div>

      {/* Two Column Layout: Daily Schedule & Priority Ranking */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Daily Schedule (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" />
            Day-by-Day Revision Timetable
          </h2>

          {schedule.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
              No schedule available. Generate one above.
            </div>
          ) : (
            <div className="space-y-3">
              {schedule.map((item) => (
                <div
                  key={item.day}
                  className="p-5 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-slate-700 transition"
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] uppercase font-bold tracking-wider">Day</span>
                      <span className="text-lg font-extrabold leading-none">{item.day}</span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-bold text-white text-base">{item.focus_topic}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.status === 'Weak'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : item.status === 'Medium'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.action_plan}</p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto shrink-0 gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300">
                      {item.hours} hrs focus
                    </span>
                    <button
                      onClick={() => onOpenChatWithTopic(item.focus_topic)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-medium underline cursor-pointer"
                    >
                      Explain in Chat
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Priority Matrix List (1 col) */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-emerald-400" />
            Topic Priority Ranking
          </h2>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
            <div className="text-xs text-slate-400">
              Ranked dynamically by knowledge deficit and past exam frequency:
            </div>

            {priority_list.map((p, idx) => (
              <div
                key={p.topic_id}
                className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white truncate max-w-[170px]">
                    #{idx + 1} {p.topic_name}
                  </span>
                  <span className="text-xs font-mono font-bold text-indigo-300">
                    P = {p.priority_score}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Accuracy: {Math.round(p.accuracy * 100)}%</span>
                  <span>Weight: {p.exam_weightage}x</span>
                </div>

                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full ${
                      p.status === 'Weak'
                        ? 'bg-rose-500'
                        : p.status === 'Medium'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(p.priority_score * 50, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
