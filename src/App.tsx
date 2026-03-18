import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { AnimatePresence } from 'motion/react';
import { useAuth, AuthProvider } from './contexts/AuthContext';
import { LoadingScreen } from './components/common/LoadingScreen';
import { Navbar } from './components/layout/Navbar';
import { LoginView } from './views/LoginView';
import { Dashboard } from './views/Dashboard';
import { CompetitionRoom } from './views/CompetitionRoom';
import AIQuestionGenerator from './components/AIQuestionGenerator';
import QuestionBank from './components/QuestionBank';
import RoomSetup from './components/RoomSetup';
import { SettingsModal } from './components/common/SettingsModal';

function AppContent() {
  const { user, loading, signIn, updateRole } = useAuth();
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showQuestionBank, setShowQuestionBank] = useState(false);
  const [showRoomSetup, setShowRoomSetup] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [forceSettings, setForceSettings] = useState(false);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [selectedAIModel, setSelectedAIModel] = useState('gemini-3-pro-preview');

  useEffect(() => {
    // Check if API key exists in localStorage to prompt user
    const key = localStorage.getItem('gemini_api_key');
    if (!key) {
      setForceSettings(true);
    }
  }, []);

  const handleCloseSettings = () => {
    const key = localStorage.getItem('gemini_api_key');
    if (key) {
      setShowSettings(false);
      setForceSettings(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'questions'), where('createdBy', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTotalQuestions(snapshot.size);
    });
    return () => unsubscribe();
  }, [user]);

  if (loading) return <LoadingScreen />;

  return (
    <div className="min-h-screen gradient-mesh text-slate-900 font-sans relative overflow-x-hidden">
      {!user ? (
        <LoginView onSignIn={signIn} />
      ) : (
        <>
          <Navbar onOpenSettings={() => setShowSettings(true)} />
          <main className="max-w-7xl mx-auto px-4 py-6">
            <AnimatePresence mode="wait">
              {activeRoomId ? (
                <CompetitionRoom 
                  roomId={activeRoomId} 
                  onExit={() => setActiveRoomId(null)} 
                  onRoomCreated={(id) => setActiveRoomId(id)}
                />
              ) : (
                <Dashboard 
                  onJoinRoom={(id) => setActiveRoomId(id)} 
                  onStartRoom={() => setShowRoomSetup(true)}
                  onOpenAIGenerator={() => setShowAIGenerator(true)}
                  onOpenQuestionBank={() => setShowQuestionBank(true)}
                  selectedAIModel={selectedAIModel}
                  onModelChange={setSelectedAIModel}
                  totalQuestions={totalQuestions}
                  updateRole={updateRole}
                />
              )}
            </AnimatePresence>
          </main>
          {showAIGenerator && (
            <AIQuestionGenerator 
              onClose={() => setShowAIGenerator(false)} 
              onQuestionsSaved={() => {
                // Refresh logic if needed
              }}
            />
          )}
          {showQuestionBank && (
            <QuestionBank onClose={() => setShowQuestionBank(false)} />
          )}
          {showRoomSetup && (
            <RoomSetup 
              onClose={() => setShowRoomSetup(false)} 
              onCreated={(id) => {
                setShowRoomSetup(false);
                setActiveRoomId(id);
              }} 
            />
          )}
          {(showSettings || forceSettings) && (
            <SettingsModal 
              onClose={handleCloseSettings} 
              forcingInput={forceSettings} 
            />
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
