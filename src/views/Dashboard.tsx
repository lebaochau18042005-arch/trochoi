import React, { useState, useEffect } from 'react';
import { collection, query, where, limit, onSnapshot, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { Room } from '../types';
import { useAuth } from '../contexts/AuthContext';
import Reports from '../components/Reports';
import { ChevronRight, Users, Trophy, Play, CheckCircle2, Timer, Plus, Database, ClipboardList, History, Brain, Sparkles, Upload, Info, Loader2, Target, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import Swal from 'sweetalert2';
import dayjs from 'dayjs';

export function Dashboard({ onJoinRoom, onStartRoom, onOpenAIGenerator, onOpenQuestionBank, selectedAIModel, onModelChange, totalQuestions, updateRole }: { 
  onJoinRoom: (id: string) => void; 
  onStartRoom: (id: string) => void; 
  onOpenAIGenerator: () => void;
  onOpenQuestionBank: () => void;
  selectedAIModel: string;
  onModelChange: (model: string) => void;
  totalQuestions: number;
  updateRole: (role: 'teacher' | 'student') => Promise<void>;
}) {
  const { profile, user } = useAuth();
  const [pin, setPin] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'reports'>('overview');
  const [teacherStats, setTeacherStats] = useState({
    totalRooms: 0,
    totalStudents: 0,
    avgAccuracy: 0,
    recentRooms: [] as Room[]
  });

  useEffect(() => {
    const q = query(
      collection(db, 'rooms'), 
      where('status', '==', 'waiting'),
      limit(5)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rooms = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Room));
      setAvailableRooms(rooms);
      setLoadingRooms(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user && profile?.role === 'teacher') {
      const fetchTeacherStats = async () => {
        const q = query(
          collection(db, 'rooms'),
          where('hostId', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
        const snapshot = await getDocs(q);
        const rooms = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Room));
        
        const finishedRooms = rooms.filter(r => r.status === 'finished');
        setTeacherStats({
          totalRooms: rooms.length,
          totalStudents: finishedRooms.length * 25, 
          avgAccuracy: 75,
          recentRooms: rooms.slice(0, 3)
        });
      };
      fetchTeacherStats();
    }
  }, [user, profile?.role]);

  const handleJoinByPin = async () => {
    if (!pin || pin.length !== 6) {
      Swal.fire('Thông báo', 'Vui lòng nhập mã PIN gồm 6 chữ số', 'info');
      return;
    }
    setIsJoining(true);
    try {
      const q = query(collection(db, 'rooms'), where('pin', '==', pin));
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        Swal.fire('Lỗi', 'Không tìm thấy phòng thi với mã PIN này', 'error');
      } else {
        const roomData = snapshot.docs[0].data() as Room;
        if (roomData.status === 'finished') {
          Swal.fire('Thông báo', 'Phòng thi này đã kết thúc', 'info');
        } else if (roomData.status === 'playing') {
          Swal.fire({
            title: 'Phòng đang thi đấu',
            text: 'Trận đấu đã bắt đầu, bạn vẫn muốn tham gia chứ?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Tham gia',
            cancelButtonText: 'Hủy'
          }).then((result) => {
            if (result.isConfirmed) {
              onJoinRoom(snapshot.docs[0].id);
            }
          });
        } else {
          onJoinRoom(snapshot.docs[0].id);
        }
      }
    } catch (error) {
      console.error("Join error:", error);
      Swal.fire('Lỗi', 'Đã có lỗi xảy ra khi tham gia phòng', 'error');
    } finally {
      setIsJoining(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  if (activeTab === 'reports') {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-[1400px] mx-auto">
        <div className="flex items-center justify-between glass p-4 rounded-2xl">
          <button 
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 font-bold transition-colors"
          >
            <ChevronRight size={20} className="rotate-180" /> Quay lại
          </button>
          <h2 className="text-2xl font-black uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 to-purple-600">Báo cáo kết quả</h2>
        </div>
        <div className="glass rounded-[2rem] p-6">
          <Reports />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-12 max-w-[1400px] mx-auto pb-12"
    >
      {/* Student Section - Always Visible */}
      <motion.section variants={itemVariants} className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white p-2.5 rounded-xl shadow-lg shadow-indigo-500/30">
            <Target size={22} />
          </div>
          <h2 className="text-2xl font-black uppercase tracking-tight text-indigo-950">Khu vực Tham gia</h2>
        </div>
        
        <div className="glass rounded-[2.5rem] p-8 md:p-12 flex flex-col md:flex-row items-center gap-10 hover:shadow-[0_8px_40px_-12px_rgba(79,70,229,0.2)] transition-shadow">
          <div className="flex-1 space-y-4">
            <h3 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 tracking-tighter leading-tight">SẴN SÀNG RUNG CHUÔNG?</h3>
            <p className="text-slate-600 font-medium text-lg max-w-lg">Nhập mã PIN từ giáo viên để lọt vào đấu trường kịch tính nhất ngay bây giờ!</p>
          </div>
          <div className="w-full md:w-auto flex flex-col sm:flex-row gap-4 relative">
            <div className="relative">
              <input 
                type="text" 
                placeholder="MÃ PIN" 
                value={pin}
                onChange={(e) => setPin(e.target.value.toUpperCase())}
                className="w-full sm:w-56 glass bg-white/50 border-2 border-white/60 focus:border-indigo-500 focus:bg-white/80 rounded-2xl px-6 py-5 text-center font-black text-2xl tracking-[0.4em] focus:outline-none transition-all shadow-inner text-indigo-950 placeholder:text-slate-400 placeholder:tracking-normal"
              />
            </div>
            <button 
              onClick={handleJoinByPin}
              disabled={isJoining}
              className="bg-gradient-to-br from-indigo-600 to-purple-600 text-white px-10 py-5 rounded-2xl font-black uppercase tracking-widest hover:from-indigo-500 hover:to-purple-500 transition-all shadow-xl shadow-indigo-600/30 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isJoining ? <Loader2 size={24} className="animate-spin" /> : <>Vào phòng <Zap size={20} className="fill-current" /></>}
            </button>
          </div>
        </div>
      </motion.section>

      {/* Teacher Section (Conditional or visible to everyone? Visible to everyone as per original design) */}
      <motion.section variants={itemVariants} className="space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-orange-400 to-red-500 text-white p-2.5 rounded-xl shadow-lg shadow-orange-500/30">
              <Trophy size={22} />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-indigo-950">Bảng Giáo Viên</h2>
          </div>
          <button 
            onClick={() => setActiveTab('reports')}
            className="glass bg-white/50 text-indigo-700 hover:bg-white/80 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm"
          >
            <History size={16} /> Xem Lịch sử
          </button>
        </div>

        {profile?.role === 'teacher' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="glass rounded-[2rem] p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform cursor-default">
              <div className="bg-blue-500/10 text-blue-600 p-4 rounded-2xl">
                <Play size={28} className="fill-current" />
              </div>
              <div>
                <p className="text-3xl font-black text-indigo-950">{teacherStats.totalRooms}</p>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest mt-1">Tổng phòng thi</p>
              </div>
            </div>
            <div className="glass rounded-[2rem] p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform cursor-default">
              <div className="bg-emerald-500/10 text-emerald-600 p-4 rounded-2xl">
                <Users size={28} />
              </div>
              <div>
                <p className="text-3xl font-black text-indigo-950">{teacherStats.totalStudents}</p>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest mt-1">Tổng thí sinh</p>
              </div>
            </div>
            <div className="glass rounded-[2rem] p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform cursor-default">
              <div className="bg-orange-500/10 text-orange-600 p-4 rounded-2xl">
                <CheckCircle2 size={28} />
              </div>
              <div>
                <p className="text-3xl font-black text-indigo-950">{teacherStats.avgAccuracy}%</p>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest mt-1">Tỷ lệ chính xác</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Actions */}
          <div className="lg:col-span-2 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Create Room Card */}
              <div className="glass-dark bg-slate-900/90 rounded-[2.5rem] p-8 text-white relative overflow-hidden group">
                <div className="relative z-10 space-y-8">
                  <div className="bg-orange-500 w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/30 group-hover:scale-110 group-hover:rotate-6 transition-transform">
                    <Play size={32} className="fill-current" />
                  </div>
                  <div>
                    <h3 className="text-3xl font-black uppercase tracking-tight mb-3 text-white">Tạo Phòng Thi</h3>
                    <p className="text-slate-300 font-medium leading-relaxed">Khởi tạo đấu trường kiến thức mới chỉ bằng một cú click chuột.</p>
                  </div>
                  <button 
                    onClick={() => onStartRoom('new')}
                    className="bg-white text-slate-900 px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-orange-500 hover:text-white hover:shadow-[0_0_30px_-5px_orange] transition-all flex items-center gap-2 group-hover:-translate-y-1"
                  >
                    Bắt đầu ngay <Plus size={20} />
                  </button>
                </div>
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-orange-500/20 rounded-full mix-blend-screen blur-3xl" />
              </div>

              {/* Stats & Management Card */}
              <div className="glass rounded-[2.5rem] p-8 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-blue-400/10 rounded-full blur-3xl -z-10" />
                <div className="flex justify-between items-start mb-6 relative z-10">
                  <div>
                    <h3 className="text-2xl font-black text-indigo-950 uppercase tracking-tight mb-2">Kho Đề Thi</h3>
                    <p className="text-slate-600 font-medium">Bạn có <span className="text-blue-600 font-black text-lg">{totalQuestions}</span> câu hỏi</p>
                  </div>
                  <div className="bg-blue-500/10 text-blue-600 p-3 rounded-2xl">
                    <Database size={28} />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 relative z-10 mt-auto">
                  <button 
                    onClick={onOpenQuestionBank}
                    className="flex flex-col items-center justify-center p-5 glass bg-white/40 hover:bg-white/80 rounded-2xl border-2 border-transparent hover:border-blue-500 transition-all group"
                  >
                    <ClipboardList size={28} className="text-blue-400 group-hover:text-blue-600 mb-3 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-black uppercase tracking-widest text-slate-600 group-hover:text-blue-700">Ngân hàng</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('reports')}
                    className="flex flex-col items-center justify-center p-5 glass bg-white/40 hover:bg-white/80 rounded-2xl border-2 border-transparent hover:border-emerald-500 transition-all group"
                  >
                    <History size={28} className="text-emerald-400 group-hover:text-emerald-600 mb-3 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-black uppercase tracking-widest text-slate-600 group-hover:text-emerald-700">Chi tiết</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Creation Methods Section */}
            <div className="glass bg-indigo-600/90 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-indigo-600/20">
              <div className="relative z-10">
                <div className="flex items-center gap-4 mb-8">
                  <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
                    <Brain size={28} className="text-white" />
                  </div>
                  <h3 className="text-2xl font-black uppercase tracking-tight text-white">Phân hệ AI Thông Minh</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="bg-white/10 backdrop-blur-xl p-8 rounded-3xl border border-white/20 hover:bg-white/20 transition-all group cursor-pointer hover:shadow-[0_0_30px_-5px_rgba(255,255,255,0.3)]">
                    <Sparkles className="text-indigo-200 mb-5 group-hover:scale-110 group-hover:text-white transition-all" size={48} />
                    <h4 className="text-2xl font-black mb-3 text-white">Tạo đề AI</h4>
                    <p className="text-indigo-100 font-medium mb-8 leading-relaxed">Sinh câu hỏi tự động từ văn bản một cách ma thuật.</p>
                    <button 
                      onClick={onOpenAIGenerator}
                      className="w-full bg-white text-indigo-700 py-4 rounded-2xl font-black uppercase tracking-widest text-sm hover:scale-105 transition-transform shadow-lg"
                    >
                      Bắt đầu tạo
                    </button>
                  </div>

                  <div className="bg-white/10 backdrop-blur-xl p-8 rounded-3xl border border-white/20 hover:bg-white/20 transition-all group cursor-pointer hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.3)]">
                    <Upload className="text-emerald-300 mb-5 group-hover:scale-110 group-hover:text-emerald-200 transition-all" size={48} />
                    <h4 className="text-2xl font-black mb-3 text-white">Tải đề từ File</h4>
                    <p className="text-indigo-100 font-medium mb-8 leading-relaxed">Import hàng loạt từ Excel (.xlsx) cực kì nha chóng.</p>
                    <button 
                      onClick={onOpenQuestionBank}
                      className="w-full bg-gradient-to-r from-emerald-500 to-teal-400 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-sm hover:scale-105 transition-transform shadow-lg"
                    >
                      Tải lên ngay
                    </button>
                  </div>
                </div>
              </div>
              <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl mix-blend-overlay" />
            </div>
          </div>

          {/* Side Info */}
          <div className="space-y-8">
            <div className="glass rounded-[2.5rem] p-8 shadow-sm">
              <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-3">
                <History size={18} className="text-indigo-500" /> Lịch sử phòng
              </h3>
              <div className="space-y-4">
                {teacherStats.recentRooms.length === 0 ? (
                  <p className="text-sm text-slate-500 italic bg-white/50 p-4 rounded-xl text-center">Chưa có hoạt động nào.</p>
                ) : (
                  teacherStats.recentRooms.map(room => (
                    <div key={room.id} className="flex items-center justify-between p-4 rounded-2xl bg-white/60 border border-white hover:border-indigo-300 transition-colors group cursor-default">
                      <div>
                        <p className="text-sm font-black text-indigo-950">Phòng {room.pin}</p>
                        <p className="text-[11px] text-slate-500 font-medium mt-0.5">{dayjs(room.createdAt).format('DD/MM/YYYY')}</p>
                      </div>
                      <span className={`text-[10px] font-black uppercase px-3 py-1.5 rounded-lg ${
                        room.status === 'finished' ? 'bg-slate-200 text-slate-600' : 
                        room.status === 'playing' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {room.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass rounded-[2.5rem] p-8 shadow-sm relative overflow-hidden">
              <div className="absolute -right-10 top-10 w-32 h-32 bg-orange-400/10 rounded-full blur-2xl -z-10" />
              <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-3">
                <Trophy size={18} className="text-orange-500" /> Thống kê chung
              </h3>
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-slate-600 font-medium">Phản hồi tích cực</span>
                    <span className="text-sm font-black text-indigo-950">92%</span>
                  </div>
                  <div className="w-full bg-slate-200/50 h-2 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: '92%' }} transition={{ duration: 1 }} className="bg-indigo-600 h-full w-[92%]" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-slate-600 font-medium">Mức độ hoàn thành</span>
                    <span className="text-sm font-black text-indigo-950">Khá</span>
                  </div>
                  <div className="w-full bg-slate-200/50 h-2 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: '65%' }} transition={{ duration: 1, delay: 0.2 }} className="bg-orange-500 h-full w-[65%]" />
                  </div>
                </div>
              </div>
            </div>

            <div className="glass-dark bg-gradient-to-br from-orange-400/90 to-red-600/90 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
              <div className="relative z-10">
                <h3 className="text-xl font-black mb-3 flex items-center gap-2">
                  <Info size={24} /> Bí kíp RCV
                </h3>
                <p className="text-sm text-orange-50 mb-6 leading-relaxed font-medium">Kích hoạt 50/50 ở những câu hỏi hóc búa để tăng tỉ lệ chiến thắng cho học sinh!</p>
                <button 
                  onClick={onOpenAIGenerator}
                  className="w-full bg-white/20 hover:bg-white/30 text-white py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-colors backdrop-blur-md border border-white/20"
                >
                  Thử AI Tạo Đề
                </button>
              </div>
              <Sparkles size={120} className="absolute -bottom-8 -right-8 text-white/10 rotate-12" />
            </div>
          </div>
        </div>
      </motion.section>

      {/* Available Rooms Section */}
      <motion.section variants={itemVariants} className="space-y-6 mt-12 pb-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-emerald-400 to-teal-500 text-white p-2.5 rounded-xl shadow-lg shadow-emerald-500/30">
              <Users size={22} />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-indigo-950">Phòng Đang Mở</h2>
          </div>
          <span className="text-[11px] font-black text-rose-500 uppercase tracking-widest py-1.5 px-3 bg-rose-100 rounded-lg animate-pulse flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Trực tiếp
          </span>
        </div>
        
        {loadingRooms ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-indigo-500" size={48} />
          </div>
        ) : availableRooms.length === 0 ? (
          <div className="glass rounded-[2.5rem] py-20 text-center border-2 border-dashed border-indigo-200">
            <p className="text-slate-500 font-medium text-lg">Chưa có phòng nào đang chờ. Bạn có thể tự tạo phòng!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {availableRooms.map((room) => (
              <motion.div 
                key={room.id} 
                whileHover={{ y: -5, scale: 1.02 }}
                onClick={() => onJoinRoom(room.id!)}
                className="glass bg-white/60 p-6 rounded-[2rem] border border-white hover:border-emerald-300 cursor-pointer transition-all flex flex-col justify-between group h-40"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-1 rounded-md">ID: {room.pin}</span>
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                  </div>
                  <h4 className="text-xl font-black text-indigo-950 uppercase tracking-tight">Phòng #{room.pin.slice(-3)}</h4>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-xs font-bold text-slate-500">{room.questionIds.length} Câu hỏi</span>
                  <div className="bg-emerald-100 text-emerald-600 p-2.5 rounded-xl group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <ChevronRight size={20} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}
