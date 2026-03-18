import React, { useState, useEffect } from 'react';
import { 
  X, Check, Settings, BookOpen, Timer, AlertCircle, 
  ChevronRight, Search, Filter, Loader2, Play
} from 'lucide-react';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Question, Room } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import Swal from 'sweetalert2';

interface RoomSetupProps {
  onClose: () => void;
  onCreated: (roomId: string) => void;
}

export default function RoomSetup({ onClose, onCreated }: RoomSetupProps) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');
  
  const [settings, setSettings] = useState({
    timePerQuestion: 15,
    allowRescue: true,
    knockoutMode: true,
    maxQuestions: 10,
    lifelines: {
      fiftyFifty: { enabled: true, count: 1 },
      removeWrong: { enabled: true, count: 1 }
    }
  });

  useEffect(() => {
    const fetchQuestions = async () => {
      if (!user) return;
      const q = query(collection(db, 'questions'), where('createdBy', '==', user.uid));
      const snapshot = await getDocs(q);
      const qs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Question));
      setQuestions(qs);
      setLoading(false);
    };
    fetchQuestions();
  }, [user]);

  const handleCreateRoom = async () => {
    if (selectedQuestionIds.length === 0) {
      Swal.fire('Lỗi', 'Vui lòng chọn ít nhất một câu hỏi.', 'error');
      return;
    }

    try {
      const pin = Math.floor(100000 + Math.random() * 900000).toString();
      const roomData: Partial<Room> = {
        pin,
        hostId: user?.uid,
        status: 'waiting',
        currentQuestionIndex: 0,
        questionIds: selectedQuestionIds,
        createdAt: new Date().toISOString(),
        settings: {
          timePerQuestion: settings.timePerQuestion,
          allowRescue: settings.allowRescue,
          lifelines: settings.lifelines,
          maxQuestions: selectedQuestionIds.length
        }
      };

      const docRef = await addDoc(collection(db, 'rooms'), roomData);
      onCreated(docRef.id);
    } catch (error) {
      Swal.fire('Lỗi', 'Không thể tạo phòng thi.', 'error');
    }
  };

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = filterSubject === 'all' || q.subjectId === filterSubject;
    return matchesSearch && matchesSubject;
  });

  const toggleQuestion = (id: string) => {
    setSelectedQuestionIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <header className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-4">
            <div className="bg-orange-500 text-white p-3 rounded-2xl shadow-lg shadow-orange-500/20">
              <Settings size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Thiết lập phòng thi</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Bước {step} / 2</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl transition-colors text-slate-400">
            <X size={24} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          {step === 1 ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight flex items-center gap-2">
                  <BookOpen size={20} className="text-blue-600" />
                  Chọn câu hỏi ({selectedQuestionIds.length})
                </h3>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      type="text" 
                      placeholder="Tìm kiếm..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 pr-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <select 
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    className="bg-slate-100 border-none rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="all">Tất cả</option>
                    <option value="geo10">Địa lý 10</option>
                    <option value="geo11">Địa lý 11</option>
                    <option value="geo12">Địa lý 12</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="animate-spin mb-4" size={40} />
                  <p className="font-bold uppercase tracking-widest text-xs">Đang tải câu hỏi...</p>
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="py-20 text-center text-slate-400">
                  <AlertCircle size={48} className="mx-auto mb-4 opacity-20" />
                  <p className="font-bold">Không tìm thấy câu hỏi nào</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {filteredQuestions.map(q => (
                    <button 
                      key={q.id}
                      onClick={() => q.id && toggleQuestion(q.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${
                        selectedQuestionIds.includes(q.id!) 
                          ? 'border-blue-600 bg-blue-50' 
                          : 'border-slate-100 hover:border-slate-200 bg-white'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        selectedQuestionIds.includes(q.id!) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-300'
                      }`}>
                        {selectedQuestionIds.includes(q.id!) && <Check size={14} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 truncate">{q.content}</p>
                        <div className="flex gap-2 mt-1">
                          <span className="text-[10px] font-black uppercase text-slate-400">{q.subjectId}</span>
                          <span className="text-[10px] font-black uppercase text-slate-400">•</span>
                          <span className="text-[10px] font-black uppercase text-slate-400">{q.difficulty}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-8 py-8">
              <div className="space-y-6">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest block mb-3 flex items-center gap-2">
                    <Timer size={16} className="text-orange-500" />
                    Thời gian mỗi câu (giây)
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[10, 15, 30, 60].map(t => (
                      <button 
                        key={t}
                        onClick={() => setSettings({...settings, timePerQuestion: t})}
                        className={`py-3 rounded-xl font-bold text-sm border-2 transition-all ${
                          settings.timePerQuestion === t ? 'border-orange-500 bg-orange-50 text-orange-600' : 'border-slate-100 text-slate-400'
                        }`}
                      >
                        {t}s
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center justify-between p-4 rounded-2xl border-2 border-slate-100 hover:border-slate-200 transition-all cursor-pointer">
                    <div>
                      <p className="font-bold text-slate-900">Chế độ loại trực tiếp</p>
                      <p className="text-xs text-slate-500">Người chơi trả lời sai sẽ bị loại ngay lập tức.</p>
                    </div>
                    <input 
                      type="checkbox" 
                      checked={settings.knockoutMode}
                      onChange={(e) => setSettings({...settings, knockoutMode: e.target.checked})}
                      className="w-6 h-6 rounded-lg text-orange-500 focus:ring-orange-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-4 rounded-2xl border-2 border-slate-100 hover:border-slate-200 transition-all cursor-pointer">
                    <div>
                      <p className="font-bold text-slate-900">Cho phép cứu trợ</p>
                      <p className="text-xs text-slate-500">Giáo viên có thể hồi sinh học sinh bị loại.</p>
                    </div>
                    <input 
                      type="checkbox" 
                      checked={settings.allowRescue}
                      onChange={(e) => setSettings({...settings, allowRescue: e.target.checked})}
                      className="w-6 h-6 rounded-lg text-blue-500 focus:ring-blue-500"
                    />
                  </label>

                  <div className="p-4 rounded-2xl border-2 border-slate-100 space-y-4">
                    <p className="font-bold text-slate-900 mb-2">Quyền trợ giúp (Lifelines)</p>
                    
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <input 
                            type="checkbox" 
                            checked={settings.lifelines.fiftyFifty.enabled}
                            onChange={(e) => setSettings({
                              ...settings, 
                              lifelines: {
                                ...settings.lifelines,
                                fiftyFifty: { ...settings.lifelines.fiftyFifty, enabled: e.target.checked }
                              }
                            })}
                            className="w-5 h-5 rounded text-blue-600"
                          />
                          <span className="text-sm font-bold text-slate-700">50/50</span>
                        </div>
                        {settings.lifelines.fiftyFifty.enabled && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">Số lần:</span>
                            <input 
                              type="number" 
                              min="1" 
                              max="5"
                              value={settings.lifelines.fiftyFifty.count}
                              onChange={(e) => setSettings({
                                ...settings,
                                lifelines: {
                                  ...settings.lifelines,
                                  fiftyFifty: { ...settings.lifelines.fiftyFifty, count: parseInt(e.target.value) || 1 }
                                }
                              })}
                              className="w-12 bg-slate-100 border-none rounded-lg px-2 py-1 text-center text-sm font-bold"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <input 
                            type="checkbox" 
                            checked={settings.lifelines.removeWrong.enabled}
                            onChange={(e) => setSettings({
                              ...settings, 
                              lifelines: {
                                ...settings.lifelines,
                                removeWrong: { ...settings.lifelines.removeWrong, enabled: e.target.checked }
                              }
                            })}
                            className="w-5 h-5 rounded text-blue-600"
                          />
                          <span className="text-sm font-bold text-slate-700">Loại bỏ đáp án sai</span>
                        </div>
                        {settings.lifelines.removeWrong.enabled && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">Số lần:</span>
                            <input 
                              type="number" 
                              min="1" 
                              max="5"
                              value={settings.lifelines.removeWrong.count}
                              onChange={(e) => setSettings({
                                ...settings,
                                lifelines: {
                                  ...settings.lifelines,
                                  removeWrong: { ...settings.lifelines.removeWrong, count: parseInt(e.target.value) || 1 }
                                }
                              })}
                              className="w-12 bg-slate-100 border-none rounded-lg px-2 py-1 text-center text-sm font-bold"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <footer className="p-8 border-t border-slate-100 bg-slate-50 flex gap-4">
          {step === 1 ? (
            <button 
              onClick={() => setStep(2)}
              disabled={selectedQuestionIds.length === 0}
              className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              Tiếp tục thiết lập <ChevronRight size={20} />
            </button>
          ) : (
            <>
              <button 
                onClick={() => setStep(1)}
                className="flex-1 bg-white border-2 border-slate-200 text-slate-600 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-50 transition-all"
              >
                Quay lại
              </button>
              <button 
                onClick={handleCreateRoom}
                className="flex-[2] bg-orange-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-orange-600 transition-all shadow-xl shadow-orange-500/20 flex items-center justify-center gap-2"
              >
                <Play size={20} className="fill-current" />
                Tạo phòng ngay
              </button>
            </>
          )}
        </footer>
      </motion.div>
    </div>
  );
}
