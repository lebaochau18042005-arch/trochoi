import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { Room, Participant, Question } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../hooks/useSound';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { QRCodeSVG } from 'qrcode.react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { X, Users, Play, Heart, ChevronRight, CheckCircle2, XCircle, Sparkles, AlertCircle, Loader2, Trophy, Clock3, Bot } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Swal from 'sweetalert2';
import confetti from 'canvas-confetti';
import { Howl } from 'howler';
import { AITutorModal } from '../components/common/AITutorModal';

const sounds = {
  correct: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3'] }),
  incorrect: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3'] }),
  tick: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3'] }),
  victory: new Howl({ src: ['https://assets.mixkit.co/active_storage/sfx/2020/2020-preview.mp3'] }),
};

export function CompetitionRoom({ roomId, onExit, onRoomCreated }: { roomId: string, onExit: () => void, onRoomCreated: (id: string) => void }) {
  const { profile, user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [lastFetchedQuestionId, setLastFetchedQuestionId] = useState<string | null>(null);
  const [isQuestionLoading, setIsQuestionLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [answer, setAnswer] = useState('');
  const [textInput, setTextInput] = useState('');
  const { play } = useSound();

  useEffect(() => {
    if (room?.status === 'playing' && timeLeft === 0) {
      play('ding');
    }
    if (room?.status === 'playing' && timeLeft > 0 && timeLeft <= 5) {
      play('timer');
    }
  }, [timeLeft, room?.status, play]);

  useEffect(() => {
    if (room?.status === 'finished') {
      play('win');
    }
  }, [room?.status, play]);
  
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [isSetupComplete, setIsSetupComplete] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState('🎓');
  const [customName, setCustomName] = useState(profile?.displayName || '');
  
  const avatars = ['🎓', '🔔', '📚', '🌍', '🏆', '💡', '🚀', '🎨', '🎭', '🧩', '🌟', '🔥'];
  const [disabledOptions, setDisabledOptions] = useState<string[]>([]);
  const [usedLifelines, setUsedLifelines] = useState<{ fiftyFifty: number, removeWrong: number }>({ fiftyFifty: 0, removeWrong: 0 });
  const [lifelineFeedback, setLifelineFeedback] = useState<string | null>(null);
  const [showAnswerFeedback, setShowAnswerFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [showAITutor, setShowAITutor] = useState(false);

  const useFiftyFifty = () => {
    const config = room?.settings.lifelines.fiftyFifty;
    if (!currentQuestion || !config?.enabled || usedLifelines.fiftyFifty >= config.count) return;
    const wrongOptions = currentQuestion.options?.filter(opt => opt !== currentQuestion.correctAnswer) || [];
    const toDisable = wrongOptions.sort(() => 0.5 - Math.random()).slice(0, 2);
    setDisabledOptions(prev => [...prev, ...toDisable]);
    setUsedLifelines(prev => ({ ...prev, fiftyFifty: prev.fiftyFifty + 1 }));
    setLifelineFeedback(`Đã sử dụng 50/50! Còn ${config.count - (usedLifelines.fiftyFifty + 1)} lần.`);
    setTimeout(() => setLifelineFeedback(null), 3000);
  };

  const useRemoveWrong = () => {
    const config = room?.settings.lifelines.removeWrong;
    if (!currentQuestion || !config?.enabled || usedLifelines.removeWrong >= config.count) return;
    const wrongOptions = currentQuestion.options?.filter(opt => opt !== currentQuestion.correctAnswer && !disabledOptions.includes(opt)) || [];
    if (wrongOptions.length > 0) {
      const toDisable = wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
      setDisabledOptions(prev => [...prev, toDisable]);
      setUsedLifelines(prev => ({ ...prev, removeWrong: prev.removeWrong + 1 }));
      setLifelineFeedback(`Đã loại bỏ một đáp án sai! Còn ${config.count - (usedLifelines.removeWrong + 1)} lần.`);
      setTimeout(() => setLifelineFeedback(null), 3000);
    }
  };

  useEffect(() => {
    const unsubRoom = onSnapshot(doc(db, 'rooms', roomId), (docSnap) => {
      if (docSnap.exists()) {
        const roomData = docSnap.data() as Room;
        const currentIsHost = roomData.hostId === user?.uid;
        setRoom({ ...roomData, id: docSnap.id });
        setIsHost(currentIsHost);
        
        if (roomData.status === 'playing' && roomData.questionIds.length > 0) {
          const qId = roomData.questionIds[roomData.currentQuestionIndex];
          if (qId !== lastFetchedQuestionId) {
            fetchQuestion(qId);
            setLastFetchedQuestionId(qId);
          }
        }

        // Join as participant if not host and setup is complete
        if (!currentIsHost && user && isSetupComplete) {
          joinRoomAsParticipant(docSnap.id);
        }
      }
    });

    const unsubParticipants = onSnapshot(collection(db, 'rooms', roomId, 'participants'), (snap) => {
      const parts = snap.docs.map(d => ({ ...d.data(), id: d.id } as Participant));
      setParticipants(parts);
    });

    return () => {
      unsubRoom();
      unsubParticipants();
    };
  }, [roomId, user?.uid, isSetupComplete, lastFetchedQuestionId]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (timeLeft > 0 && room?.status === 'playing') {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 6 && prev > 1) {
            sounds.tick.play();
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timeLeft === 0 && room?.status === 'playing' && !isHost) {
      // Auto submit if time's up
      if (!hasAnswered) submitAnswer('');
    }
    return () => clearInterval(timer);
  }, [timeLeft, room?.status]);

  const joinRoomAsParticipant = async (id: string) => {
    if (!user || !isSetupComplete) return;
    const partRef = doc(db, 'rooms', id, 'participants', user.uid);
    const partSnap = await getDoc(partRef);
    if (!partSnap.exists()) {
      await setDoc(partRef, {
        uid: user.uid,
        displayName: customName,
        avatar: selectedAvatar,
        score: 0,
        isEliminated: false,
      });
    }
  };

  const fetchQuestion = async (id: string) => {
    setIsQuestionLoading(true);
    try {
      const qSnap = await getDoc(doc(db, 'questions', id));
      if (qSnap.exists()) {
        setCurrentQuestion(qSnap.data() as Question);
        setTimeLeft(room?.settings.timePerQuestion || 15);
        setHasAnswered(false);
        setAnswer('');
        setTextInput('');
        setDisabledOptions([]);
        setShowAnswerFeedback(null);
      }
    } catch (error) {
      console.error("Error fetching question:", error);
    } finally {
      setIsQuestionLoading(false);
    }
  };

  const startCompetition = async () => {
    if (!room?.id) return;
    await updateDoc(doc(db, 'rooms', room.id), { status: 'playing', currentQuestionIndex: 0 });
  };

  const submitAnswer = async (val: string) => {
    if (hasAnswered || !user || !room?.id) return;
    setAnswer(val);
    setHasAnswered(true);
    
    const isCorrect = val === currentQuestion?.correctAnswer;
    setShowAnswerFeedback(isCorrect ? 'correct' : 'incorrect');
    
    if (isCorrect) {
      sounds.correct.play();
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.6 },
        colors: ['#3b82f6', '#10b981', '#f59e0b', '#ec4899']
      });
    } else {
      sounds.incorrect.play();
    }

    setTimeout(() => setShowAnswerFeedback(null), 2500);

    const partRef = doc(db, 'rooms', room.id, 'participants', user.uid);
    const responseTime = (room?.settings.timePerQuestion || 15) - timeLeft;
    const points = isCorrect ? Math.max(0, 1000 - responseTime * 10) : 0;
    
    await updateDoc(partRef, {
      lastAnswer: val,
      lastAnswerTime: new Date().toISOString(),
      isCorrect,
      score: (participants.find(p => p.uid === user.uid)?.score || 0) + points,
      isEliminated: !isCorrect && !room.settings.allowRescue
    });
  };

  const nextQuestion = async () => {
    if (!room?.id) return;
    const nextIndex = room.currentQuestionIndex + 1;
    if (nextIndex < room.questionIds.length) {
      await updateDoc(doc(db, 'rooms', room.id), { currentQuestionIndex: nextIndex });
    } else {
      await updateDoc(doc(db, 'rooms', room.id), { status: 'finished' });
      sounds.victory.play();
      confetti({
        particleCount: 300,
        spread: 160,
        origin: { y: 0.6 },
        colors: ['#fbbf24', '#f59e0b', '#d97706', '#ffffff']
      });
    }
  };

  const rescueParticipant = async (participantUid: string) => {
    if (!room?.id) return;
    play('success');
    const partRef = doc(db, 'rooms', room.id, 'participants', participantUid);
    await updateDoc(partRef, { isEliminated: false });
    Swal.fire({
      title: 'Đã cứu trợ!',
      text: 'Học sinh đã quay lại cuộc thi.',
      icon: 'success',
      timer: 1500,
      showConfirmButton: false,
      background: '#f8fafc',
      color: '#1e293b'
    });
  };

  const rescueAll = async () => {
    if (!room?.id || !isHost) return;
    play('win');
    const batch = participants.filter(p => p.isEliminated);
    for (const p of batch) {
      await updateDoc(doc(db, 'rooms', room.id, 'participants', p.uid), { isEliminated: false });
    }
    Swal.fire({
      title: 'Phép màu!',
      text: `Đã cứu trợ tất cả ${batch.length} học sinh!`,
      icon: 'success',
      confirmButtonColor: '#10b981'
    });
  };

  if (!room) return <LoadingScreen />;

  if (!isHost && !isSetupComplete) {
    return (
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xl flex items-center justify-center p-4 z-50">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass w-full max-w-md rounded-[3rem] p-10 shadow-2xl relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -z-10" />
          <div className="text-center mb-10 relative z-10">
            <motion.div
              animate={{ rotate: [0, -10, 10, -10, 0] }}
              transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
              className="text-7xl mb-6 shadow-[0_0_30px_-5px_var(--tw-shadow-color)] shadow-yellow-500/40 w-32 h-32 mx-auto bg-white/50 rounded-full flex items-center justify-center border-4 border-white/60"
            >
              {selectedAvatar}
            </motion.div>
            <h2 className="text-3xl font-black text-indigo-950 uppercase tracking-tighter">Hồ sơ thi đấu</h2>
            <p className="text-slate-500 font-medium">Chọn tên và biểu tượng để bước vào nhà chung</p>
          </div>

          <div className="space-y-8 relative z-10">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-3">Tên của bạn</label>
              <input 
                type="text" 
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full bg-white/80 border-2 border-white focus:border-indigo-400 rounded-2xl px-6 py-5 font-black text-indigo-950 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 text-xl shadow-inner transition-all"
                placeholder="Nhập tên..."
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-3">Avatar Vui Nhộn</label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                {avatars.map(a => (
                  <button 
                    key={a}
                    onClick={() => setSelectedAvatar(a)}
                    className={`text-3xl p-3 rounded-2xl transition-all flex items-center justify-center ${
                      selectedAvatar === a 
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600 scale-110 shadow-xl shadow-indigo-600/30 border-2 border-white/50' 
                        : 'bg-white/60 hover:bg-white border border-transparent hover:scale-105 shadow-sm'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <button 
              onClick={() => setIsSetupComplete(true)}
              className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black text-xl uppercase tracking-widest hover:bg-slate-800 transition-all shadow-[0_10px_40px_-10px_rgba(15,23,42,0.5)] transform hover:-translate-y-1"
            >
              Vào Phòng
            </button>
            <button 
              onClick={onExit}
              className="w-full text-slate-400 py-2 text-xs font-bold uppercase tracking-widest hover:text-rose-500 transition-colors"
            >
              Hủy bỏ (Thoát)
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const answerStats = participants.reduce((acc, p) => {
    if (p.lastAnswer) {
      acc[p.lastAnswer] = (acc[p.lastAnswer] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 gradient-mesh overflow-y-auto"
    >
      {/* Top Bar - Glassmorphism */}
      <div className="glass-dark bg-slate-900/90 text-white p-4 sticky top-0 z-50 shadow-2xl border-b border-white/10 backdrop-blur-2xl">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button onClick={onExit} className="p-3 bg-white/10 hover:bg-rose-500 rounded-xl transition-colors">
              <X size={24} />
            </button>
            <div>
              <h1 className="text-3xl font-black uppercase tracking-tighter leading-none bg-clip-text text-transparent bg-gradient-to-r from-orange-400 to-yellow-300">Rung Chuông Vàng</h1>
              <p className="text-[11px] font-black opacity-60 tracking-[0.3em] uppercase">Phòng: {room.pin}</p>
            </div>
          </div>

          {room.status === 'playing' && (
            <div className="flex items-center gap-6 flex-1 justify-center px-8">
              <div className="hidden lg:flex flex-wrap gap-2 justify-center">
                <span className="text-[10px] font-black uppercase opacity-40 self-center mr-2 tracking-[0.2em]">Live Thống kê:</span>
                {Object.entries(answerStats).map(([ans, count]) => (
                  <div key={ans} className="bg-white/5 backdrop-blur-md px-4 py-2 rounded-xl flex items-center gap-3 text-sm font-black border border-white/10 shadow-[0_0_15px_-3px_rgba(255,255,255,0.05)]">
                    <span className="uppercase text-orange-400">{ans}</span>
                    <span className="bg-orange-500/20 text-orange-300 w-7 h-7 rounded-lg flex items-center justify-center text-xs">{count}</span>
                  </div>
                ))}
              </div>
              <div className={`flex items-center gap-3 px-6 py-2.5 rounded-2xl font-mono font-black text-4xl shadow-inner border border-white/10 ${
                timeLeft < 5 
                  ? 'bg-rose-500/20 text-rose-400 animate-pulse border-rose-500/50 shadow-[0_0_30px_-5px_rgba(244,63,94,0.5)]' 
                  : 'bg-white/5 text-slate-100'
              }`}>
                <Clock3 size={28} className={timeLeft < 5 ? "animate-spin-slow text-rose-500" : "opacity-50"} />
                {timeLeft < 10 ? `0${timeLeft}` : timeLeft}
              </div>
            </div>
          )}

          <div className="flex items-center gap-5">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Trực tiếp</p>
              <p className="text-lg font-black">{participants.length} <span className="text-xs font-bold opacity-60">Sĩ tử</span></p>
            </div>
            <div className="bg-emerald-500/20 text-emerald-400 p-3 rounded-2xl border border-emerald-500/20 shadow-[0_0_20px_-5px_rgba(16,185,129,0.3)]">
              <Users size={28} />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8">
        {room.status === 'waiting' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch mt-4">
            {/* Left Card Premium */}
            <motion.div 
              initial={{ x: -40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 100 }}
              className="glass-dark rounded-[3rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] overflow-hidden border border-white/10 flex flex-col relative"
            >
              <div className="absolute inset-0 bg-gradient-to-bl from-indigo-900/40 to-black/80 z-0" />
              <div className="relative h-[28rem] z-10">
                <img 
                  src="https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&q=80&w=1200&h=1600" 
                  alt="Waiting Room" 
                  className="w-full h-full object-cover mix-blend-overlay opacity-60"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent flex flex-col justify-end p-12">
                  <span className="bg-gradient-to-r from-orange-500 to-amber-400 text-white px-5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest self-start mb-6 shadow-lg">Chuẩn Bị</span>
                  <h2 className="text-6xl font-black text-white uppercase tracking-tighter leading-[0.9] mb-4">Sàn Đấu <br/><span className="text-orange-400">Tri thức</span></h2>
                  <p className="text-slate-300 font-medium text-lg max-w-md">Kêu gọi đồng đội, kiểm tra lại thiết bị trước khi tiếng chuông vàng vang lên.</p>
                </div>
              </div>
            </motion.div>

            {/* Right Card Premium */}
            <motion.div 
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 100, delay: 0.2 }}
              className="glass bg-white/70 rounded-[3rem] shadow-2xl p-10 sm:p-14 text-indigo-950 flex flex-col justify-center relative overflow-hidden"
            >
              <div className="relative z-10">
                <h3 className="text-center text-xs font-black text-slate-400 uppercase tracking-[0.5em] mb-10">Mời bạn bè qua mã phòng</h3>
                
                <div className="bg-white rounded-[2.5rem] p-8 sm:p-12 text-slate-900 flex flex-col sm:flex-row items-center justify-between gap-12 shadow-[0_20px_50px_-10px_rgba(79,70,229,0.1)] border-2 border-indigo-50">
                  <div className="text-center sm:text-left flex-1">
                    <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3 flex items-center gap-2 justify-center sm:justify-start">
                      <Sparkles size={14} /> ID Phòng Thi
                    </p>
                    <h4 className="text-7xl sm:text-8xl font-black tracking-tighter text-indigo-950 mb-4">{room.pin}</h4>
                    <p className="text-xs text-slate-500 bg-slate-100 py-2 px-4 rounded-xl inline-block mt-2 font-bold tracking-wide">
                      Truy cập: <span className="text-indigo-600 underline decoration-indigo-300 underline-offset-4">{window.location.origin}</span>
                    </p>
                  </div>
                  <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-slate-100 flex-shrink-0">
                    <QRCodeSVG value={`${window.location.origin}/join/${room.pin}`} size={160} fgColor="#1e1b4b" />
                  </div>
                </div>

                <div className="mt-16 flex flex-col gap-10">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4 bg-indigo-50 px-6 py-3 rounded-2xl border border-indigo-100">
                      <Users className="text-indigo-500" size={28} />
                      <span className="text-xl font-black text-indigo-950">{participants.length} <span className="opacity-50 text-sm">Chờ</span></span>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center sm:justify-end">
                      {participants.slice(0, 6).map((p, i) => (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} key={i} className="bg-white px-4 py-2 rounded-xl text-xs font-black shadow-sm flex items-center gap-2 border border-slate-100">
                          <span className="text-base">{p.avatar}</span>
                          {p.displayName}
                        </motion.div>
                      ))}
                      {participants.length > 6 && (
                        <div className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center">
                          +{participants.length - 6}
                        </div>
                      )}
                    </div>
                  </div>

                  {isHost && (
                    <button 
                      onClick={startCompetition}
                      disabled={participants.length === 0}
                      className="w-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-white py-6 rounded-[2rem] font-black text-2xl uppercase tracking-widest transition-all shadow-[0_10px_40px_-10px_rgba(16,185,129,0.5)] flex items-center justify-center gap-4 group disabled:opacity-50 disabled:grayscale"
                    >
                      Bắt đầu Ngay
                      <div className="bg-white/20 p-2 rounded-xl group-hover:scale-110 transition-transform">
                        <Play size={28} className="fill-current" />
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        ) : room.status === 'playing' ? (
          <div className="space-y-10 mt-6">
            {/* Question Area */}
            <motion.div 
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="glass border-2 border-white/60 rounded-[3rem] p-8 md:p-14 shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -z-10" />
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 pb-8 border-b border-indigo-100/50 gap-6">
                <span className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.2em] shadow-lg">
                  Câu hỏi số {room.currentQuestionIndex + 1} / {room.questionIds.length}
                </span>
                
                {isHost && (
                  <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
                    <button 
                      onClick={rescueAll}
                      className="flex-1 sm:flex-none glass bg-white/50 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Heart size={18} className="fill-current" />
                      Cứu trợ toàn bộ
                    </button>
                    <button 
                      onClick={nextQuestion}
                      className="flex-1 sm:flex-none bg-slate-900 text-white px-8 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-3 shadow-xl"
                    >
                      Sang câu kế <ChevronRight size={18} />
                    </button>
                  </div>
                )}
              </div>
              
              <h2 className="text-4xl md:text-5xl font-black text-indigo-950 leading-[1.3] mb-12 tracking-tight">
                {isQuestionLoading ? (
                  <div className="flex items-center gap-4 text-slate-400">
                    <Loader2 className="animate-spin w-10 h-10" />
                    <span>Đang trích xuất câu hỏi từ máy chủ...</span>
                  </div>
                ) : (
                  currentQuestion?.content || 'Đang chờ câu hỏi...'
                )}
              </h2>
              
              {isHost && (
                <div className="mb-8 h-72 w-full glass bg-white/30 rounded-3xl p-6 border border-white">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={Object.entries(answerStats).map(([name, value]) => ({ name, value }))}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 16, fontWeight: 900, fill: '#1e293b' }} />
                      <YAxis hide />
                      <Tooltip 
                        cursor={{ fill: 'rgba(255,255,255,0.5)' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 'bold' }}
                      />
                      <Bar dataKey="value" radius={[12, 12, 0, 0]}>
                        {Object.entries(answerStats).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={['#6366f1', '#f59e0b', '#10b981', '#f43f5e'][index % 4]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              
              {!isHost && !hasAnswered && (
                <div className="space-y-8">
                  {participants.find(p => p.uid === user?.uid)?.isEliminated ? (
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-dark bg-rose-500/10 border-2 border-rose-500/30 p-12 rounded-[3rem] text-center">
                      <div className="w-24 h-24 bg-rose-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-rose-500/50">
                        <XCircle size={48} className="text-rose-500" />
                      </div>
                      <h3 className="text-3xl font-black text-rose-600 uppercase tracking-tighter mb-2">Bị loại tạm thời</h3>
                      <p className="text-rose-500/80 font-bold text-lg">Giữ nguyên vị trí! Chờ giáo viên tung phao cứu trợ nhé.</p>
                    </motion.div>
                  ) : (
                    <>
                      {/* Lifeline Feedback */}
                  <AnimatePresence>
                    {lifelineFeedback && (
                      <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-indigo-600 text-white px-6 py-3 rounded-2xl text-sm font-black text-center mb-8 shadow-xl shadow-indigo-600/30 border border-indigo-400 uppercase tracking-wide"
                      >
                        {lifelineFeedback}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Lifelines UI */}
                  {currentQuestion?.type === 'multiple-choice' && (
                    <div className="flex gap-6 mb-10">
                      {room?.settings.lifelines.fiftyFifty.enabled && (
                        <button 
                          onClick={useFiftyFifty}
                          disabled={usedLifelines.fiftyFifty >= room.settings.lifelines.fiftyFifty.count}
                          className={`flex-1 py-4 rounded-2xl font-black text-sm uppercase tracking-[0.2em] transition-all border-2 flex items-center justify-center gap-3 ${
                            usedLifelines.fiftyFifty >= room.settings.lifelines.fiftyFifty.count 
                              ? 'bg-slate-200/50 border-slate-300/50 text-slate-400 cursor-not-allowed' 
                              : 'glass bg-white/50 border-indigo-200 text-indigo-700 hover:border-indigo-500 hover:bg-white hover:shadow-xl hover:-translate-y-1'
                          }`}
                        >
                          <Sparkles size={20} />
                          Trợ giúp 50/50 <span className="bg-indigo-100 px-2 py-0.5 rounded text-indigo-800">{room.settings.lifelines.fiftyFifty.count - usedLifelines.fiftyFifty}</span>
                        </button>
                      )}
                      {room?.settings.lifelines.removeWrong.enabled && (
                        <button 
                          onClick={useRemoveWrong}
                          disabled={usedLifelines.removeWrong >= room.settings.lifelines.removeWrong.count}
                          className={`flex-1 py-4 rounded-2xl font-black text-sm uppercase tracking-[0.2em] transition-all border-2 flex items-center justify-center gap-3 ${
                            usedLifelines.removeWrong >= room.settings.lifelines.removeWrong.count 
                              ? 'bg-slate-200/50 border-slate-300/50 text-slate-400 cursor-not-allowed' 
                              : 'glass bg-white/50 border-orange-200 text-orange-600 hover:border-orange-500 hover:bg-white hover:shadow-xl hover:-translate-y-1'
                          }`}
                        >
                          <AlertCircle size={20} />
                          Loại sai <span className="bg-orange-100 px-2 py-0.5 rounded text-orange-800">{room.settings.lifelines.removeWrong.count - usedLifelines.removeWrong}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {currentQuestion?.options && currentQuestion.options.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {currentQuestion.options.map((opt, i) => (
                        <button
                          key={i}
                          disabled={disabledOptions.includes(opt)}
                          onClick={() => submitAnswer(opt)}
                          className={`p-10 rounded-[2.5rem] border-4 text-left transition-all flex items-center gap-8 group relative overflow-hidden ${
                            disabledOptions.includes(opt) 
                              ? 'opacity-30 grayscale cursor-not-allowed border-slate-200 bg-slate-50' 
                              : 'hover:border-indigo-400 hover:shadow-2xl hover:shadow-indigo-500/20 bg-white hover:-translate-y-2'
                          } ${answer === opt ? 'border-indigo-600 ring-4 ring-indigo-200 bg-indigo-50 text-indigo-900' : 'border-indigo-50/80 text-slate-700'}`}
                        >
                          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-black text-3xl shadow-md transition-all ${
                            answer === opt 
                              ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-indigo-500/40' 
                              : 'bg-indigo-50 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white'
                          }`}>
                            {String.fromCharCode(65 + i)}
                          </div>
                          <span className="font-black text-3xl tracking-tight leading-tight flex-1">{opt}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-6 p-6 glass bg-white/40 rounded-[3rem] border-2 border-white">
                      <input 
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder="Gõ nhanh câu trả lời..."
                        className="w-full p-8 rounded-[2rem] border-4 border-indigo-100 focus:border-indigo-500 focus:bg-white outline-none text-2xl font-black bg-white/80 shadow-inner placeholder:text-slate-300"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && textInput.trim()) {
                            submitAnswer(textInput.trim());
                          }
                        }}
                      />
                      <button 
                        onClick={() => submitAnswer(textInput.trim())}
                        disabled={!textInput.trim()}
                        className="bg-slate-900 text-white py-6 rounded-[2rem] font-black text-xl uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl disabled:opacity-50"
                      >
                        Chốt đáp án!
                      </button>
                    </div>
                  )}
                    </>
                  )}
                </div>
              )}

              {hasAnswered && !isHost && (
                <div className="text-center py-12 animate-in fade-in zoom-in duration-500 flex justify-center">
                  <div className={`px-16 py-12 rounded-[4rem] border-4 shadow-2xl transition-all w-full max-w-2xl relative overflow-hidden ${
                    showAnswerFeedback === 'correct' ? 'bg-gradient-to-br from-emerald-100 to-teal-50 border-emerald-400 text-emerald-900 shadow-emerald-500/20' : 
                    showAnswerFeedback === 'incorrect' ? 'bg-gradient-to-br from-rose-100 to-red-50 border-rose-400 text-rose-900 shadow-rose-500/20' : 
                    'glass bg-white border-indigo-200 text-indigo-950 shadow-xl'
                  }`}>
                    {showAnswerFeedback === 'correct' && <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-10" />}
                    
                    <div className="mb-8 relative z-10">
                      {showAnswerFeedback === 'correct' && (
                        <div className="w-24 h-24 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/40">
                          <CheckCircle2 size={56} />
                        </div>
                      )}
                      {showAnswerFeedback === 'incorrect' && (
                        <div className="w-24 h-24 bg-rose-500 text-white rounded-full flex items-center justify-center mx-auto shadow-xl shadow-rose-500/40">
                          <XCircle size={56} />
                        </div>
                      )}
                      {!showAnswerFeedback && <Loader2 size={72} className="mx-auto text-indigo-300 animate-spin" />}
                    </div>
                    
                    <p className="font-black uppercase tracking-[0.4em] text-sm mb-4 opacity-50 relative z-10">Lựa chọn của bạn</p>
                    <h3 className="text-5xl md:text-6xl font-black uppercase tracking-tighter mb-4 relative z-10">{answer || 'Không trả lời'}</h3>
                    
                    {showAnswerFeedback && (
                      <div className="mt-6 relative z-10">
                        <p className="font-black text-xl md:text-2xl mb-6">
                          {showAnswerFeedback === 'correct' ? '+1000 ĐIỂM XUẤT SẮC!' : 'SAI RỒI! Hãy bảo trọng.'}
                        </p>
                        <button
                          onClick={() => setShowAITutor(true)}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl text-sm font-black uppercase tracking-widest transition-all shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-2 mx-auto"
                        >
                          <Bot size={18} /> Hỏi Gia sư AI tại sao?
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>

            {/* Participant Grid (Host or after answering) */}
            {(isHost || hasAnswered) && (
              <div className="glass bg-white/40 rounded-[3rem] p-8 border border-white">
                <h3 className="text-xl font-black text-indigo-950 uppercase tracking-tight mb-8">Trạng thái Thí sinh</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {participants.map((p) => (
                    <motion.div 
                      layout
                      key={p.uid}
                      className={`relative p-5 rounded-3xl border-2 flex flex-col items-center justify-center min-h-[160px] transition-all overflow-hidden ${
                        p.isEliminated 
                          ? 'bg-gradient-to-br from-rose-500 to-red-600 border-red-400 text-white shadow-lg' 
                          : p.lastAnswer 
                            ? 'glass-dark bg-slate-900 border-slate-700 text-white shadow-xl' 
                            : 'bg-white border-white/80 text-slate-800 shadow-md'
                      }`}
                    >
                      {!p.isEliminated && p.lastAnswer && (
                        <div className="absolute top-3 right-3 w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
                      )}

                      <div className="text-4xl mb-3 drop-shadow-md">{p.avatar}</div>

                      <div className="text-center w-full z-10">
                        <p className={`text-[10px] font-black uppercase opacity-70 truncate mb-0.5 tracking-wider ${p.isEliminated || p.lastAnswer ? 'text-white' : 'text-slate-500'}`}>
                          {p.displayName.split(' ').slice(0, -1).join(' ')}
                        </p>
                        <h4 className="text-xl font-black leading-none truncate mb-3 tracking-tight">
                          {p.displayName.split(' ').pop()}
                        </h4>
                      </div>

                      {p.lastAnswer && (
                        <div className={`w-full py-1.5 px-3 rounded-xl text-center border ${p.isEliminated ? 'bg-black/20 border-white/20' : 'bg-white/10 border-white/10'}`}>
                          <p className="text-sm font-black uppercase tracking-widest truncate">
                            {p.lastAnswer}
                          </p>
                        </div>
                      )}

                      {isHost && p.isEliminated && (
                        <button 
                          onClick={() => rescueParticipant(p.uid)}
                          className="absolute inset-0 bg-rose-600/90 flex flex-col items-center justify-center opacity-0 hover:opacity-100 transition-all backdrop-blur-sm z-20"
                        >
                          <Heart fill="currentColor" size={32} className="text-white mb-2 animate-bounce" />
                          <div className="bg-white text-rose-600 px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest shadow-xl">
                            Cứu trợ
                          </div>
                        </button>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-24 glass bg-white/60 rounded-[4rem] shadow-2xl border-4 border-white mt-10">
            <motion.div 
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 200, duration: 1 }}
              className="bg-gradient-to-br from-orange-400 to-yellow-400 w-48 h-48 rounded-[3rem] flex items-center justify-center mx-auto mb-12 shadow-[0_20px_50px_-15px_rgba(245,158,11,0.5)] border-4 border-white/50"
            >
              <Trophy size={100} className="text-white drop-shadow-md" />
            </motion.div>
            
            <h2 className="text-6xl md:text-8xl font-black mb-6 tracking-tighter uppercase text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-500">
              Chung cuộc
            </h2>
            <p className="text-slate-600 font-medium text-xl md:text-2xl mb-16">Tuyệt vời! Đây là lúc vinh danh những nhà thông thái xuất sắc nhất.</p>
            
            <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-end justify-center gap-6 mb-20 px-4 h-[300px]">
              {/* Podium style display for top 3 */}
              {participants.sort((a, b) => b.score - a.score).slice(0, 3).map((p, i) => {
                const heights = ['h-full', 'h-[80%]', 'h-[60%]'];
                const colors = [
                  'bg-gradient-to-t from-yellow-500 to-yellow-300 border-yellow-200 shadow-yellow-500/50', // 1st
                  'bg-gradient-to-t from-slate-400 to-slate-200 border-slate-100 shadow-slate-500/30',     // 2nd
                  'bg-gradient-to-t from-orange-600 to-orange-400 border-orange-300 shadow-orange-600/30'  // 3rd
                ];
                const textColors = ['text-yellow-700', 'text-slate-600', 'text-orange-900'];
                
                return (
                  <motion.div 
                    initial={{ y: 200, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: i * 0.2 + 0.5, type: "spring" }}
                    key={i} 
                    className={`flex-1 flex flex-col items-center justify-end rounded-t-[3rem] p-6 w-full ${heights[i]} ${colors[i]} relative shadow-2xl border-4 border-b-0`}
                  >
                    <div className="absolute -top-16 text-6xl drop-shadow-xl">{p.avatar}</div>
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl font-black mb-4 bg-white/80 ${textColors[i]} shadow-inner backdrop-blur-md`}>
                      {i + 1}
                    </div>
                    <div className="text-center pb-4">
                      <p className="font-black text-2xl text-slate-900 mb-2 truncate max-w-[150px]">{p.displayName}</p>
                      <span className="bg-black/10 px-4 py-1.5 rounded-xl font-black text-sm uppercase tracking-widest text-slate-900">
                        {p.score} pt
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <button 
              onClick={onExit}
              className="bg-slate-900 text-white px-16 py-6 rounded-[2rem] font-black text-xl uppercase tracking-[0.2em] hover:bg-slate-800 transition-all shadow-2xl shadow-slate-900/40 hover:scale-105 active:scale-95"
            >
              Về Phòng Chờ
            </button>
          </div>
        )}
      </div>

      {showAITutor && currentQuestion && (
        <AITutorModal
          question={currentQuestion.content}
          selectedAnswer={answer}
          correctAnswer={currentQuestion.correctAnswer}
          onClose={() => setShowAITutor(false)}
        />
      )}
    </motion.div>
  );
}
