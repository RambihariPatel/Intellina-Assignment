import { useState, useEffect } from 'react';
import { HelpCircle, CheckCircle, XCircle, BookOpen, AlertCircle, RefreshCw, ArrowRight, ShieldCheck, Award } from 'lucide-react';
import { apiRequest } from '../api';

export default function Quiz({ onNavigateToGapReport }) {
  const [topics, setTopics] = useState([]);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [numQuestions, setNumQuestions] = useState(3);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [quizData, setQuizData] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submissionResult, setSubmissionResult] = useState(null);

  const loadTopics = async () => {
    try {
      const data = await apiRequest('/api/topics');
      setTopics(data);
      if (data.length > 0 && !selectedTopicId) {
        setSelectedTopicId(data[0].id.toString());
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadTopics();
  }, []);

  const handleGenerateQuiz = async () => {
    if (!selectedTopicId) return;
    setLoading(true);
    setError('');
    setQuizData(null);
    setSubmissionResult(null);
    setSelectedAnswers({});

    try {
      const res = await apiRequest('/api/quiz/generate', {
        method: 'POST',
        body: JSON.stringify({
          topic_id: parseInt(selectedTopicId),
          num_questions: parseInt(numQuestions),
        }),
      });

      if (res.error) {
        setError(res.error);
      } else {
        setQuizData(res);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOptionSelect = (qIdx, opt) => {
    if (submissionResult) return; // locked after submission
    setSelectedAnswers((prev) => ({
      ...prev,
      [qIdx]: opt,
    }));
  };

  const handleSubmitQuiz = async () => {
    if (!quizData || !quizData.questions) return;

    // Check if all answered
    const unanswered = quizData.questions.some((_, idx) => !selectedAnswers[idx]);
    if (unanswered && !window.confirm('You have unanswered questions. Submit anyway?')) {
      return;
    }

    setSubmitting(true);
    setError('');

    const answersPayload = quizData.questions.map((_, idx) => ({
      question_index: idx,
      selected_answer: selectedAnswers[idx] || '',
    }));

    try {
      const res = await apiRequest('/api/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({
          topic_id: quizData.topic_id,
          questions: quizData.questions,
          answers: answersPayload,
        }),
      });
      setSubmissionResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedTopic = topics.find((t) => t.id.toString() === selectedTopicId);

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Diagnostic Quiz & Answer Evaluator</h1>
        <p className="text-slate-400 text-sm mt-1">
          Every question is strictly derived from your uploaded notes and cites the exact source file and page.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Quiz Config Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Topic to Test</label>
            <select
              value={selectedTopicId}
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setQuizData(null);
                setSubmissionResult(null);
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (Status: {t.status} • Weight: {t.exam_weightage}x)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Questions Count</label>
            <select
              value={numQuestions}
              onChange={(e) => setNumQuestions(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="2">2 Questions</option>
              <option value="3">3 Questions</option>
              <option value="4">4 Questions</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Stage A deterministic search filters notes chunks before Stage B synthesis
          </span>

          <button
            onClick={handleGenerateQuiz}
            disabled={loading || !selectedTopicId}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm rounded-xl flex items-center gap-2 transition cursor-pointer"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Generating Grounded Quiz...
              </>
            ) : (
              <>
                <HelpCircle className="w-4 h-4" /> Start Diagnostic Quiz
              </>
            )}
          </button>
        </div>
      </div>

      {/* Submission Result Diagnostic Card */}
      {submissionResult && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg border border-indigo-500/30">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-slate-400 uppercase font-semibold">Diagnosis Result</div>
                <div className="text-xl font-bold text-white flex items-center gap-2">
                  <span>
                    Score: {submissionResult.score} / {submissionResult.total_questions} ({Math.round(submissionResult.accuracy * 100)}%)
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      submissionResult.status === 'Strong'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : submissionResult.status === 'Medium'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {submissionResult.status}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={onNavigateToGapReport}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              View Updated Gap Report <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
            <div className="text-xs uppercase font-semibold text-slate-400 mb-1">Study Doctor Diagnosis</div>
            <p className="text-sm text-slate-200 leading-relaxed">{submissionResult.diagnostic_reason}</p>
          </div>
        </div>
      )}

      {/* Quiz Questions List */}
      {quizData && quizData.questions && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              Questions on <span className="text-indigo-400">{quizData.topic_name}</span>
            </h2>
            <span className="text-xs text-slate-400">{quizData.questions.length} Questions</span>
          </div>

          {quizData.questions.map((q, idx) => {
            const graded = submissionResult?.graded_questions?.[idx];
            const isAnswered = !!selectedAnswers[idx];

            return (
              <div
                key={idx}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <h3 className="font-medium text-white text-base leading-snug">{q.question}</h3>
                  </div>

                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs shrink-0 font-mono">
                    <BookOpen className="w-3.5 h-3.5" />
                    {q.citation}
                  </span>
                </div>

                {/* Options List */}
                <div className="space-y-2 pt-2">
                  {q.options.map((opt, oidx) => {
                    const isSelected = selectedAnswers[idx] === opt;
                    let optionStyle = 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700';

                    if (submissionResult) {
                      const isCorrectOpt = opt === q.correct_answer;
                      if (isCorrectOpt) {
                        optionStyle = 'bg-emerald-950/40 border-emerald-500 text-emerald-200 font-medium';
                      } else if (isSelected && !graded?.is_correct) {
                        optionStyle = 'bg-rose-950/40 border-rose-500 text-rose-200';
                      } else {
                        optionStyle = 'bg-slate-950/40 border-slate-900 text-slate-500';
                      }
                    } else if (isSelected) {
                      optionStyle = 'bg-indigo-950/60 border-indigo-500 text-indigo-100 ring-1 ring-indigo-500';
                    }

                    return (
                      <button
                        key={oidx}
                        type="button"
                        onClick={() => handleOptionSelect(idx, opt)}
                        disabled={!!submissionResult}
                        className={`w-full text-left p-3.5 rounded-xl border text-sm transition flex items-center justify-between cursor-pointer ${optionStyle}`}
                      >
                        <span>{opt}</span>
                        {submissionResult && opt === q.correct_answer && (
                          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        {submissionResult && isSelected && !graded?.is_correct && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation after submission */}
                {submissionResult && graded && (
                  <div
                    className={`mt-4 p-3.5 rounded-xl text-xs space-y-1 ${
                      graded.is_correct
                        ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/10 border border-rose-500/20 text-rose-300'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      {graded.is_correct ? 'Correct!' : 'Incorrect.'}
                      <span className="text-slate-400 font-normal">Source Explanation:</span>
                    </div>
                    <p className="text-slate-300">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}

          {!submissionResult && (
            <div className="flex justify-end pt-2">
              <button
                onClick={handleSubmitQuiz}
                disabled={submitting}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium text-sm rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Evaluating Answers...
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" /> Submit Quiz & Diagnose
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
