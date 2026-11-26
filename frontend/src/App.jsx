import { useState, useEffect } from 'react';
import {
  Stethoscope,
  UploadCloud,
  HelpCircle,
  Flame,
  Calendar,
  TrendingUp,
  MessageSquare,
  LogOut,
  Sparkles,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { getToken, setToken, apiRequest, getGeminiKey, setGeminiKey } from './api';

import Login from './pages/Login';
import Upload from './pages/Upload';
import Quiz from './pages/Quiz';
import GapReport from './pages/GapReport';
import RevisionPlan from './pages/RevisionPlan';
import Dashboard from './pages/Dashboard';
import TopicChat from './components/TopicChat';
import RAGInspectorModal from './components/RAGInspectorModal';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentTab, setCurrentTab] = useState('gap-report'); // 'upload' | 'quiz' | 'gap-report' | 'plan' | 'dashboard'
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [topics, setTopics] = useState([]);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [tempKey, setTempKey] = useState(getGeminiKey());

  const checkAuth = async () => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    try {
      const user = await apiRequest('/api/auth/me');
      setCurrentUser(user);
      loadTopics();
    } catch {
      setToken(null);
      setCurrentUser(null);
    } finally {
      setAuthChecking(false);
    }
  };

  const loadTopics = async () => {
    try {
      const tops = await apiRequest('/api/topics');
      setTopics(tops);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const handleLogout = () => {
    setToken(null);
    setCurrentUser(null);
  };

  const handleSaveKey = (e) => {
    e.preventDefault();
    setGeminiKey(tempKey);
    setShowKeyModal(false);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Initializing Study Doctor session...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <Login
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          loadTopics();
          setCurrentTab('gap-report');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo & App Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
              <Stethoscope className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-base tracking-tight">GapFinder AI</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Study Doctor
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">Diagnostic Assistant & Adaptive Revision</p>
            </div>
          </div>

          {/* Center Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setCurrentTab('gap-report')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                currentTab === 'gap-report'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              Gap Report
            </button>

            <button
              onClick={() => setCurrentTab('quiz')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                currentTab === 'quiz'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
              Diagnostic Quiz
            </button>

            <button
              onClick={() => setCurrentTab('plan')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                currentTab === 'plan'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              Revision Plan
            </button>

            <button
              onClick={() => setCurrentTab('upload')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                currentTab === 'upload'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
              Course Ingestion
            </button>

            <button
              onClick={() => setCurrentTab('dashboard')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                currentTab === 'dashboard'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
              Progress
            </button>
          </nav>

          {/* Right Tools & User Info */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsInspectorOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-medium flex items-center gap-1 border border-indigo-500/20 cursor-pointer"
              title="Inspect Stage A Deterministic Retrieval"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">RAG Inspector</span>
            </button>

            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Explain Topic</span>
            </button>

            <button
              onClick={() => setShowKeyModal(true)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Configure Gemini API Key"
            >
              <KeyRound className="w-4 h-4" />
            </button>

            <div className="hidden lg:flex flex-col text-right pl-2 border-l border-slate-800">
              <span className="text-xs font-semibold text-white">{currentUser.name || 'Demo Student'}</span>
              <span className="text-[10px] text-slate-400">{currentUser.email}</span>
            </div>

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="md:hidden flex items-center justify-around bg-slate-950 p-2 border-t border-slate-800 text-xs">
          <button
            onClick={() => setCurrentTab('gap-report')}
            className={`px-2 py-1 rounded ${currentTab === 'gap-report' ? 'text-indigo-400 font-bold' : 'text-slate-400'}`}
          >
            Gaps
          </button>
          <button
            onClick={() => setCurrentTab('quiz')}
            className={`px-2 py-1 rounded ${currentTab === 'quiz' ? 'text-indigo-400 font-bold' : 'text-slate-400'}`}
          >
            Quiz
          </button>
          <button
            onClick={() => setCurrentTab('plan')}
            className={`px-2 py-1 rounded ${currentTab === 'plan' ? 'text-indigo-400 font-bold' : 'text-slate-400'}`}
          >
            Plan
          </button>
          <button
            onClick={() => setCurrentTab('upload')}
            className={`px-2 py-1 rounded ${currentTab === 'upload' ? 'text-indigo-400 font-bold' : 'text-slate-400'}`}
          >
            Ingest
          </button>
          <button
            onClick={() => setCurrentTab('dashboard')}
            className={`px-2 py-1 rounded ${currentTab === 'dashboard' ? 'text-indigo-400 font-bold' : 'text-slate-400'}`}
          >
            Progress
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {currentTab === 'upload' && (
          <Upload
            onNavigateToQuiz={() => {
              loadTopics();
              setCurrentTab('quiz');
            }}
          />
        )}
        {currentTab === 'quiz' && (
          <Quiz
            onNavigateToGapReport={() => {
              loadTopics();
              setCurrentTab('gap-report');
            }}
          />
        )}
        {currentTab === 'gap-report' && (
          <GapReport
            onNavigateToQuiz={(topicId) => {
              setCurrentTab('quiz');
            }}
            onNavigateToPlan={() => setCurrentTab('plan')}
            onOpenChatWithTopic={(topicName) => setIsChatOpen(true)}
          />
        )}
        {currentTab === 'plan' && (
          <RevisionPlan
            onNavigateToQuiz={() => setCurrentTab('quiz')}
            onOpenChatWithTopic={(topicName) => setIsChatOpen(true)}
          />
        )}
        {currentTab === 'dashboard' && (
          <Dashboard
            onNavigateToQuiz={() => setCurrentTab('quiz')}
            onNavigateToGapReport={() => setCurrentTab('gap-report')}
          />
        )}
      </main>

      {/* Explain This Topic Sidebar Chat (Grounded RAG) */}
      <TopicChat
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        topics={topics}
      />

      {/* RAG Inspector Modal (Stage A vs Stage B) */}
      <RAGInspectorModal
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
      />

      {/* API Key Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white text-base">Gemini API Key</h3>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-white text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              You can supply your Google Gemini API key here for online synthesis. When left blank, GapFinder operates smoothly with the server-side key or deterministic grounded fallback.
            </p>
            <form onSubmit={handleSaveKey} className="space-y-4">
              <input
                type="password"
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                placeholder="AIza..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempKey('');
                    setGeminiKey('');
                    setShowKeyModal(false);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Clear Key
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                >
                  Save Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
