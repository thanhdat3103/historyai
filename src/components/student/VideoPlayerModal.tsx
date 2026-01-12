import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { HistoryStory, Quiz } from '../../lib/supabase';
import { api } from '../../lib/api';
import { X, CheckCircle, XCircle } from 'lucide-react';

type Props = {
  story: HistoryStory;
  onClose: () => void;
  onComplete: () => void;
};

export default function VideoPlayerModal({ story, onClose, onComplete }: Props) {
  const { user } = useAuth();
  const [step, setStep] = useState<'video' | 'quiz'>('video');
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [currentQuiz, setCurrentQuiz] = useState(0);
  const [answers, setAnswers] = useState<{ [key: string]: string }>({});
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  // Slides and AI actions
  const [slides, setSlides] = useState<string[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<Record<number, string>>({});

  const buildSlides = () => {
    const base = (story.ai_script || story.content || '').trim();
    if (!base) {
      setSlides([]);
      return;
    }
    let parts = base.split(/\n\n+/).filter(Boolean);
    if (parts.length < 2) {
      const sentences = base.split(/(?<=[.!?])\s+/).filter(Boolean);
      const target = Math.min(12, Math.max(4, Math.ceil(sentences.length / 3)));
      const per = Math.max(1, Math.ceil(sentences.length / target));
      const grouped: string[] = [];
      for (let i = 0; i < sentences.length; i += per) {
        grouped.push(sentences.slice(i, i + per).join(' '));
      }
      parts = grouped;
    }
    setSlides(parts);
    setCurrentSlide(0);
  };

  const prevSlide = () => setCurrentSlide((s) => Math.max(0, s - 1));
  const nextSlide = () => setCurrentSlide((s) => Math.min(slides.length - 1, s + 1));

  const runAI = async (type: 'explain' | 'quiz' | 'discussion') => {
    setAiLoading(true);
    const text = slides[currentSlide] || '';
    let out = '';
    if (type === 'explain') {
      out = `Giải thích thêm: ${text}\n\nÝ nghĩa: ... Bối cảnh: ... Ví dụ minh họa: ...`;
    } else if (type === 'quiz') {
      out = `Câu hỏi gợi ý:\n- Câu 1: ...?\n- Câu 2: ...?\nĐáp án tham khảo: ...`;
    } else {
      out = `Câu hỏi thảo luận:\n- Theo bạn, ...?\n- Nếu đặt trong bối cảnh hiện nay, ...?`;
    }
    await new Promise((r) => setTimeout(r, 700));
    setAiResponse((prev) => ({ ...prev, [currentSlide]: out }));
    setAiLoading(false);
  };

  useEffect(() => {
    loadQuizzes();
    markAsWatched();
    buildSlides();
  }, []);

  const markAsWatched = async () => {
    if (!user) return;
    try {
      await api.upsertProgress({
        story_id: story.id,
        watched: true,
        quiz_score: 0,
        quiz_answers: [],
        completed_at: null
      });
    } catch {}
  };

  const loadQuizzes = async () => {
    try {
      const data = await api.listQuizzes(story.id);
      if (data && data.length > 0) {
        setQuizzes(data);
      } else {
        generateSampleQuizzes();
      }
    } catch {
      generateSampleQuizzes();
    }
  };

  const generateSampleQuizzes = () => {
    const sampleQuizzes: Quiz[] = [
      {
        id: '1',
        story_id: story.id,
        question: `Sự kiện "${story.title}" diễn ra vào thời gian nào?`,
        options: {
          A: 'Thế kỷ 19',
          B: 'Thế kỷ 20',
          C: 'Thế kỷ 21',
          D: 'Thời kỳ cổ đại'
        },
        correct_answer: 'B',
        explanation: 'Đây là câu hỏi mẫu về thời gian diễn ra sự kiện.',
        order_index: 0,
        created_at: new Date().toISOString()
      },
      {
        id: '2',
        story_id: story.id,
        question: `Ý nghĩa lịch sử của sự kiện "${story.title}" là gì?`,
        options: {
          A: 'Không có ý nghĩa đặc biệt',
          B: 'Đánh dấu bước ngoặt quan trọng',
          C: 'Chỉ là sự kiện thông thường',
          D: 'Không rõ'
        },
        correct_answer: 'B',
        explanation: 'Sự kiện này có ý nghĩa quan trọng trong lịch sử dân tộc.',
        order_index: 1,
        created_at: new Date().toISOString()
      },
      {
        id: '3',
        story_id: story.id,
        question: 'Ai là nhân vật chính trong sự kiện này?',
        options: {
          A: 'Các anh hùng dân tộc',
          B: 'Người dân thường',
          C: 'Lãnh đạo đất nước',
          D: 'Tất cả đáp án trên'
        },
        correct_answer: 'D',
        explanation: 'Sự kiện lịch sử là kết quả của nhiều người cùng nỗ lực.',
        order_index: 2,
        created_at: new Date().toISOString()
      }
    ];
    setQuizzes(sampleQuizzes);
  };

  const handleStartQuiz = async () => {
    setStep('quiz');
    try {
      await api.viewStory(story.id);
    } catch {}
  };

  const handleAnswer = (quizId: string, answer: string) => {
    setAnswers({ ...answers, [quizId]: answer });
  };

  const handleNext = () => {
    if (currentQuiz < quizzes.length - 1) {
      setCurrentQuiz(currentQuiz + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    setLoading(true);

    let correctCount = 0;
    quizzes.forEach(quiz => {
      if (answers[quiz.id] === quiz.correct_answer) {
        correctCount++;
      }
    });

    const finalScore = Math.round((correctCount / quizzes.length) * 100);
    setScore(finalScore);
    setShowResults(true);

    if (user) {
      await api.upsertProgress({
        story_id: story.id,
        watched: true,
        quiz_score: finalScore,
        quiz_answers: answers,
        completed_at: new Date().toISOString()
      });
    }

    setLoading(false);
  };

  const quiz = quizzes[currentQuiz];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-orange-500 px-6 py-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">{story.title}</h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-white hover:bg-opacity-20 p-2 rounded-lg transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {step === 'video' && (
          <div className="p-6">
            <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden mb-6">
              {story.video_url && /\.mp4($|\?)/i.test(story.video_url) ? (
                <video className="w-full h-full" controls src={story.video_url} />
              ) : (
                <iframe
                  src={story.video_url}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4 flex items-center justify-between">
              <div className="text-sm text-gray-800">Trình chiếu bài giảng</div>
              <div className="text-xs text-gray-600">Slide {slides.length ? currentSlide + 1 : 0} / {slides.length || 0}</div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4 min-h-[160px]">
              <div className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                {slides[currentSlide] || 'Chưa có nội dung.'}
              </div>
            </div>

            <div className="flex items-center justify-between mb-6">
              <button
                onClick={prevSlide}
                disabled={currentSlide === 0}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-orange-500 text-white hover:from-blue-700 hover:to-orange-600 disabled:opacity-50"
              >
                Trước
              </button>
              <div className="text-sm text-gray-600">{slides.length ? `Slide ${currentSlide + 1}/${slides.length}` : '0/0'}</div>
              <button
                onClick={nextSlide}
                disabled={currentSlide >= slides.length - 1}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-orange-500 text-white hover:from-blue-700 hover:to-orange-600 disabled:opacity-50"
              >
                Sau
              </button>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 mb-2">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => runAI('explain')} disabled={aiLoading} className="px-3 py-2 rounded-full border border-orange-300 bg-orange-50 text-orange-700 text-sm hover:bg-orange-100 disabled:opacity-50">✨ Giải thích thêm</button>
                <button onClick={() => runAI('quiz')} disabled={aiLoading} className="px-3 py-2 rounded-full border border-orange-300 bg-orange-50 text-orange-700 text-sm hover:bg-orange-100 disabled:opacity-50">✨ Tạo câu hỏi</button>
                <button onClick={() => runAI('discussion')} disabled={aiLoading} className="px-3 py-2 rounded-full border border-orange-300 bg-orange-50 text-orange-700 text-sm hover:bg-orange-100 disabled:opacity-50">✨ Câu hỏi thảo luận</button>
              </div>
              <div className="mt-3 text-sm text-gray-800 whitespace-pre-wrap min-h-[64px] border border-dashed border-orange-200 rounded-lg p-3 bg-white">
                {aiLoading ? 'AI đang phản hồi...' : (aiResponse[currentSlide] || 'Phản hồi AI sẽ hiển thị tại đây.')}
              </div>
            </div>

            <button
              onClick={handleStartQuiz}
              disabled={quizzes.length === 0}
              className="w-full bg-gradient-to-r from-blue-600 to-orange-500 text-white py-4 rounded-lg font-medium hover:from-blue-700 hover:to-orange-600 transition disabled:opacity-50"
            >
              {quizzes.length > 0 ? 'Làm bài kiểm tra' : 'Chưa có câu hỏi'}
            </button>
          </div>
        )}

        {step === 'quiz' && !showResults && quiz && (
          <div className="p-6">
            <div className="mb-6">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-medium text-gray-500">
                  Câu {currentQuiz + 1} / {quizzes.length}
                </span>
                <div className="flex gap-2">
                  {quizzes.map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx === currentQuiz
                          ? 'bg-blue-600'
                          : answers[quizzes[idx].id]
                          ? 'bg-green-500'
                          : 'bg-gray-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <h3 className="text-xl font-semibold text-gray-900 mb-6">
                {quiz.question}
              </h3>

              <div className="space-y-3">
                {Object.entries(quiz.options).map(([key, value]) => (
                  <button
                    key={key}
                    onClick={() => handleAnswer(quiz.id, key)}
                    className={`w-full text-left p-4 rounded-lg border-2 transition ${
                      answers[quiz.id] === key
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <span className="font-medium">{key}.</span> {value}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleNext}
              disabled={!answers[quiz.id] || loading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {currentQuiz < quizzes.length - 1 ? 'Câu tiếp theo' : 'Nộp bài'}
            </button>
          </div>
        )}

        {showResults && (
          <div className="p-6">
            <div className="text-center mb-8">
              <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 ${
                score >= 70 ? 'bg-green-100' : 'bg-orange-100'
              }`}>
                {score >= 70 ? (
                  <CheckCircle className="w-10 h-10 text-green-600" />
                ) : (
                  <XCircle className="w-10 h-10 text-orange-600" />
                )}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Điểm của bạn: {score}/100
              </h3>
              <p className="text-gray-600">
                {score >= 70 ? 'Chúc mừng! Bạn đã nắm vững kiến thức!' : 'Hãy cố gắng hơn lần sau!'}
              </p>
            </div>

            <div className="space-y-4 mb-6">
              {quizzes.map((q, idx) => {
                const userAnswer = answers[q.id];
                const isCorrect = userAnswer === q.correct_answer;
                return (
                  <div key={q.id} className={`p-4 rounded-lg border-2 ${
                    isCorrect ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                  }`}>
                    <div className="flex items-start gap-3">
                      {isCorrect ? (
                        <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 mb-1">
                          Câu {idx + 1}: {q.question}
                        </p>
                        <p className="text-sm text-gray-600">
                          Đáp án của bạn: <span className="font-medium">{userAnswer}</span>
                          {!isCorrect && (
                            <> • Đáp án đúng: <span className="font-medium text-green-600">{q.correct_answer}</span></>
                          )}
                        </p>
                        {q.explanation && (
                          <p className="text-sm text-gray-600 mt-1 italic">{q.explanation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={onComplete}
              className="w-full bg-gradient-to-r from-blue-600 to-orange-500 text-white py-3 rounded-lg font-medium hover:from-blue-700 hover:to-orange-600 transition"
            >
              Hoàn thành
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
