import React from 'react';
import { Trophy, LogOut, Key } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface NavbarProps {
  onOpenSettings?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenSettings }) => {
  const { profile, logout, updateRole } = useAuth();
  return (
    <nav className="glass border-b border-white/40 px-6 py-4 flex items-center justify-between sticky top-0 z-40 shadow-sm transition-all">
      <div className="flex items-center gap-3">
        <div className="bg-gradient-to-br from-indigo-600 to-purple-500 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-500/20">
          <Trophy size={22} />
        </div>
        <h1 className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-900 to-purple-800 tracking-tighter hidden sm:block">
          Rung Chuông Vàng <span className="text-orange-500 font-extrabold">Pro</span>
        </h1>
      </div>
      
      <div className="flex items-center gap-4">
        {onOpenSettings && (
          <button 
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-all mr-2"
          >
            <Key size={16} className="text-red-500" />
            <span className="text-xs font-black text-red-600 uppercase tracking-widest hidden md:inline">Lấy API key để sử dụng app</span>
          </button>
        )}
        {profile && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button 
                onClick={() => updateRole('student')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  profile.role === 'student' 
                    ? 'bg-white text-blue-600 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Học sinh
              </button>
              <button 
                onClick={() => updateRole('teacher')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  profile.role === 'teacher' 
                    ? 'bg-white text-orange-600 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Giáo viên
              </button>
            </div>

            <div className="h-8 w-px bg-slate-200 mx-1" />

            <div className="text-right hidden xs:block">
              <p className="text-sm font-semibold text-slate-900">{profile.displayName}</p>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mt-0.5">
                {profile.role === 'teacher' ? 'Chế độ Giáo viên' : 'Chế độ Học sinh'}
              </p>
            </div>
            <button 
              onClick={logout}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
              title="Đăng xuất"
            >
              <LogOut size={20} />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};
