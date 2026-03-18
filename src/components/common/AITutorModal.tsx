import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, X, Sparkles, Loader2, BrainCircuit } from 'lucide-react';
import { explainAnswer } from '../../services/geminiService';

interface AITutorModalProps {
  question: string;
  selectedAnswer: string;
  correctAnswer: string;
  onClose: () => void;
}

export const AITutorModal: React.FC<AITutorModalProps> = ({ 
  question, 
  selectedAnswer, 
  correctAnswer, 
  onClose 
}) => {
  const [explanation, setExplanation] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    
    const getExplanation = async () => {
      setLoading(true);
      try {
        const text = await explainAnswer(question, selectedAnswer, correctAnswer);
        if (isMounted) {
          setExplanation(text);
          setLoading(false);
        }
      } catch (error) {
        if (isMounted) {
          setExplanation("Gia sư AI đang lỗi kết nối tín hiệu vũ trụ 📡. Bạn thử lại nha!");
          setLoading(false);
        }
      }
    };

    getExplanation();

    return () => {
      isMounted = false;
    };
  }, [question, selectedAnswer, correctAnswer]);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-lg glass-dark bg-slate-900/90 rounded-[3rem] p-1 border border-white/20 shadow-[0_20px_60px_-15px_rgba(79,70,229,0.5)] overflow-hidden"
        >
          {/* Animated Gradient Border Effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-30 animate-pulse -z-10" />
          
          <div className="bg-slate-900 rounded-[2.8rem] p-8 h-full w-full flex flex-col items-center relative z-10">
            {/* Close Button */}
            <button 
              onClick={onClose}
              className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-rose-500 text-white rounded-full transition-colors"
            >
              <X size={20} />
            </button>

            {/* Header / Avatar */}
            <div className="relative mb-6 mt-2">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-500 p-1 relative z-10 shadow-[0_0_30px_-5px_rgba(124,58,237,0.5)]">
                <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-indigo-400">
                  <Bot size={48} className={loading ? "animate-pulse" : ""} />
                </div>
              </div>
              
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 10, ease: "linear" }}
                className="absolute -inset-4 border border-dashed border-indigo-500/50 rounded-full z-0"
              />
              <Sparkles className="absolute top-0 right-0 text-yellow-400 animate-bounce z-20" size={24} />
            </div>

            <h3 className="text-2xl font-black text-white uppercase tracking-widest mb-2 flex items-center gap-2">
              Gia Sư AI <BrainCircuit size={20} className="text-indigo-400" />
            </h3>
            <p className="text-indigo-200/80 text-sm font-bold mb-8 text-center px-4">Đồng hành cùng bạn hiểu sâu mọi đáp án!</p>

            {/* Content Area */}
            <div className="w-full bg-slate-800/50 border border-slate-700 rounded-[2rem] p-6 min-h-[160px] flex items-center justify-center relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-50" />
              
              {loading ? (
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="animate-spin text-indigo-500 w-10 h-10" />
                  <p className="text-slate-400 font-medium animate-pulse text-sm">Gia sư đang tổng hợp kiến thức...</p>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-slate-300 text-base leading-relaxed w-full"
                >
                  <p className="whitespace-pre-wrap">{explanation}</p>
                </motion.div>
              )}
            </div>

            {!loading && (
              <button 
                onClick={onClose}
                className="w-full mt-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-black uppercase tracking-widest py-4 rounded-2xl shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 transition-all hover:-translate-y-1"
              >
                Đã hiểu, tiếp tục thôi!
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
