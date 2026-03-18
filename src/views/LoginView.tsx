import React from 'react';
import { Users, Brain, MapPinned, Globe2 } from 'lucide-react';
import { motion } from 'motion/react';

export function LoginView({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="min-h-screen gradient-mesh flex items-center justify-center p-4 sm:p-8 lg:p-12 relative overflow-hidden">
      
      {/* Background Animated Blobs for extra depth */}
      <div className="absolute top-0 -left-4 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-2xl opacity-70 animate-blob" />
      <div className="absolute top-0 -right-4 w-72 h-72 bg-yellow-300 rounded-full mix-blend-multiply filter blur-2xl opacity-70 animate-blob" style={{ animationDelay: "2s" }} />
      <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-2xl opacity-70 animate-blob" style={{ animationDelay: "4s" }} />

      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="max-w-[1200px] w-full grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch relative z-10"
      >
        {/* Left Card: Banner - Premium Visual */}
        <div className="glass rounded-[2rem] overflow-hidden flex flex-col relative">
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-600/20 to-purple-600/20 z-0" />
          <div className="relative h-64 sm:h-80 lg:h-full z-10">
            <img 
              src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&q=80&w=1200&h=1600" 
              alt="Globe Background" 
              className="w-full h-full object-cover opacity-80 mix-blend-overlay"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex flex-col justify-end p-8 lg:p-12">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <div className="flex items-center gap-2 mb-6">
                  <span className="bg-white/20 backdrop-blur-md text-white px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest shadow-lg border border-white/20 flex items-center gap-2">
                    <Globe2 size={14} /> Khám phá thế giới
                  </span>
                </div>
                <h1 className="text-5xl lg:text-7xl font-black text-white tracking-tighter leading-[1.1] mb-6">
                  Hành trình <br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">Tri thức</span>
                </h1>
                <p className="text-white/80 text-lg font-medium max-w-md leading-relaxed">
                  Nền tảng thi đấu Địa lý trực tuyến với đồ họa tuyệt đỉnh, tốc độ chớp nhoáng và AI thông minh tích hợp.
                </p>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Right Card: Login Options - Dark Glass */}
        <div className="glass-dark rounded-[2rem] p-8 sm:p-12 lg:p-16 text-white flex flex-col justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20 mix-blend-overlay" />
          
          <div className="relative z-10">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mb-12 text-center lg:text-left"
            >
              <h2 className="text-orange-400 text-xs font-black uppercase tracking-[0.4em] mb-4 flex items-center justify-center lg:justify-start gap-2">
                <MapPinned size={16} /> Rung Chuông Vàng
              </h2>
              <h3 className="text-4xl lg:text-5xl font-black text-white tracking-tighter leading-none">
                Bắt đầu ngay
              </h3>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="space-y-6"
            >
              <button 
                onClick={onSignIn}
                className="w-full bg-white text-slate-900 py-5 rounded-2xl font-black text-lg uppercase tracking-widest transition-all shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)] hover:shadow-[0_0_60px_-15px_rgba(255,255,255,0.5)] hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-4 group"
              >
                <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                Tiếp tục với Google
              </button>

              <div className="flex items-center gap-4 py-6">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent to-white/20" />
                <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">Vai trò</span>
                <div className="h-px flex-1 bg-gradient-to-l from-transparent to-white/20" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 backdrop-blur-md p-6 rounded-2xl border border-white/10 text-center hover:bg-white/10 transition-colors group cursor-default">
                  <div className="w-12 h-12 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <Users size={24} />
                  </div>
                  <p className="text-sm font-black uppercase tracking-widest text-white/90">Học sinh</p>
                  <p className="text-xs text-white/50 mt-2 font-medium">Tham gia phòng thi</p>
                </div>
                <div className="bg-white/5 backdrop-blur-md p-6 rounded-2xl border border-white/10 text-center hover:bg-white/10 transition-colors group cursor-default">
                  <div className="w-12 h-12 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <Brain size={24} />
                  </div>
                  <p className="text-sm font-black uppercase tracking-widest text-white/90">Giáo viên</p>
                  <p className="text-xs text-white/50 mt-2 font-medium">Tạo & Quản lý đề</p>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-12 pt-8 border-t border-white/10 text-center"
            >
              <p className="text-[11px] font-bold text-white/40 uppercase tracking-[0.2em]">Hệ thống bảo mật bởi Firebase</p>
            </motion.div>
          </div>

        </div>
      </motion.div>
    </div>
  );
}
