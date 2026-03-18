import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  Upload, 
  Sparkles, 
  Trash2, 
  Edit3, 
  Save, 
  Plus, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import { db, auth } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Question } from '../types';
import Swal from 'sweetalert2';
import { executeWithFallback } from '../services/geminiService';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface AIQuestionGeneratorProps {
  onClose: () => void;
  onQuestionsSaved?: () => void;
  modelName?: string;
}

export default function AIQuestionGenerator({ onClose, onQuestionsSaved, modelName = "gemini-3-pro-preview" }: AIQuestionGeneratorProps) {
  const [inputText, setInputText] = useState('');
  const [questionFormat, setQuestionFormat] = useState<'multiple-choice' | 'true-false' | 'fill-in-the-blank' | 'short-answer' | 'geo-calculation'>('multiple-choice');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<Partial<Question>[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // ... [Code intentionally left unmodified for file handling] ...
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.name.split('.').pop()?.toLowerCase();

    try {
      if (fileType === 'txt') {
        const text = await file.text();
        setInputText(text);
      } else if (fileType === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        setInputText(result.value);
      } else if (fileType === 'pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }
        setInputText(fullText);
      } else {
        Swal.fire('Lỗi', 'Định dạng tệp không được hỗ trợ. Vui lòng sử dụng .txt, .docx hoặc .pdf', 'error');
      }
    } catch (error) {
      console.error('Error parsing file:', error);
      Swal.fire('Lỗi', 'Không thể đọc tệp này. Vui lòng thử lại hoặc dán văn bản trực tiếp.', 'error');
    }
  };

  const generateQuestions = async () => {
    if (!inputText.trim()) {
      Swal.fire('Thông báo', 'Vui lòng nhập hoặc tải lên nội dung văn bản.', 'info');
      return;
    }

    setIsGenerating(true);
    setApiError(null);
    try {
      const model = localStorage.getItem('gemini_preferred_model') || modelName;

      let formatInstructions = '';
      if (questionFormat === 'multiple-choice') {
        formatInstructions = `
          Tạo ra 5-10 câu hỏi trắc nghiệm về Địa lý.
          Mỗi câu hỏi phải có:
          1. Nội dung câu hỏi.
          2. 4 lựa chọn (A, B, C, D).
          3. Đáp án đúng (phải khớp chính xác với một trong các lựa chọn).
        `;
      } else if (questionFormat === 'true-false') {
        formatInstructions = `
          Tạo ra 5-10 câu hỏi Đúng/Sai về Địa lý.
          Mỗi câu hỏi phải có:
          1. Nội dung câu hỏi.
          2. 2 lựa chọn ("Đúng", "Sai").
          3. Đáp án đúng (phải là "Đúng" hoặc "Sai").
        `;
      } else if (questionFormat === 'fill-in-the-blank') {
        formatInstructions = `
          Tạo ra 5-10 câu hỏi điền vào chỗ trống về Địa lý.
          Mỗi câu hỏi phải có:
          1. Nội dung câu hỏi (có chứa chỗ trống dạng "____").
          2. Đáp án đúng (từ hoặc cụm từ cần điền).
          3. Mảng options để trống hoặc chứa các gợi ý nếu cần.
        `;
      } else if (questionFormat === 'short-answer') {
        formatInstructions = `
          Tạo ra 5-10 câu hỏi trả lời ngắn về Địa lý.
          Mỗi câu hỏi phải có:
          1. Nội dung câu hỏi yêu cầu trả lời bằng một từ hoặc cụm từ ngắn.
          2. Đáp án đúng (câu trả lời ngắn gọn, chính xác).
          3. Mảng options để trống.
        `;
      } else if (questionFormat === 'geo-calculation') {
        formatInstructions = `
          Tạo ra 5-10 câu hỏi bài tập tính toán đặc thù của môn Địa lý (ví dụ: tính mật độ dân số, tỉ suất gia tăng tự nhiên, GDP bình quân đầu người, tính giờ, tốc độ tăng trưởng, cơ cấu %).
          Mỗi câu hỏi phải có:
          1. Nội dung câu hỏi bao gồm các số liệu cần thiết để tính toán.
          2. Đáp án đúng (kết quả tính toán chính xác, kèm theo đơn vị nếu có).
          3. Mảng options để trống hoặc chứa các phương án nhiễu nếu muốn dạng trắc nghiệm tính toán (mặc định để trống cho dạng tự luận ngắn).
          4. Giải thích phải ghi rõ công thức và các bước tính toán.
        `;
      }

      const prompt = `
        Dựa trên nội dung văn bản sau đây, hãy ${formatInstructions}
        Yêu cầu chung cho mỗi câu hỏi:
        - Giải thích ngắn gọn tại sao đáp án đó đúng.
        - Độ khó (easy, medium, hard).

        Nội dung văn bản:
        ${inputText}

        Yêu cầu trả về định dạng JSON là một mảng các đối tượng có cấu trúc:
        [
          {
            "content": "Câu hỏi...",
            "options": ["Lựa chọn A", "Lựa chọn B", ...],
            "correctAnswer": "Đáp án...",
            "explanation": "Giải thích...",
            "difficulty": "easy"
          }
        ]
      `;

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
                options: { 
                  type: Type.ARRAY, 
                  items: { type: Type.STRING },
                  description: "Options for the question (can be empty for fill-in-the-blank)"
                },
                correctAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                difficulty: { 
                  type: Type.STRING,
                  enum: ["easy", "medium", "hard"]
                }
              },
              required: ["content", "options", "correctAnswer", "explanation", "difficulty"]
            }
          }
        }
      }, model);

      const result = JSON.parse(response.text || '[]');
      setGeneratedQuestions(result);
      
      if (result.length === 0) {
        setApiError('Không thể tạo câu hỏi từ nội dung này. Thử nội dung khác nhé!');
      }
    } catch (error: any) {
      console.error('AI Generation Error:', error);
      setApiError(error?.message || "Lỗi không hệ thống (Unkown Error)");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEditQuestion = (index: number, field: string, value: any) => {
    const updated = [...generatedQuestions];
    updated[index] = { ...updated[index], [field]: value };
    setGeneratedQuestions(updated);
  };

  const handleDeleteQuestion = (index: number) => {
    setGeneratedQuestions(generatedQuestions.filter((_, i) => i !== index));
  };

  const saveToBank = async () => {
    if (generatedQuestions.length === 0) return;

    setIsSaving(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('User not authenticated');

      const questionsCollection = collection(db, 'questions');
      
      const savePromises = generatedQuestions.map(q => {
        return addDoc(questionsCollection, {
          ...q,
          subjectId: 'geo_general', // Default or let user choose
          type: questionFormat,
          createdBy: user.uid,
          createdAt: new Date().toISOString()
        });
      });

      await Promise.all(savePromises);
      
      Swal.fire('Thành công', `Đã lưu ${generatedQuestions.length} câu hỏi vào ngân hàng!`, 'success');
      setGeneratedQuestions([]);
      setInputText('');
      if (onQuestionsSaved) onQuestionsSaved();
      onClose();
    } catch (error) {
      console.error('Error saving questions:', error);
      Swal.fire('Lỗi', 'Không thể lưu câu hỏi. Vui lòng thử lại.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl text-white">
              <Sparkles size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Trình tạo câu hỏi AI</h2>
              <p className="text-xs text-slate-500">Tự động tạo câu hỏi từ tài liệu của bạn</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-slate-200 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Input Section */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Nội dung nguồn & Định dạng</h3>
              <div className="flex flex-wrap gap-2">
                <select 
                  value={questionFormat}
                  onChange={(e) => setQuestionFormat(e.target.value as any)}
                  className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg outline-none border-none"
                >
                  <option value="multiple-choice">Trắc nghiệm (4 lựa chọn)</option>
                  <option value="true-false">Đúng / Sai</option>
                  <option value="fill-in-the-blank">Điền vào chỗ trống</option>
                  <option value="short-answer">Trả lời ngắn</option>
                  <option value="geo-calculation">Bài tập tính toán Địa lý</option>
                </select>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                  accept=".txt,.docx,.pdf"
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
                >
                  <Upload size={14} />
                  Tải tệp lên
                </button>
              </div>
            </div>
            
            <div className="relative">
              <textarea 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Dán nội dung bài học hoặc văn bản Địa lý vào đây..."
                className="w-full h-48 p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none resize-none text-sm leading-relaxed"
              />
              <div className="absolute bottom-4 right-4 text-[10px] text-slate-400 font-medium">
                {inputText.length} ký tự
              </div>
            </div>

            <button 
              onClick={generateQuestions}
              disabled={isGenerating || !inputText.trim()}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:shadow-none"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Đang phân tích và tạo câu hỏi...
                </>
              ) : (
                <>
                  <Sparkles size={20} />
                  Tạo câu hỏi bằng AI
                </>
              )}
            </button>
            {apiError && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl flex items-start gap-3 mt-4">
                <AlertCircle className="flex-shrink-0 mt-0.5" size={20} />
                <div>
                  <h4 className="font-bold text-sm uppercase tracking-widest mb-1 text-red-700">Đã dừng do lỗi</h4>
                  <p className="font-mono text-xs">{apiError}</p>
                </div>
              </div>
            )}
          </section>

          {/* Results Section */}
          <AnimatePresence>
            {generatedQuestions.length > 0 && (
              <motion.section 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
                    Câu hỏi đã tạo ({generatedQuestions.length})
                  </h3>
                  <p className="text-xs text-slate-400 italic">Vui lòng kiểm tra lại nội dung trước khi lưu</p>
                </div>

                <div className="space-y-4">
                  {generatedQuestions.map((q, idx) => (
                    <div 
                      key={idx}
                      className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-indigo-300 transition-all group"
                    >
                      {editingIndex === idx ? (
                        <div className="space-y-4">
                          <input 
                            type="text"
                            value={q.content}
                            onChange={(e) => handleEditQuestion(idx, 'content', e.target.value)}
                            className="w-full font-bold text-slate-900 border-b border-slate-200 pb-2 outline-none focus:border-indigo-500"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {q.options?.map((opt, optIdx) => (
                              <div key={optIdx} className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-400">{String.fromCharCode(65 + optIdx)}</span>
                                <input 
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const newOpts = [...(q.options || [])];
                                    newOpts[optIdx] = e.target.value;
                                    handleEditQuestion(idx, 'options', newOpts);
                                  }}
                                  className="flex-1 bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
                                />
                              </div>
                            ))}
                          </div>
                          <div className="flex gap-4">
                            <div className="flex-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Đáp án đúng</label>
                              {q.options && q.options.length > 0 ? (
                                <select 
                                  value={q.correctAnswer}
                                  onChange={(e) => handleEditQuestion(idx, 'correctAnswer', e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-sm outline-none"
                                >
                                  {q.options.map((opt, i) => (
                                    <option key={i} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              ) : (
                                <input 
                                  type="text"
                                  value={q.correctAnswer}
                                  onChange={(e) => handleEditQuestion(idx, 'correctAnswer', e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-sm outline-none"
                                />
                              )}
                            </div>
                            <div className="flex-1">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Độ khó</label>
                              <select 
                                value={q.difficulty}
                                onChange={(e) => handleEditQuestion(idx, 'difficulty', e.target.value)}
                                className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5 text-sm outline-none"
                              >
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                              </select>
                            </div>
                          </div>
                          <textarea 
                            value={q.explanation}
                            onChange={(e) => handleEditQuestion(idx, 'explanation', e.target.value)}
                            placeholder="Giải thích..."
                            className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 text-sm outline-none h-20"
                          />
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => setEditingIndex(null)}
                              className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-lg"
                            >
                              Xong
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex justify-between items-start mb-3">
                            <h4 className="font-bold text-slate-900 flex-1 pr-4">{idx + 1}. {q.content}</h4>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={() => setEditingIndex(idx)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              >
                                <Edit3 size={16} />
                              </button>
                              <button 
                                onClick={() => handleDeleteQuestion(idx)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                          {q.options && q.options.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
                              {q.options.map((opt, i) => (
                                <div 
                                  key={i} 
                                  className={`text-sm p-2 rounded-xl border ${opt === q.correctAnswer ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium' : 'bg-slate-50 border-slate-100 text-slate-600'}`}
                                >
                                  <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
                                  {opt}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm font-medium">
                              <span className="font-bold mr-2">Đáp án:</span> {q.correctAnswer}
                            </div>
                          )}
                          <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider">
                            <span className={`px-2 py-0.5 rounded ${q.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' : q.difficulty === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>
                              {q.difficulty}
                            </span>
                            <span className="text-slate-400">Giải thích có sẵn</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-6 border-t border-slate-100 flex gap-4">
                  <button 
                    onClick={() => setGeneratedQuestions([])}
                    className="flex-1 py-3 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    Hủy tất cả
                  </button>
                  <button 
                    onClick={saveToBank}
                    disabled={isSaving}
                    className="flex-[2] py-3 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 size={20} className="animate-spin" />
                        Đang lưu...
                      </>
                    ) : (
                      <>
                        <Save size={20} />
                        Lưu vào ngân hàng câu hỏi
                      </>
                    )}
                  </button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
