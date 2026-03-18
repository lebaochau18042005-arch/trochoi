import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Key, X, Save, ExternalLink, ShieldAlert, Cpu } from 'lucide-react';
import Swal from 'sweetalert2';

interface SettingsModalProps {
  onClose: () => void;
  forcingInput?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, forcingInput = false }) => {
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-3-pro-preview');

  useEffect(() => {
    const savedKey = localStorage.getItem('gemini_api_key');
    const savedModel = localStorage.getItem('gemini_preferred_model');
    if (savedKey) setApiKey(savedKey);
    if (savedModel) setSelectedModel(savedModel);
  }, []);

  const handleSave = () => {
    if (!apiKey.trim()) {
      Swal.fire({
        icon: 'error',
        title: 'Cảnh báo',
        text: 'Vui lòng nhập API Key để sử dụng các tính năng AI!',
      });
      return;
    }
    
    localStorage.setItem('gemini_api_key', apiKey.trim());
    localStorage.setItem('gemini_preferred_model', selectedModel);
    
    Swal.fire({
      icon: 'success',
      title: 'Đã lưu',
      text: 'Đã lưu API Key và Cấu hình Model thành công!',
      timer: 1500,
      showConfirmButton: false
    });
    
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          onClick={forcingInput ? undefined : onClose}
        />

        {/* Modal Window */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-xl glass bg-white/90 rounded-[2.5rem] p-8 border border-white shadow-2xl overflow-hidden"
        >
          {forcingInput && (
            <div className="bg-red-50 text-red-600 p-4 -mx-8 -mt-8 mb-6 border-b border-red-100 flex items-center gap-3">
              <ShieldAlert size={20} className="flex-shrink-0" />
              <p className="text-sm font-bold uppercase tracking-widest">Yêu cầu nhập API Key trước khi trải nghiệm ứng dụng</p>
            </div>
          )}
          
          {!forcingInput && (
            <button 
              onClick={onClose}
              className="absolute top-6 right-6 p-2 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-rose-500 rounded-full transition-colors"
            >
              <X size={20} />
            </button>
          )}

          <div className="flex items-center gap-3 mb-8 mt-2">
            <div className="bg-gradient-to-br from-indigo-500 to-purple-500 p-2.5 rounded-xl text-white shadow-lg">
              <Settings size={24} />
            </div>
            <h2 className="text-2xl font-black text-indigo-950 uppercase tracking-tighter">Cấu Hình AI</h2>
          </div>

          <div className="space-y-6">
            {/* API Key Input */}
            <div>
              <label className="text-xs font-black text-slate-500 uppercase tracking-[0.2em] block mb-3 flex items-center gap-2">
                <Key size={14} className="text-orange-500" />
                Gemini API Key
              </label>
              <input 
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSyA..."
                className="w-full bg-slate-50 border-2 border-slate-200 focus:border-indigo-500 focus:bg-white rounded-2xl px-6 py-4 font-mono text-indigo-950 focus:outline-none transition-all shadow-inner"
              />
              <a 
                href="https://aistudio.google.com/api-keys" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 mt-3 transition-colors"
              >
                Nhận khóa API miễn phí tại Google AI Studio <ExternalLink size={12} />
              </a>
            </div>

            {/* Model Selection */}
            <div>
              <label className="text-xs font-black text-slate-500 uppercase tracking-[0.2em] block mb-3 flex items-center gap-2">
                <Cpu size={14} className="text-purple-500" />
                Lựa chọn Model (Mặc định)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash', desc: 'Nhanh, hiệu quả cao' },
                  { id: 'gemini-3-pro-preview', label: 'Gemini 3 Pro', desc: 'Suy luận logic tốt nhất' },
                  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', desc: 'Mô hình cũ hơn' }
                ].map(model => (
                  <button
                    key={model.id}
                    onClick={() => setSelectedModel(model.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      selectedModel === model.id 
                        ? 'border-indigo-500 bg-indigo-50 shadow-md transform -translate-y-1' 
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className={`font-black text-sm mb-1 ${selectedModel === model.id ? 'text-indigo-900' : 'text-slate-700'}`}>{model.label}</p>
                    <p className="text-[10px] uppercase font-bold text-slate-400">{model.desc}</p>
                    {selectedModel === model.id && (
                      <span className="inline-block mt-2 text-[9px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-100 px-2 py-0.5 rounded">Được chọn</span>
                    )}
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-bold text-slate-400 mt-3 italic">
                *Hệ thống sẽ tự động Fallback (cứu hộ) chuyển đổi sang mô hình khác nếu mô hình đã chọn gặp lỗi giới hạn hoặc bận rộn.
              </p>
            </div>

            {/* Save Button */}
            <button 
              onClick={handleSave}
              className="w-full mt-4 bg-slate-900 text-white font-black uppercase tracking-[0.2em] py-5 rounded-2xl flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-xl hover:-translate-y-1 active:scale-95"
            >
              <Save size={18} /> Lưu Cấu Hình
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
