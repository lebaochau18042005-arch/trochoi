import { GoogleGenAI, Type } from "@google/genai";

const getClient = () => {
  const apiKey = localStorage.getItem('gemini_api_key') || process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({ apiKey });
};

const MODELS_FALLBACK_CHAIN = [
  "gemini-3-flash-preview",
  "gemini-3-pro-preview",
  "gemini-2.5-flash"
];

// Helper to execute generation with Fallback chain
export const executeWithFallback = async (generateInput: any, initialModelName: string) => {
  const client = getClient();
  
  // Arrange the models: first the requested one, then the rest of the fallback chain (excluding the requested one if it's already there)
  const modelsToTry = [initialModelName, ...MODELS_FALLBACK_CHAIN.filter(m => m !== initialModelName)];
  
  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await client.models.generateContent({
        ...generateInput,
        model: model
      });
      return response;
    } catch (error: any) {
      console.warn(`Model ${model} failed, attempting fallback...`, error);
      lastError = error;
    }
  }

  // If all failed, throw the last error to be caught by the component
  throw lastError;
};

export async function generateQuestionsFromText(text: string, modelName: string = "gemini-3-pro-preview"): Promise<any[]> {
  const prompt = `Dựa trên nội dung Địa lý sau, hãy tạo ra 5 câu hỏi trắc nghiệm (4 lựa chọn) phù hợp cho học sinh khối 10-12. 
  Nội dung: ${text}
  
  Yêu cầu trả về định dạng JSON là một mảng các đối tượng với các trường:
  - content: nội dung câu hỏi
  - options: mảng 4 lựa chọn
  - correctAnswer: đáp án đúng (phải là một trong 4 lựa chọn)
  - explanation: giải thích ngắn gọn
  - difficulty: easy, medium, hoặc hard`;

  try {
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
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING },
              difficulty: { type: Type.STRING }
            },
            required: ["content", "options", "correctAnswer", "difficulty"]
          }
        }
      }
    }, modelName);

    return JSON.parse(response.text || "[]");
  } catch (error: any) {
    console.error("Gemini All Models Error:", error);
    // Vercel UI: Ném lỗi nguyên văn ra ngoài để AIQuestionGenerator hiển thị màu đỏ
    throw new Error(error?.message || "Lỗi không xác định từ Gemini API");
  }
}

export async function analyzeResults(results: any, modelName: string = "gemini-3-pro-preview"): Promise<string> {
  const prompt = `Phân tích kết quả thi đấu Rung chuông vàng môn Địa lý sau và đưa ra nhận xét, gợi ý ôn tập cho học sinh:
  ${JSON.stringify(results)}
  
  Hãy viết bằng tiếng Việt, phong cách khích lệ.`;

  try {
    const response = await executeWithFallback({ contents: prompt }, modelName);
    return response.text || "Không có nhận xét nào.";
  } catch (error: any) {
    console.error("Gemini All Models Error:", error);
    return `Lỗi hệ thống AI: ${error?.message || "Lỗi phân tích"}`;
  }
}

export async function explainAnswer(question: string, studentAnswer: string, correctAnswer: string, modelName: string = "gemini-3-pro-preview"): Promise<string> {
  const isCorrect = studentAnswer === correctAnswer;
  const prompt = `Trò chơi Rung Chuông Vàng môn Địa Lý. 
Câu hỏi là: "${question}"
Học sinh chọn: "${studentAnswer}"
Đáp án đúng là: "${correctAnswer}"

Tình trạng: Học sinh chọn ${isCorrect ? 'ĐÚNG' : 'SAI'} đáp án.

Hãy đóng vai là một Gia sư AI vui vẻ, tận tâm và uyên bác. Hãy giải thích ngắn gọn (dưới 150 chữ) mở rộng kiến thức tại sao "${correctAnswer}" là đáp án đúng.
${!isCorrect ? `Đồng thời, giải thích tại sao đáp án "${studentAnswer}" mà học sinh chọn lại chưa đúng.` : `Hãy khen ngợi học sinh vì đã chọn chính xác!`}
Dùng phong cách khích lệ, thân thiện, xưng hô "tôi" và "bạn", luôn dùng các emoji sinh động. Không mắng mỏ học sinh!`;

  try {
    const response = await executeWithFallback({ contents: prompt }, modelName);
    return response.text || "Rất tiếc, AI không thể giải thích vào lúc này. Hãy hỏi lại thầy cô nhé, đừng nản lòng!";
  } catch (error: any) {
    console.error("Gemini Explain Error:", error);
    return `Gia sư AI đang nghỉ giải lao một chút 😅. (Lỗi API: ${error?.message || "Không xác định"})`;
  }
}
