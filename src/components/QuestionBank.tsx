import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Filter, Edit3, Trash2, Download, Upload, 
  ChevronLeft, Loader2, Image as ImageIcon, Video, FileText,
  CheckCircle2, XCircle, HelpCircle, AlertTriangle, Sparkles, Database,
  FileCode, Clipboard
} from 'lucide-react';
import { 
  collection, query, where, getDocs, addDoc, updateDoc, 
  deleteDoc, doc, onSnapshot, orderBy 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Question } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import { GoogleGenAI, Type } from "@google/genai";

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface QuestionBankProps {
  onClose: () => void;
}

export default function QuestionBank({ onClose }: QuestionBankProps) {
  const { user } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [isEditing, setIsEditing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState<Partial<Question>>({
    content: '',
    type: 'multiple-choice',
    options: ['', '', '', ''],
    correctAnswer: '',
    difficulty: 'easy',
    subjectId: 'general',
    attachmentType: 'none'
  });

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'questions'), 
      where('createdBy', '==', user.uid),
      orderBy('content')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const qs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Question));
      setQuestions(qs);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa?',
      text: "Bạn không thể hoàn tác hành động này!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Xóa ngay',
      cancelButtonText: 'Hủy'
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, 'questions', id));
        Swal.fire('Đã xóa!', 'Câu hỏi đã được xóa khỏi ngân hàng.', 'success');
      } catch (error) {
        Swal.fire('Lỗi', 'Không thể xóa câu hỏi.', 'error');
      }
    }
  };

  const handleSave = async () => {
    if (!currentQuestion.content || !currentQuestion.correctAnswer) {
      Swal.fire('Lỗi', 'Vui lòng điền đầy đủ nội dung và đáp án đúng.', 'error');
      return;
    }

    if (currentQuestion.type === 'multiple-choice' && currentQuestion.options?.some(opt => !opt)) {
      Swal.fire('Lỗi', 'Vui lòng điền đầy đủ các phương án lựa chọn.', 'error');
      return;
    }

    try {
      const data = {
        ...currentQuestion,
        createdBy: user?.uid,
        updatedAt: new Date().toISOString()
      };

      if (currentQuestion.id) {
        await updateDoc(doc(db, 'questions', currentQuestion.id), data);
        Swal.fire('Thành công', 'Đã cập nhật câu hỏi.', 'success');
      } else {
        await addDoc(collection(db, 'questions'), data);
        Swal.fire('Thành công', 'Đã thêm câu hỏi mới.', 'success');
      }
      setIsEditing(false);
      setCurrentQuestion({
        content: '',
        type: 'multiple-choice',
        options: ['', '', '', ''],
        correctAnswer: '',
        difficulty: 'easy',
        subjectId: 'general',
        attachmentType: 'none'
      });
    } catch (error) {
      Swal.fire('Lỗi', 'Không thể lưu câu hỏi.', 'error');
    }
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(questions));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "question_bank.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleExportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(questions.map(q => ({
      'Nội dung': q.content,
      'Loại': q.type,
      'Lựa chọn A': q.options?.[0] || '',
      'Lựa chọn B': q.options?.[1] || '',
      'Lựa chọn C': q.options?.[2] || '',
      'Lựa chọn D': q.options?.[3] || '',
      'Đáp án đúng': q.correctAnswer,
      'Độ khó': q.difficulty,
      'Môn học': q.subjectId
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");
    XLSX.writeFile(workbook, "question_bank.xlsx");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const fileName = file.name.toLowerCase();
        if (fileName.endsWith('.json')) {
          const imported = JSON.parse(event.target?.result as string);
          if (Array.isArray(imported)) {
            for (const q of imported) {
              const { id, ...rest } = q;
              await addDoc(collection(db, 'questions'), { ...rest, createdBy: user?.uid });
            }
            Swal.fire('Thành công', `Đã nhập ${imported.length} câu hỏi từ JSON.`, 'success');
          }
        } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet);
          
          let count = 0;
          for (const row of jsonData as any[]) {
            const q: Partial<Question> = {
              content: row['Nội dung'],
              type: row['Loại'] || 'multiple-choice',
              correctAnswer: row['Đáp án đúng'],
              difficulty: row['Độ khó'] || 'easy',
              subjectId: row['Môn học'] || 'general',
              createdBy: user?.uid,
              createdAt: new Date().toISOString()
            };
            
            if (q.type === 'multiple-choice') {
              q.options = [
                row['Lựa chọn A'] || '',
                row['Lựa chọn B'] || '',
                row['Lựa chọn C'] || '',
                row['Lựa chọn D'] || ''
              ];
            }
            
            await addDoc(collection(db, 'questions'), q);
            count++;
          }
          Swal.fire('Thành công', `Đã nhập ${count} câu hỏi từ Excel.`, 'success');
        }
      } catch (error) {
        console.error("Import error:", error);
        Swal.fire('Lỗi', 'Định dạng file không hợp lệ hoặc có lỗi xảy ra.', 'error');
      }
    };

    if (file.name.toLowerCase().endsWith('.json')) {
      reader.readAsText(file);
    } else if (file.name.toLowerCase().endsWith('.docx')) {
      handleDocxImport(file);
    } else if (file.name.toLowerCase().endsWith('.pdf')) {
      handlePdfImport(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  };

  const handleDocxImport = async (file: File) => {
    setIsProcessing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      await processTextWithAI(result.value);
    } catch (error) {
      console.error("Docx import error:", error);
      Swal.fire('Lỗi', 'Không thể đọc file Word.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePdfImport = async (file: File) => {
    setIsProcessing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        fullText += pageText + '\n';
      }
      await processTextWithAI(fullText);
    } catch (error) {
      console.error("PDF import error:", error);
      Swal.fire('Lỗi', 'Không thể đọc file PDF.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const processTextWithAI = async (text: string) => {
    if (!text.trim()) return;
    
    const confirm = await Swal.fire({
      title: 'Xử lý bằng AI?',
      text: "Nội dung văn bản sẽ được AI phân tích để trích xuất câu hỏi.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Bắt đầu xử lý',
      cancelButtonText: 'Hủy'
    });

    if (!confirm.isConfirmed) return;

    setIsProcessing(true);
    try {
      const model = localStorage.getItem('gemini_preferred_model') || 'gemini-3-pro-preview';
      const prompt = `
        Phân tích nội dung sau và trích xuất tất cả các câu hỏi có thể.
        Yêu cầu trả về định dạng JSON là một mảng các đối tượng có cấu trúc:
        [
          {
            "content": "Câu hỏi...",
            "type": "multiple-choice" | "true-false" | "fill-in-the-blank" | "short-answer" | "geo-calculation",
            "options": ["Lựa chọn A", "Lựa chọn B", ...],
            "correctAnswer": "Đáp án...",
            "explanation": "Giải thích...",
            "difficulty": "easy" | "medium" | "hard",
            "subjectId": "general"
          }
        ]
        Nội dung: ${text}
      `;

      const { executeWithFallback } = await import('../services/geminiService');
      const response = await executeWithFallback({
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                content: { type: Type.STRING },
                type: { type: Type.STRING, enum: ["multiple-choice", "true-false", "fill-in-the-blank", "short-answer", "geo-calculation"] },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                difficulty: { type: Type.STRING, enum: ["easy", "medium", "hard"] },
                subjectId: { type: Type.STRING }
              },
              required: ["content", "type", "correctAnswer", "difficulty"]
            }
          }
        }
      }, model);

      const extractedQuestions = JSON.parse(response.text || '[]');
      if (extractedQuestions.length > 0) {
        for (const q of extractedQuestions) {
          await addDoc(collection(db, 'questions'), { ...q, createdBy: user?.uid, createdAt: new Date().toISOString() });
        }
        Swal.fire('Thành công', `Đã trích xuất và thêm ${extractedQuestions.length} câu hỏi.`, 'success');
      } else {
        Swal.fire('Thông báo', 'Không tìm thấy câu hỏi nào trong văn bản.', 'info');
      }
    } catch (error: any) {
      console.error("AI extraction error:", error);
      Swal.fire('Lỗi AI Dừng Hoạt Động', error?.message || 'Đã có lỗi xảy ra khi xử lý bằng AI.', 'error');
    } finally {
      setIsProcessing(false);
      setShowPasteModal(false);
      setPastedText('');
    }
  };

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = filterSubject === 'all' || q.subjectId === filterSubject;
    const matchesDifficulty = filterDifficulty === 'all' || q.difficulty === filterDifficulty;
    return matchesSearch && matchesSubject && matchesDifficulty;
  });

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-6xl h-[90vh] rounded-[2rem] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="p-8 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-4">
            <button 
              onClick={onClose}
              className="p-3 hover:bg-slate-100 rounded-2xl transition-colors text-slate-500"
            >
              <ChevronLeft size={24} />
            </button>
            <div>
              <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Ngân hàng câu hỏi</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Kho tri thức: <span className="text-blue-600">{questions.length} câu hỏi</span></p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 mr-4 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Phương thức tạo:</span>
              <div className="flex gap-1">
                <span className="bg-indigo-100 text-indigo-700 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1">
                  <Sparkles size={10} /> AI
                </span>
                <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1">
                  <Upload size={10} /> File
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input 
                type="file" 
                id="bulk-import-file"
                className="hidden" 
                accept=".xlsx,.xls,.docx,.pdf,.json"
                onChange={handleImport}
              />
              <button 
                onClick={() => document.getElementById('bulk-import-file')?.click()}
                className="bg-slate-100 text-slate-600 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-slate-200 transition-all"
              >
                <Upload size={18} /> Tải file lên
              </button>

              <div className="relative group">
                <button className="bg-slate-100 text-slate-600 px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-slate-200 transition-all">
                  <Filter size={18} /> Nhập khác
                </button>
                <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 hidden group-hover:block z-50 overflow-hidden">
                  <button 
                    onClick={() => setShowPasteModal(true)}
                    className="w-full flex items-center gap-2 px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <Clipboard size={16} className="text-indigo-600" />
                    <span className="text-xs font-bold text-slate-600">Dán nội dung văn bản</span>
                  </button>
                  <div className="px-4 py-2 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase border-t border-slate-100">
                    Định dạng hỗ trợ
                  </div>
                  <div className="px-4 py-2 text-[10px] text-slate-500 space-y-1">
                    <p>• Excel (.xlsx, .xls)</p>
                    <p>• Word (.docx)</p>
                    <p>• PDF (.pdf)</p>
                    <p>• JSON (.json)</p>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => {
                  setCurrentQuestion({
                    content: '',
                    type: 'multiple-choice',
                    options: ['', '', '', ''],
                    correctAnswer: '',
                    difficulty: 'easy',
                    subjectId: 'general',
                    attachmentType: 'none'
                  });
                  setIsEditing(true);
                }}
                className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest flex items-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all"
              >
                <Plus size={18} />
                Thêm mới
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="p-4 border-b border-slate-100 flex flex-wrap gap-4 items-center bg-white">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Tìm kiếm nội dung câu hỏi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter size={18} className="text-slate-400" />
                <select 
                  value={filterSubject}
                  onChange={(e) => setFilterSubject(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="all">Tất cả môn</option>
                  <option value="geo10">Địa lý 10</option>
                  <option value="geo11">Địa lý 11</option>
                  <option value="geo12">Địa lý 12</option>
                  <option value="general">Kiến thức chung</option>
                </select>
                <select 
                  value={filterDifficulty}
                  onChange={(e) => setFilterDifficulty(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="all">Tất cả độ khó</option>
                  <option value="easy">Dễ</option>
                  <option value="medium">Trung bình</option>
                  <option value="hard">Khó</option>
                </select>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="animate-spin mb-4" size={40} />
                  <p className="font-bold uppercase tracking-widest text-xs">Đang tải dữ liệu...</p>
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <HelpCircle size={64} className="mb-4 opacity-20" />
                  <p className="font-bold text-slate-500">Không tìm thấy câu hỏi nào</p>
                  <p className="text-sm">Hãy thử thay đổi bộ lọc hoặc thêm câu hỏi mới</p>
                </div>
              ) : (
                filteredQuestions.map((q) => (
                  <motion.div 
                    layout
                    key={q.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-md transition-all group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1 pr-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                            q.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' :
                            q.difficulty === 'medium' ? 'bg-amber-100 text-amber-700' :
                            'bg-rose-100 text-rose-700'
                          }`}>
                            {q.difficulty}
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                            {q.subjectId}
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                            {q.type}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-lg leading-snug">{q.content}</h4>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => {
                            setCurrentQuestion(q);
                            setIsEditing(true);
                          }}
                          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        >
                          <Edit3 size={18} />
                        </button>
                        <button 
                          onClick={() => q.id && handleDelete(q.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>

                    {q.options && q.options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, i) => (
                          <div 
                            key={i}
                            className={`flex items-center gap-3 p-3 rounded-xl border text-sm ${
                              opt === q.correctAnswer 
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-bold' 
                                : 'bg-slate-50 border-slate-100 text-slate-500'
                            }`}
                          >
                            <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${
                              opt === q.correctAnswer ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-400'
                            }`}>
                              {String.fromCharCode(65 + i)}
                            </div>
                            {opt}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm font-bold flex items-center gap-2">
                        <CheckCircle2 size={18} />
                        Đáp án: {q.correctAnswer}
                      </div>
                    )}
                  </motion.div>
                ))
              )}
            </div>
          </div>

          {/* Editor Sidebar */}
          <AnimatePresence>
            {isEditing && (
              <motion.div 
                initial={{ x: 400 }}
                animate={{ x: 0 }}
                exit={{ x: 400 }}
                className="w-96 border-l border-slate-100 bg-white p-6 overflow-y-auto shadow-2xl z-10"
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                    {currentQuestion.id ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}
                  </h3>
                  <button 
                    onClick={() => setIsEditing(false)}
                    className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400"
                  >
                    <XCircle size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Nội dung câu hỏi</label>
                    <textarea 
                      value={currentQuestion.content}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, content: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                      placeholder="Nhập nội dung câu hỏi..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Loại câu hỏi</label>
                      <select 
                        value={currentQuestion.type}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, type: e.target.value as any})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                      >
                        <option value="multiple-choice">Trắc nghiệm</option>
                        <option value="true-false">Đúng / Sai</option>
                        <option value="fill-in-the-blank">Điền từ</option>
                        <option value="text">Tự luận ngắn</option>
                        <option value="short-answer">Trả lời ngắn</option>
                        <option value="geo-calculation">Tính toán Địa lý</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Độ khó</label>
                      <select 
                        value={currentQuestion.difficulty}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, difficulty: e.target.value as any})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                      >
                        <option value="easy">Dễ</option>
                        <option value="medium">Trung bình</option>
                        <option value="hard">Khó</option>
                      </select>
                    </div>
                  </div>

                  {currentQuestion.type === 'multiple-choice' && (
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Các phương án</label>
                      {currentQuestion.options?.map((opt, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400">
                            {String.fromCharCode(65 + i)}
                          </div>
                          <input 
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...(currentQuestion.options || [])];
                              newOpts[i] = e.target.value;
                              setCurrentQuestion({...currentQuestion, options: newOpts});
                            }}
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder={`Phương án ${String.fromCharCode(65 + i)}`}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Đáp án đúng</label>
                    {currentQuestion.type === 'multiple-choice' ? (
                      <select 
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                      >
                        <option value="">Chọn đáp án đúng</option>
                        {currentQuestion.options?.map((opt, i) => (
                          <option key={i} value={opt}>{String.fromCharCode(65 + i)}. {opt}</option>
                        ))}
                      </select>
                    ) : currentQuestion.type === 'true-false' ? (
                      <select 
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                      >
                        <option value="">Chọn đáp án đúng</option>
                        <option value="Đúng">Đúng</option>
                        <option value="Sai">Sai</option>
                      </select>
                    ) : (
                      <input 
                        type="text"
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Nhập đáp án đúng..."
                      />
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Đính kèm (URL)</label>
                    <div className="flex gap-2 mb-2">
                      <button 
                        onClick={() => setCurrentQuestion({...currentQuestion, attachmentType: 'none'})}
                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase border ${currentQuestion.attachmentType === 'none' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-400 border-slate-200'}`}
                      >
                        Không
                      </button>
                      <button 
                        onClick={() => setCurrentQuestion({...currentQuestion, attachmentType: 'image'})}
                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase border ${currentQuestion.attachmentType === 'image' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-400 border-slate-200'}`}
                      >
                        Ảnh
                      </button>
                      <button 
                        onClick={() => setCurrentQuestion({...currentQuestion, attachmentType: 'video'})}
                        className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase border ${currentQuestion.attachmentType === 'video' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-400 border-slate-200'}`}
                      >
                        Video
                      </button>
                    </div>
                    {currentQuestion.attachmentType !== 'none' && (
                      <input 
                        type="text"
                        value={currentQuestion.attachmentUrl}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, attachmentUrl: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Dán URL ảnh/video vào đây..."
                      />
                    )}
                  </div>

                  <div className="pt-6">
                    <button 
                      onClick={handleSave}
                      className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20"
                    >
                      Lưu câu hỏi
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Paste Modal */}
          <AnimatePresence>
            {showPasteModal && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col"
                >
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Dán nội dung câu hỏi</h3>
                    <button onClick={() => setShowPasteModal(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                      <XCircle size={24} className="text-slate-400" />
                    </button>
                  </div>
                  <div className="p-6">
                    <textarea 
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="Dán nội dung văn bản chứa câu hỏi vào đây..."
                      className="w-full h-64 p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none resize-none text-sm"
                    />
                    <div className="mt-6 flex gap-4">
                      <button 
                        onClick={() => setShowPasteModal(false)}
                        className="flex-1 py-3 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Hủy
                      </button>
                      <button 
                        onClick={() => processTextWithAI(pastedText)}
                        disabled={!pastedText.trim() || isProcessing}
                        className="flex-[2] py-3 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
                        Phân tích bằng AI
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Processing Overlay */}
          {isProcessing && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[70] flex items-center justify-center">
              <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
                <Loader2 className="animate-spin text-blue-600" size={48} />
                <p className="font-black text-slate-900 uppercase tracking-widest text-sm">Đang xử lý dữ liệu...</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
