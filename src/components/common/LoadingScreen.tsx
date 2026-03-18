import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export const LoadingScreen = () => (
  <div className="fixed inset-0 bg-slate-50 flex flex-col items-center justify-center z-50">
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      className="mb-4"
    >
      <Loader2 size={48} className="text-blue-600" />
    </motion.div>
    <p className="text-slate-600 font-medium animate-pulse">Đang tải ứng dụng...</p>
  </div>
);
