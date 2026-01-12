import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Pause, Play, Download, RotateCcw, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { HistoryStory } from '../../lib/supabase';
import { api } from '../../lib/api';
import Logo from '../../../HistoVerse.png';

type Props = {
  story: HistoryStory;
  onClose: () => void;
};

export default function StoryPlayerModal({ story, onClose }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [loadingTTS, setLoadingTTS] = useState<boolean>(true);
  const [playing, setPlaying] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [error, setError] = useState<string>('');
  type Section = { title: string; body: string };
  const [slides, setSlides] = useState<Section[]>([]);
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [ttsCache, setTtsCache] = useState<Record<number, string>>({});
  const [imgCache, setImgCache] = useState<Record<number, string>>({});
  const [imgUrl, setImgUrl] = useState<string>(Logo as unknown as string);
  const [imgLoading, setImgLoading] = useState<boolean>(false);
  const [ttsListUrls, setTtsListUrls] = useState<string[]>([]);
  const [asyncUrls, setAsyncUrls] = useState<Record<number, string>>({});
  const [quizMode, setQuizMode] = useState<boolean>(false);
  const [quizItems, setQuizItems] = useState<any[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [saving, setSaving] = useState<boolean>(false);
  const [score, setScore] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [pendingTTS, setPendingTTS] = useState<boolean>(false);

  const text = useMemo(() => {
    const t = (story.ai_script || story.content || '').trim();
    return t || 'Chưa có nội dung cho câu chuyện.';
  }, [story]);

  // Build slides according to slides_count; prefer explicit sections 'PHẦN X:'
  useEffect(() => {
    const build = () => {
      const content = text;
      const desired = story.slides_count ? Math.max(1, story.slides_count) : 0;

      // Helper: parse labeled sections "PHẦN X:" robustly (regardless of newlines)
      const parseLabeled = (txt: string): Section[] => {
        const tokens = txt.split(/(PHẦN\s*\d+\s*:)/gi).filter(Boolean);
        const out: Section[] = [];
        for (let i = 0; i < tokens.length; i++) {
          const tok = tokens[i];
          if (/^PHẦN\s*\d+\s*:/i.test(tok)) {
            const title = tok.trim().replace(/\s+/g, ' ');
            const body = (tokens[i + 1] || '').trim();
            out.push({ title, body });
            i++;
          }
        }
        return out;
      };

      // If slides_count specified, try to map exactly one labeled section per slide
      if (desired > 0) {
        let sections = parseLabeled(content);
        if (sections.length > 0) {
          // Enforce desired count without merging multiple sections into one slide
          if (sections.length > desired) sections = sections.slice(0, desired);
          while (sections.length < desired) sections.push({ title: `PHẦN ${sections.length + 1}:`, body: '' });
          setSlides(sections);
          setCurrentSlide(0);
          setTtsCache({});
          return;
        }
        // No labeled sections → fallback to sentence grouping
        const sentences = content.split(/(?<=[.!?…])\s+/).filter(Boolean);
        const per = Math.max(1, Math.ceil(sentences.length / desired));
        const groups: Section[] = [];
        for (let i = 0; i < sentences.length; i += per) {
          const body = sentences.slice(i, i + per).join(' ');
          groups.push({ title: `PHẦN ${groups.length + 1}:`, body });
        }
        while (groups.length < desired) groups.push({ title: `PHẦN ${groups.length + 1}:`, body: '' });
        if (groups.length > desired) groups.length = desired;
        setSlides(groups);
        setCurrentSlide(0);
        setTtsCache({});
        return;
      }

      // Otherwise (no slides_count), prefer labeled sections; fallback to default 5
      const target = 5;
      const parts = content.split(/\n+/).join('\n');
      const tokens = parts.split(/(PHẦN\s*\d+\s*:)/gi).filter(Boolean);
      const labeled: Section[] = [];
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (/^PHẦN\s*\d+\s*:/i.test(tok)) {
          const title = tok.trim().replace(/\s+/g, ' ');
          const body = (tokens[i + 1] || '').trim();
          labeled.push({ title, body });
          i++;
        }
      }
      let sections: Section[] = labeled;
      if (sections.length === 0) {
        const sentences = content.split(/(?<=[.!?…])\s+/).filter(Boolean);
        const per = Math.max(1, Math.ceil(sentences.length / target));
        const groups: Section[] = [];
        for (let i = 0; i < sentences.length; i += per) {
          const body = sentences.slice(i, i + per).join(' ');
          groups.push({ title: `PHẦN ${groups.length + 1}:`, body });
        }
        sections = groups;
      }
      setSlides(sections);
      setCurrentSlide(0);
      setTtsCache({});
    };
    build();
  }, [text, story.slides_count]);

  // Load precached TTS list if available
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await api.ttsList(story.id);
        if (!mounted) return;
        const urls: string[] = Array.isArray(data?.audio_urls) ? data.audio_urls : [];
        setTtsListUrls(urls.map(u => api.apiUrl(u)));
      } catch {}
    })();
    return () => { mounted = false; };
  }, [story.id]);

  // When switching to a different story, clear audio-related caches immediately
  useEffect(() => {
    setTtsListUrls([]);
    setTtsCache({});
    setAsyncUrls({});
    setAudioUrl('');
    setPlaying(false);
    setProgress(0);
    setDuration(0);
    setError('');
    setPendingTTS(false);
  }, [story.id]);

  // Load TTS for current slide with caching
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!slides.length) return;
      // prefer precached audio if available
      if (ttsListUrls[currentSlide]) {
        setAudioUrl(ttsListUrls[currentSlide]);
        setLoadingTTS(false);
        setPendingTTS(false);
        return;
      }
      const cached = ttsCache[currentSlide];
      if (cached) {
        setAudioUrl(cached);
        setLoadingTTS(false);
        setPendingTTS(false);
        return;
      }
      try {
        setLoadingTTS(true);
        const data = await api.tts(
          slides[currentSlide]?.body || (text || ''),
          'hn-quynhanh',
          '1',
          { story_id: story.id, slide_index: currentSlide + 1 }
        );
        if (!mounted) return;
        if (data.audio_url) {
          const url = api.apiUrl(data.audio_url);
          setAudioUrl(url);
          setTtsCache(prev => ({ ...prev, [currentSlide]: url }));
          // Also record into deterministic list so future loads reuse it
          setTtsListUrls(prev => {
            const next = [...prev];
            next[currentSlide] = url;
            return next;
          });
          setPendingTTS(false);
        } else if (data.async_url) {
          // Provider is still building the file; store async url for reload polling
          setAsyncUrls(prev => ({ ...prev, [currentSlide]: data.async_url }));
          setPendingTTS(true);
        }
      } catch (e: any) {
        const msg = String(e?.message || '');
        // Nếu backend báo file async chưa sẵn sàng, không show lỗi đỏ; hiển thị gợi ý reload
        if (msg.includes('TTS async file not ready')) {
          setPendingTTS(true);
          setError('');
        } else {
          setError(msg || 'Không tạo được giọng đọc');
        }
      } finally {
        if (mounted) setLoadingTTS(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [currentSlide, slides, ttsListUrls]);

  const reloadCurrent = async () => {
    // Làm mới danh sách file cache và thử lại tải âm thanh của slide hiện tại
    setError('');
    setPendingTTS(false);
    setLoadingTTS(true);
    try {
      // 1) Nếu có async URL cho slide hiện tại, ưu tiên kiểm tra trực tiếp link đó
      const aurl = asyncUrls[currentSlide];
      if (aurl) {
        try {
          const resp = await fetch(aurl + (aurl.includes('?') ? '&' : '?') + 't=' + Date.now(), { method: 'GET' });
          const ct = (resp.headers.get('content-type') || '').toLowerCase();
          if (resp.ok && (ct.startsWith('audio') || ct === 'application/octet-stream')) {
            const url = aurl; // dùng link async trực tiếp
            setAudioUrl(url);
            setTtsCache(prev => ({ ...prev, [currentSlide]: url }));
            setTtsListUrls(prev => { const next=[...prev]; next[currentSlide]=url; return next; });
            return;
          }
        } catch {}
        // Không sẵn sàng: gọi lại API TTS để tái tạo
        try {
          await api.tts(
            slides[currentSlide]?.body || (text || ''),
            'hn-quynhanh',
            '1',
            { story_id: story.id, slide_index: currentSlide + 1 }
          );
          // không cần chờ; sau đó sẽ làm mới danh sách trong bước tiếp theo
          setPendingTTS(true);
        } catch {}
      }

      // 2) Làm mới danh sách file cache từ server
      const data = await api.ttsList(story.id);
      const urls: string[] = Array.isArray(data?.audio_urls) ? data.audio_urls : [];
      setTtsListUrls(urls.map(u => api.apiUrl(u)));
      // Xóa cache slide hiện tại để buộc gọi lại
      setTtsCache(prev => { const p = { ...prev }; delete p[currentSlide]; return p; });
    } catch {
      // ignore
    } finally {
      setLoadingTTS(false);
    }
  };

  // Keep thumbnail or last generated image; auto-generate when slide changes and not cached
  useEffect(() => {
    if (!slides.length) { setImgUrl(Logo as unknown as string); return; }
    const cached = imgCache[currentSlide];
    if (cached) {
      setImgUrl(api.apiUrl(cached));
      return;
    }
    setImgUrl(Logo as unknown as string);
    // trigger generation automatically if not cached
    (async () => {
      if (imgLoading) return;
      await generateImage();
    })();
  }, [currentSlide, slides, imgCache]);

  const generateImage = async () => {
    if (!slides.length) return;
    if (imgLoading) return;
    setImgLoading(true);
    try {
      const part = slides[currentSlide]?.body || text || story.title;
      const prompt = `Minh hoạ hoạt hình/hình vẽ cho BÀI HỌC LỊCH SỬ dành cho học sinh. Chủ đề: ${story.title}. Nội dung phần: ${part}. Phong cách: cartoon, educational illustration, sáng rõ, màu hài hoà, nền gọn gàng, tỉ lệ 16:9. KHÔNG có chữ trong ảnh: no text, no captions, no letters, no typography, no watermark, no logo, no UI, no titles.`;
      const data = await api.imageGenerate({ prompt, story_id: story.id, slide_index: currentSlide + 1, size: '1280x720' });
      const url = api.apiUrl(data.url);
      setImgUrl(url);
      setImgCache(prev => ({ ...prev, [currentSlide]: data.url }));
    } catch {
      // keep thumbnail on error
    } finally {
      setImgLoading(false);
    }
  };

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play(); else a.pause();
  };

  const onTime = () => {
    const a = audioRef.current; if (!a) return;
    setProgress(a.currentTime);
  };
  const onLoaded = () => {
    const a = audioRef.current; if (!a) return;
    setDuration(a.duration || 0);
  };
  const onPlay = () => setPlaying(true);
  const onPause = () => setPlaying(false);

  const seek = (val: number) => {
    const a = audioRef.current; if (!a) return;
    a.currentTime = val;
  };

  const formatted = (s: number) => {
    if (!isFinite(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  const reset = () => {
    const a = audioRef.current; if (!a) return;
    a.currentTime = 0; a.pause();
  };

  const prevSlide = () => {
    setCurrentSlide((s) => Math.max(0, s - 1));
    reset();
  };
  const nextSlide = () => {
    setCurrentSlide((s) => Math.min(slides.length - 1, s + 1));
    reset();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-orange-500 px-6 py-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">{story.title}</h2>
          <button onClick={onClose} className="text-white hover:bg-white hover:bg-opacity-20 p-2 rounded-lg transition">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="relative bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
              <img src={imgUrl} alt="Story" className="w-full h-full object-contain bg-white" />
              <div className="absolute inset-0 pointer-events-none" />
              {imgLoading && (
                <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin"></div>
                    <div className="text-sm text-emerald-700">Đang tạo ảnh minh hoạ...</div>
                  </div>
                </div>
              )}
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2 text-xs text-gray-600">
                <span>Trình chiếu bài giảng</span>
                <span>Slide {slides.length ? currentSlide + 1 : 0} / {slides.length || 0}</span>
              </div>
              <div className="text-gray-800 whitespace-pre-wrap leading-relaxed min-h-[200px]">
                <div className="font-semibold mb-1">{slides[currentSlide]?.title || `PHẦN ${currentSlide + 1}:`}</div>
                <div>{slides[currentSlide]?.body || 'Chưa có nội dung.'}</div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <button onClick={prevSlide} disabled={currentSlide === 0} className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 disabled:opacity-50 flex items-center gap-1"><ChevronLeft className="w-4 h-4"/>Trước</button>
                {currentSlide < slides.length - 1 ? (
                  <button onClick={nextSlide} className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 disabled:opacity-50 flex items-center gap-1">Sau<ChevronRight className="w-4 h-4"/></button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button onClick={async ()=>{
                      // try load quizzes
                      try { const list = await api.listQuizzes(story.id); setQuizItems(list||[]); setAnswers((list||[]).map(()=>-1)); setQuizMode(true); }
                      catch { setQuizItems([]); setQuizMode(true); }
                    }} className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">Làm bài tập</button>
                    <button onClick={async ()=>{
                      setSaving(true);
                      try { await api.upsertProgress({ story_id: story.id, watched: true }); }
                      finally { setSaving(false); onClose(); }
                    }} className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700">Hoàn thành</button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-4">
            {error && (
              <div className="text-red-600 text-sm mb-2">{error}</div>
            )}
            <div className="flex items-center gap-3">
              <button onClick={toggle} disabled={loadingTTS || !audioUrl} className="p-3 rounded-lg text-white bg-gradient-to-r from-blue-600 to-orange-500 disabled:opacity-50">
                {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
              <button onClick={() => { reset(); reloadCurrent(); }} className="p-3 rounded-lg border border-gray-300 hover:bg-white" title="Tải lại (Reload)">
                <RotateCcw className="w-5 h-5" />
              </button>
              <div className="flex-1 flex items-center gap-2">
                <span className="text-xs text-gray-600 w-10 text-right">{formatted(progress)}</span>
                <input type="range" min={0} max={Math.max(1, Math.floor(duration))} value={Math.floor(progress)} onChange={(e) => seek(parseInt(e.target.value, 10))} className="w-full" />
                <span className="text-xs text-gray-600 w-10">{formatted(duration)}</span>
              </div>
              {audioUrl && (
                <a href={audioUrl} download className="p-3 rounded-lg border border-gray-300 hover:bg-white" title="Tải MP3">
                  <Download className="w-5 h-5" />
                </a>
              )}
            </div>
            <audio ref={audioRef} src={audioUrl} onLoadedMetadata={onLoaded} onTimeUpdate={onTime} onPlay={onPlay} onPause={onPause} />
            {loadingTTS && (<div className="text-sm text-gray-600 mt-2">Đang tạo giọng đọc...</div>)}
            {pendingTTS && !loadingTTS && (
              <div className="text-sm text-amber-700 mt-2 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                Âm thanh của slide này đang được dựng. Vui lòng nhấn nút Reload để cập nhật sau vài giây.
              </div>
            )}
          </div>

          {quizMode && (
            <div className="mt-6 bg-white border border-gray-200 rounded-xl p-4">
              <div className="font-semibold mb-2">Bài tập trắc nghiệm</div>
              {quizItems.length === 0 ? (
                <div className="text-sm text-gray-600">Chưa có bài tập cho bài học này. Bạn có thể nhấn Hoàn thành.</div>
              ) : (
                <div className="space-y-4">
                  {quizItems.map((q:any, idx:number)=> (
                    <div key={q.id||idx} className="border rounded-lg p-3">
                      <div className="font-medium mb-2">Câu {idx+1}: {q.question}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {['A','B','C','D'].map((key, oi)=> (
                          <label key={key} className={`border rounded p-2 flex items-center gap-2 cursor-pointer ${answers[idx]===oi? 'bg-blue-50 border-blue-300':'border-gray-200'}`}>
                            <input type="radio" name={`q-${idx}`} checked={answers[idx]===oi} onChange={()=>setAnswers(prev=>{ const p=[...prev]; p[idx]=oi; return p;})} />
                            <span>{q.options?.[key]}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  {!submitted ? (
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={()=>setQuizMode(false)} className="px-3 py-2 rounded-lg border border-gray-300">Quay lại</button>
                      <button disabled={saving} onClick={async ()=>{
                        setSaving(true);
                        try {
                          // compute score
                          let sc = 0;
                          quizItems.forEach((q:any, i:number)=>{
                            const correct = ['A','B','C','D'].indexOf(q.correct_answer);
                            if (answers[i]===correct) sc++;
                          });
                          setScore(sc);
                          setSubmitted(true);
                          await api.upsertProgress({
                            story_id: story.id,
                            watched: true,
                            quiz_score: sc,
                            quiz_answers: answers,
                            completed_at: new Date().toISOString(),
                          });
                        } finally { setSaving(false); }
                      }} className="px-3 py-2 rounded-lg bg-emerald-600 text-white">Nộp bài</button>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center justify-between">
                      <div className="text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2 text-sm">
                        Bạn đạt {score}/{quizItems.length} điểm. Kết quả đã được lưu.
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={()=>{ setQuizMode(false); }} className="px-3 py-2 rounded-lg border border-gray-300">Xem lại</button>
                        <button onClick={()=>{ onClose(); }} className="px-3 py-2 rounded-lg bg-blue-600 text-white">Đóng</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
