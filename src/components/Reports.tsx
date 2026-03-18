import React, { useState, useEffect } from 'react';
import { 
  BarChart3, Users, Clock, CheckCircle2, Download, 
  ChevronRight, Calendar, Trophy, Loader2, FileText, BookOpen, History, Sparkles
} from 'lucide-react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Room, Participant } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import dayjs from 'dayjs';

export default function Reports() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [roomParticipants, setRoomParticipants] = useState<Participant[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    const fetchRooms = async () => {
      if (!user) return;
      const q = query(
        collection(db, 'rooms'), 
        where('hostId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      const rs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Room));
      setRooms(rs);
      setLoading(false);
    };
    fetchRooms();
  }, [user]);

  const fetchRoomDetails = async (room: Room) => {
    setLoadingDetails(true);
    setSelectedRoom(room);
    try {
      const q = collection(db, 'rooms', room.id!, 'participants');
      const snapshot = await getDocs(q);
      const parts = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Participant));
      setRoomParticipants(parts);
    } catch (error) {
      console.error("Error fetching details:", error);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleExport = () => {
    if (!selectedRoom) return;
    const data = roomParticipants.map(p => ({
      'Tên': p.displayName,
      'Điểm': p.score,
      'Trạng thái': p.isEliminated ? 'Bị loại' : 'Hoàn thành',
      'Số câu đúng (tham khảo)': p.isCorrect ? 1 : 0 // Simply referential since we don't store historical isCorrect array
    }));
    
    // Add BOM for Vietnamese Excel compatibility
    const BOM = "\uFEFF";
    const dataStr = "data:text/csv;charset=utf-8," + encodeURIComponent(BOM + [
      ['Tên', 'Điểm', 'Trạng thái'].join(','),
      ...data.map(r => [r['Tên'], r['Điểm'], r['Trạng thái']].join(','))
    ].join('\n'));
    
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `BaoCao_Phong_${selectedRoom.pin}.csv`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  if (loading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-slate-400">
        <Loader2 className="animate-spin mb-4 text-indigo-500" size={48} />
        <p className="font-bold uppercase tracking-[0.2em] text-xs">Đang truy xuất dữ liệu...</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
      {/* Rooms List - Left Sidebar */}
      <div className="xl:col-span-1 space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-500 p-2.5 rounded-xl shadow-lg shadow-indigo-500/30 text-white">
            <History size={20} />
          </div>
          <h3 className="text-xl font-black text-indigo-950 uppercase tracking-tight">Lịch sử Thi</h3>
        </div>
        
        <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2 custom-scrollbar">
          {rooms.length === 0 ? (
            <div className="glass bg-white/40 p-8 rounded-3xl border border-white text-center text-slate-400">
              <FileText size={48} className="mx-auto mb-4 opacity-30 text-indigo-400" />
              <p className="font-bold">Chưa có phòng thi nào được tạo</p>
            </div>
          ) : (
            rooms.map((r, i) => (
              <motion.button 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                key={r.id}
                onClick={() => fetchRoomDetails(r)}
                className={`w-full p-5 rounded-[2rem] border-2 text-left transition-all relative overflow-hidden group ${
                  selectedRoom?.id === r.id 
                    ? 'border-indigo-400 bg-white shadow-xl shadow-indigo-500/10 scale-[1.02]' 
                    : 'glass bg-white/50 border-white hover:border-indigo-200 hover:bg-white hover:-translate-y-1'
                }`}
              >
                {selectedRoom?.id === r.id && (
                  <div className="absolute inset-0 bg-gradient-to-r from-indigo-50 to-purple-50 opacity-50 z-0" />
                )}
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-3">
                    <span className={`text-[11px] font-black uppercase tracking-[0.2em] px-3 py-1.5 rounded-xl ${
                      r.status === 'playing' ? 'bg-emerald-100 text-emerald-700' : 
                      r.status === 'finished' ? 'bg-slate-100 text-slate-600' : 'bg-indigo-100 text-indigo-700'
                    }`}>
                      {r.status === 'playing' ? 'Đang diễn ra' : r.status === 'finished' ? 'Đã kết thúc' : 'Phòng chờ'}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">{dayjs(r.createdAt).format('DD/MM')}</span>
                  </div>
                  <p className="font-black text-2xl text-indigo-950 mb-1 tracking-tighter">Phòng {r.pin}</p>
                  <div className="flex items-center gap-4 text-xs font-bold text-slate-500 mt-4">
                    <span className="flex items-center gap-1.5"><BookOpen size={14} className="text-indigo-400"/> {r.questionIds?.length || 0} câu</span>
                  </div>
                </div>
              </motion.button>
            ))
          )}
        </div>
      </div>

      {/* Room Details - Main Content */}
      <div className="xl:col-span-3">
        {selectedRoom ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            {/* Header Details */}
            <div className="glass bg-white/80 p-10 rounded-[3rem] shadow-[0_10px_40px_-10px_rgba(79,70,229,0.1)] border border-white relative overflow-hidden">
              <div className="absolute -top-32 -right-32 w-64 h-64 bg-indigo-400/10 rounded-full blur-3xl z-0" />
              <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h3 className="text-4xl font-black text-indigo-950 uppercase tracking-tighter mb-4 flex items-center gap-3">
                    Báo cáo: {selectedRoom.pin}
                    {selectedRoom.status === 'finished' && <CheckCircle2 className="text-emerald-500" size={32} />}
                  </h3>
                  <div className="flex flex-wrap items-center gap-6 text-sm font-bold text-slate-500 uppercase tracking-widest">
                    <span className="flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-xl"><Calendar size={18} className="text-slate-400"/> {dayjs(selectedRoom.createdAt).format('HH:mm DD/MM/YYYY')}</span>
                    <span className="flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-xl"><BookOpen size={18} className="text-slate-400"/> {selectedRoom.questionIds?.length || 0} câu hỏi</span>
                  </div>
                </div>
                <button 
                  onClick={handleExport}
                  className="bg-indigo-600 text-white px-8 py-4 rounded-2xl text-sm font-black uppercase tracking-widest flex items-center gap-3 hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/30 hover:-translate-y-1 hover:shadow-indigo-600/50 flex-shrink-0"
                >
                  <Download size={20} /> Xuất Excel
                </button>
              </div>

              {loadingDetails ? (
                <div className="flex justify-center p-12">
                  <Loader2 className="animate-spin text-indigo-400" size={40} />
                </div>
              ) : (
                <>
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-10">
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-3xl border border-blue-100 relative overflow-hidden group">
                      <div className="absolute -right-4 -top-4 bg-blue-500/10 w-24 h-24 rounded-full group-hover:scale-150 transition-transform duration-500 z-0" />
                      <div className="relative z-10">
                        <Users className="text-blue-500 mb-4" size={32} />
                        <p className="text-5xl font-black text-blue-950 tracking-tighter mb-1">{roomParticipants.length}</p>
                        <p className="text-[11px] font-black text-blue-600 uppercase tracking-[0.2em]">Tổng người chơi</p>
                      </div>
                    </div>
                    <div className="bg-gradient-to-br from-emerald-50 to-teal-50 p-6 rounded-3xl border border-emerald-100 relative overflow-hidden group">
                      <div className="absolute -right-4 -top-4 bg-emerald-500/10 w-24 h-24 rounded-full group-hover:scale-150 transition-transform duration-500 z-0" />
                      <div className="relative z-10">
                        <CheckCircle2 className="text-emerald-500 mb-4" size={32} />
                        <p className="text-5xl font-black text-emerald-950 tracking-tighter mb-1">
                          {roomParticipants.length > 0 
                            ? Math.round((roomParticipants.filter(p => !p.isEliminated).length / roomParticipants.length) * 100) 
                            : 0}%
                        </p>
                        <p className="text-[11px] font-black text-emerald-600 uppercase tracking-[0.2em]">Tỷ lệ hoàn thành</p>
                      </div>
                    </div>
                    <div className="bg-gradient-to-br from-orange-50 to-amber-50 p-6 rounded-3xl border border-orange-100 relative overflow-hidden group">
                      <div className="absolute -right-4 -top-4 bg-orange-500/10 w-24 h-24 rounded-full group-hover:scale-150 transition-transform duration-500 z-0" />
                      <div className="relative z-10">
                        <Trophy className="text-orange-500 mb-4" size={32} />
                        <p className="text-5xl font-black text-orange-950 tracking-tighter mb-1">
                          {roomParticipants.length > 0 ? Math.max(...roomParticipants.map(p => p.score)) : 0}
                        </p>
                        <p className="text-[11px] font-black text-orange-600 uppercase tracking-[0.2em]">Điểm cao nhất</p>
                      </div>
                    </div>
                  </div>

                  {/* Leaderboard Detail */}
                  <div className="mt-12 space-y-6">
                    <h4 className="flex items-center gap-3 text-sm font-black text-slate-400 uppercase tracking-[0.3em] pl-2">
                      <BarChart3 size={18} /> Bảng thống kê chi tiết
                    </h4>
                    
                    <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-inner">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="py-5 px-6 text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] w-24">Hạng</th>
                            <th className="py-5 px-6 text-[11px] font-black text-slate-500 uppercase tracking-[0.2em]">Thí sinh</th>
                            <th className="py-5 px-6 text-[11px] font-black text-slate-500 uppercase tracking-[0.2em]">Tổng điểm</th>
                            <th className="py-5 px-6 text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] text-right">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {roomParticipants.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-10 text-center text-slate-400 font-bold uppercase text-xs tracking-widest">Không có dữ liệu thí sinh</td>
                            </tr>
                          ) : (
                            roomParticipants.sort((a, b) => b.score - a.score).map((p, i) => (
                              <tr key={p.uid} className="group hover:bg-slate-50/80 transition-colors">
                                <td className="py-4 px-6">
                                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-[11px] font-black shadow-sm ${
                                    i === 0 ? 'bg-gradient-to-br from-yellow-400 to-amber-500 text-white shadow-yellow-500/40' : 
                                    i === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-white shadow-slate-500/40' : 
                                    i === 2 ? 'bg-gradient-to-br from-orange-300 to-orange-400 text-white shadow-orange-500/40' : 
                                    'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                                  }`}>
                                    {i + 1}
                                  </span>
                                </td>
                                <td className="py-4 px-6">
                                  <div className="flex items-center gap-4">
                                    <span className="text-3xl filter drop-shadow-sm">{p.avatar || '🎓'}</span>
                                    <div>
                                      <p className="font-black text-indigo-950 text-base">{p.displayName}</p>
                                      {i === 0 && <p className="text-[10px] font-black text-yellow-500 uppercase tracking-widest mt-0.5 flex items-center gap-1"><Sparkles size={10}/> Top 1 server</p>}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-6">
                                  <span className="font-black text-indigo-600 bg-indigo-50 px-4 py-2 rounded-xl text-lg group-hover:bg-indigo-100 transition-colors">{p.score}</span>
                                </td>
                                <td className="py-4 px-6 text-right">
                                  <span className={`text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl inline-block ${
                                    p.isEliminated ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                  }`}>
                                    {p.isEliminated ? 'Bị loại' : 'Hoàn thành'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="h-[600px] flex flex-col items-center justify-center text-slate-400 glass bg-white/40 rounded-[3rem] border-2 border-slate-300/50 border-dashed">
            <div className="w-32 h-32 bg-indigo-500/5 rounded-full flex items-center justify-center mb-6">
              <FileText size={64} className="opacity-40 text-indigo-500" />
            </div>
            <p className="font-black text-xl uppercase tracking-tighter text-indigo-950 mb-2">Chưa chọn phòng</p>
            <p className="font-medium">Nhấp vào một phòng bên trái để xem báo cáo nhé trùm giáo dục!</p>
          </div>
        )}
      </div>
    </div>
  );
}
