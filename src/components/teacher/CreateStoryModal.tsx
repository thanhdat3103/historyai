import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { X, Sparkles, Save } from 'lucide-react';
import Logo from '../../../HistoVerse.png';

type Props = {
  onClose: () => void;
  onSuccess: () => void;
};

export default function CreateStoryModal({ onClose, onSuccess }: Props) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('');
  const [slidesCount, setSlidesCount] = useState<number>(10);
  const [includeImages, setIncludeImages] = useState(true);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [extraDesc, setExtraDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiSummaryPrev, setAiSummaryPrev] = useState('');
  const [aiScriptPrev, setAiScriptPrev] = useState('');
  const [quizCount, setQuizCount] = useState<number>(5);
  const [genQuizzesLoading, setGenQuizzesLoading] = useState(false);
  const [quizzes, setQuizzes] = useState<Array<{ question: string; options: string[]; correct: number }>>([]);

  const handleUpload = async (file: File) => {
    if (!file) return;
    setError('');
    setAiGenerating(true);
    try {
      const data = await api.uploadDoc(file);
      if (!title) setTitle(data.title || file.name.replace(/\.[^.]+$/, ''));
      setContent(data.content || '');
      // Optionally prefill extra description
      if (!extraDesc && data.ai_summary) setExtraDesc(data.ai_summary);
      const out = await generateAIContent(data.content || '');
      setAiSummaryPrev(out.aiSummary);
      setAiScriptPrev(out.aiScript);
    } catch (err: any) {
      const msg = err?.message === 'AUTH_REQUIRED' ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại và thử lại.' : (err.message || 'Tải và phân tích tài liệu thất bại');
      setError(msg);
    } finally {
      setAiGenerating(false);
    }
  };

  const generateAIContent = async (source?: string) => {
    setAiGenerating(true);
    try {
      const src = (source ?? content ?? '').trim();
      if (!src) {
        return { aiSummary: '', aiScript: '' };
      }
      const basePrompt = `Bạn là giáo viên Lịch sử đang chuẩn bị bài cho HỌC SINH (${audience || 'phổ thông'}). CHỈ sử dụng THÔNG TIN TỪ "Nội dung nguồn" để viết TÓM TẮT 120-180 từ bằng tiếng Việt, văn phong thân thiện, dễ hiểu cho học sinh; tránh thuật ngữ khó, nếu buộc dùng thì giải thích ngắn gọn trong câu. Trình bày mạch lạc: bối cảnh → diễn biến chính → ý nghĩa/kết quả. KHÔNG thêm kiến thức ngoài nguồn.\n\nChủ đề: ${title}\nGhi chú của giáo viên: ${extraDesc || '(không)'}\n\nĐầu ra: chỉ văn bản tóm tắt (không tiêu đề, không gạch đầu dòng).`;
      const sum = await api.aiGenerate(basePrompt, src);
      const scriptPrompt = `Bạn là giáo viên dẫn chuyện cho HỌC SINH (${audience || 'phổ thông'}). CHỈ dựa vào "Nội dung nguồn" để viết KỊCH BẢN GIỌNG ĐỌC sinh động, tích cực, dễ tiếp thu. Chia thành CHÍNH XÁC ${slidesCount} PHẦN, nhãn 'PHẦN 1:' ... 'PHẦN ${slidesCount}:'. Mỗi phần 3-5 câu, giọng điệu gần gũi, có nhịp kể tự nhiên, khuyến khích tư duy bằng 1 câu hỏi ngắn (tùy chọn) nhưng không yêu cầu trả lời. Tránh kiến thức ngoài nguồn; nếu thuật ngữ khó xuất hiện, giải thích ngắn gọn trong ngoặc.\n\nChủ đề: ${title}\nGhi chú của giáo viên: ${extraDesc || '(không)'}\n\nYÊU CẦU NGHIÊM NGẶT: đúng ${slidesCount} phần; đầu ra bắt đầu bằng 'PHẦN 1:'; không dùng Markdown.`;
      const scr = await api.aiGenerate(scriptPrompt, src);
      return { aiSummary: sum.content || '', aiScript: scr.content || '' };
    } catch {
      const fallbackSummary = `${title} là một sự kiện quan trọng trong lịch sử Việt Nam.`;
      const src = (source ?? content ?? '');
      const fallbackScript = `Xin chào! Hôm nay chúng ta cùng tìm hiểu về ${title}. ${src.substring(0, 300)}...`;
      return { aiSummary: fallbackSummary, aiScript: fallbackScript };
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError('');
    setLoading(true);

    try {
      let aiSummary = aiSummaryPrev;
      let aiScript = aiScriptPrev;
      if (!aiSummary || !aiScript) {
        const gen = await generateAIContent();
        aiSummary = gen.aiSummary;
        aiScript = gen.aiScript;
      }
      const created = await api.createStory({
        title,
        content,
        audience,
        slides_count: slidesCount,
        include_images: includeImages,
        extra_description: extraDesc,
        ai_summary: aiSummary,
        ai_script: aiScript,
        status: 'draft',
        video_url: '',
        thumbnail_url: Logo,
        duration: 60
      });

      // Save generated quizzes if any
      try {
        if (created?.id && quizzes.length) {
          for (const q of quizzes) {
            const payload = {
              question: q.question,
              options: { A: q.options[0], B: q.options[1], C: q.options[2], D: q.options[3] },
              correct_answer: ['A','B','C','D'][q.correct] || 'A',
              explanation: '',
            };
            await api.createQuiz(created.id, payload);
          }
        }
      } catch {}

      onSuccess();
    } catch (err: any) {
      const msg = err?.message === 'AUTH_REQUIRED' ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại và thử lại.' : (err.message || 'Đã xảy ra lỗi');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-orange-500 px-6 py-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Tạo Bài Giảng</h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-white hover:bg-opacity-20 p-2 rounded-lg transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Chủ đề bài giảng
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent"
              placeholder="Ví dụ: Chiến thắng Điện Biên Phủ 1954"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Nhập chủ đề bài giảng</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nội dung cần ôn tập
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-4 py-3 border-2 border-red-400 bg-white rounded-lg focus:ring-2 focus:ring-red-300 focus:border-red-400 min-h-[200px]"
              placeholder="Nhập nội dung chi tiết. AI sẽ tạo kịch bản và slide phù hợp..."
              required
            />
            <p className="text-xs text-gray-500 mt-1">Viết chi tiết về sự kiện, bối cảnh lịch sử, ý nghĩa...</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Đối tượng học sinh</label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                placeholder="Ví dụ: Cấp THPT / 10-12"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Số lượng slide</label>
              <input
                type="number"
                min={1}
                max={50}
                value={slidesCount}
                onChange={(e) => setSlidesCount(parseInt(e.target.value || '0', 10) || 0)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" className="w-4 h-4" checked={includeImages} onChange={(e) => setIncludeImages(e.target.checked)} />
              + Hình ảnh
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Tải tài liệu</label>
            <div className="flex items-center gap-3">
              <input
                type="file"
                accept=".txt,.docx"
                onChange={async (e) => {
                  const f = e.target.files?.[0] || null;
                  setAttachment(f);
                  if (f) await handleUpload(f);
                }}
                className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100"
              />
              {attachment && (
                <button type="button" onClick={() => setAttachment(null)} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Xóa</button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Mô tả thêm</label>
            <textarea
              value={extraDesc}
              onChange={(e) => setExtraDesc(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent min-h-[120px]"
              placeholder="Ghi chú cho AI về yêu cầu thêm..."
            />
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-800">
                <p className="font-medium mb-1">AI sẽ tự động:</p>
                <ul className="list-disc list-inside space-y-1 text-blue-700">
                  <li>Tạo kịch bản giọng đọc tự nhiên</li>
                  <li>Tạo hình ảnh minh họa phù hợp</li>
                  <li>Tạo câu hỏi trắc nghiệm tự động</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 p-4 bg-white">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium text-gray-800">Xem trước nội dung AI</div>
              <button type="button" onClick={async () => { setAiGenerating(true); const g = await generateAIContent(content); setAiSummaryPrev(g.aiSummary); setAiScriptPrev(g.aiScript); setAiGenerating(false); }} className="text-xs px-3 py-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50" disabled={aiGenerating}>Tạo lại</button>
            </div>
            {aiGenerating ? (
              <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-blue-600 to-orange-500 animate-[progress_1.2s_ease_infinite]" style={{ width: '40%' }} />
                <style>{`@keyframes progress{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}`}</style>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="border rounded-lg p-3 bg-blue-50 border-blue-200">
                  <div className="font-medium text-blue-900 mb-1">Tóm tắt</div>
                  <textarea value={aiSummaryPrev} onChange={(e)=>setAiSummaryPrev(e.target.value)} className="w-full min-h-[120px] p-2 rounded border border-blue-200 bg-white/80" placeholder="Chưa có" />
                </div>
                <div className="border rounded-lg p-3 bg-orange-50 border-orange-200">
                  <div className="font-medium text-orange-900 mb-1">Kịch bản giọng đọc </div>
                  <textarea value={aiScriptPrev} onChange={(e)=>setAiScriptPrev(e.target.value)} className="w-full min-h-[200px] p-2 rounded border border-orange-200 bg-white/80" placeholder="Chưa có" />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-gray-200 p-4 bg-white">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-medium text-gray-800">Tạo câu hỏi trắc nghiệm</div>
              <div className="flex items-center gap-2">
                <input type="number" min={1} max={20} value={quizCount} onChange={(e)=>setQuizCount(parseInt(e.target.value||'1',10)||1)} className="w-20 px-2 py-1 border rounded" />
                <button type="button" disabled={genQuizzesLoading || !content} onClick={async ()=>{
                  setGenQuizzesLoading(true);
                  try {
                    const prompt = `Bạn đang tạo bài kiểm tra cho HỌC SINH (${audience || 'phổ thông'}). Chỉ sử dụng thông tin trong \"Nội dung nguồn\" để tạo ${quizCount} câu hỏi trắc nghiệm (4 lựa chọn A,B,C,D) bằng tiếng Việt về chủ đề: ${title}. Câu hỏi ngắn gọn, rõ ràng, phù hợp lứa tuổi; không ngoài phạm vi nguồn.\n\nĐịnh dạng JSON mảng, mỗi phần tử đúng mẫu:\n{ \"question\": \"...\", \"options\": [\"A\",\"B\",\"C\",\"D\"], \"correct\": 0-3 }`;
                    const res = await api.aiGenerate(prompt, content);
                    const txt = (res?.content||'').trim();
                    let arr: any = [];
                    try { arr = JSON.parse(txt); } catch { /* try to extract JSON */
                      const m = txt.match(/\[[\s\S]*\]/);
                      if (m) { try { arr = JSON.parse(m[0]); } catch {} }
                    }
                    if (Array.isArray(arr)) {
                      const norm = arr.map((q:any)=>({
                        question: String(q.question||'').trim(),
                        options: Array.isArray(q.options)? q.options.slice(0,4).map((x:any)=>String(x)): ["A","B","C","D"],
                        correct: Number.isFinite(q.correct)? q.correct: 0,
                      })).filter((q:any)=>q.question && q.options.length===4);
                      setQuizzes(norm);
                    }
                  } finally { setGenQuizzesLoading(false); }
                }} className="text-xs px-3 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50">Tạo câu hỏi</button>
              </div>
            </div>
            {quizzes.length>0 ? (
              <div className="space-y-3 text-sm">
                {quizzes.map((q,idx)=> (
                  <div key={idx} className="border rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-medium">Câu {idx+1}</div>
                      <div className="text-xs text-gray-500">Đáp án đúng: {['A','B','C','D'][q.correct]||'A'}</div>
                    </div>
                    <input value={q.question} onChange={(e)=>setQuizzes(prev=>{ const p=[...prev]; p[idx]={...p[idx], question:e.target.value}; return p;})} className="w-full px-2 py-1 border rounded mb-2" />
                    <div className="grid grid-cols-2 gap-2">
                      {q.options.map((opt,oi)=> (
                        <div key={oi} className="flex items-center gap-2">
                          <input value={opt} onChange={(e)=>setQuizzes(prev=>{ const p=[...prev]; const o=[...p[idx].options]; o[oi]=e.target.value; p[idx]={...p[idx], options:o}; return p;})} className="flex-1 px-2 py-1 border rounded" />
                          <label className="text-xs inline-flex items-center gap-1">
                            <input type="radio" name={`correct-${idx}`} checked={q.correct===oi} onChange={()=>setQuizzes(prev=>{ const p=[...prev]; p[idx]={...p[idx], correct:oi}; return p;})} />
                            Đúng
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-gray-500">Chưa có câu hỏi.</div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading || aiGenerating}
              className="flex-1 bg-gradient-to-r from-blue-600 to-orange-500 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-orange-600 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading || aiGenerating ? (
                <>
                  <Sparkles className="w-5 h-5 animate-spin" />
                  AI đang xử lý...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Tạo Bài Giảng 🚀
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

