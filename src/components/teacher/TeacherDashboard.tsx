import { useMemo, useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { HistoryStory } from '../../lib/supabase';
import { api } from '../../lib/api';
import { Plus, Video, Clock, Eye, FileText, LogOut, Search, SlidersHorizontal, Rocket, Pencil, Trash2 } from 'lucide-react';
import StatCard from '../common/StatCard';
import StoryCard from '../common/StoryCard';
import EmptyState from '../common/EmptyState';
import CreateStoryModal from './CreateStoryModal';
import Logo from '../../../HistoVerse.png';
import EditStoryModal from './EditStoryModal';
import StoryPlayerModal from '../student/StoryPlayerModal';

export default function TeacherDashboard() {
  const { profile, signOut } = useAuth();
  const [stories, setStories] = useState<HistoryStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editStory, setEditStory] = useState<HistoryStory | null>(null);
  const [previewStory, setPreviewStory] = useState<HistoryStory | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    draft: 0,
    totalViews: 0
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');

  useEffect(() => {
    if (profile) loadStories();
  }, [profile?.id]);

  const loadStories = async () => {
    setLoading(true);
    try {
      const data: HistoryStory[] = await api.listStories({ mine: true });
      setStories(data);
      setStats({
        total: data.length,
        published: data.filter(s => s.status === 'published').length,
        draft: data.filter(s => s.status === 'draft').length,
        totalViews: data.reduce((sum, s) => sum + (s.views || 0), 0)
      });
    } catch {}
    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-700',
      processing: 'bg-yellow-100 text-yellow-700',
      published: 'bg-green-100 text-green-700'
    };
    const labels = {
      draft: 'Nháp',
      processing: 'Đang xử lý',
      published: 'Đã xuất bản'
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles]}`}>
        {labels[status as keyof typeof labels]}
      </span>
    );
  };

  const filteredStories = useMemo(() => {
    let list = [...stories];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(s => s.title.toLowerCase().includes(q) || (s.ai_summary || s.content).toLowerCase().includes(q));
    }
    if (filter !== 'all') list = list.filter(s => s.status === filter);
    if (sort === 'popular') list.sort((a, b) => (b.views || 0) - (a.views || 0));
    return list;
  }, [stories, query, filter, sort]);

  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [verifyStory, setVerifyStory] = useState<HistoryStory | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyImages, setVerifyImages] = useState<{exists:boolean;count:number}|null>(null);
  const [verifyTTSCount, setVerifyTTSCount] = useState<number>(0);
  const [verifyRequiredSlides, setVerifyRequiredSlides] = useState<number>(0);
  const [verifyTTSList, setVerifyTTSList] = useState<string[]>([]);
  const handlePublish = async (id: string) => {
    const s = stories.find(x => x.id === id);
    if (!s) return;
    setVerifyStory(s);
    // compute required slides: prefer slides_count, else fallback by counting labeled parts in ai_script
    const required = (() => {
      if (s.slides_count && s.slides_count > 0) return s.slides_count;
      const script = (s.ai_script || '').trim();
      if (!script) return 1;
      const parts = script.split(/\n?PHẦN\s+\d+\s*:/i).filter(Boolean);
      return Math.max(1, parts.length);
    })();
    setVerifyRequiredSlides(required);
    setVerifyTTSCount(0);
    setVerifyLoading(true);
    try {
      const imgs = await api.imagesStats();
      const ttslist = await api.ttsList(s.id);
      setVerifyImages(imgs);
      const list = Array.isArray(ttslist?.audio_urls) ? ttslist.audio_urls : [];
      setVerifyTTSList(list);
      setVerifyTTSCount(list.length);
    } catch {}
    setVerifyLoading(false);
  };

  const handleDelete = async (id: string) => {
    const ok = window.confirm('Bạn có chắc chắn muốn xóa bài giảng này? Hành động này sẽ xóa khỏi cả phía học sinh.');
    if (!ok) return;
    await api.deleteStory(id);
    await loadStories();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-3">
              <img src={Logo} alt="HistoVerse logo" className="h-8 w-auto rounded-md shadow-sm bg-white" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">HistoVerse</h1>
                <p className="text-sm text-gray-600">AI Kể Chuyện Lịch Sử Bằng Giọng Nói và Hình ảnh</p>
              </div>
            </div>
            <button
              onClick={signOut}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
            >
              <LogOut className="w-5 h-5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-2xl p-5">
          <div className="text-sm text-gray-700 mb-2">Thông tin giáo viên (👩‍🏫)</div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-gray-900">
              <span className="font-medium">Tên:</span> {profile?.full_name || '—'}
            </div>
            <div className="text-gray-900">
              <span className="font-medium">Trường:</span> {profile?.school || '—'}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <StatCard title="Tổng bài" value={stats.total} icon={<FileText className="w-5 h-5" />} />
          <StatCard title="Đã xuất bản" value={stats.published} icon={<Video className="w-5 h-5" />} />
          <StatCard title="Bản nháp" value={stats.draft} icon={<Clock className="w-5 h-5" />} />
          <StatCard title="Tổng lượt xem" value={stats.totalViews} icon={<Eye className="w-5 h-5" />} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Bài học của tôi</h2>
              <p className="text-sm text-gray-500">Quản lý, xuất bản và theo dõi hiệu quả bài học</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-orange-500 text-white px-4 py-2 rounded-lg hover:from-blue-700 hover:to-orange-600"
            >
              <Plus className="w-5 h-5" /> Tạo bài học
            </button>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <div className="text-sm text-gray-500 mb-2">Tìm kiếm & bộ lọc</div>
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài học..." className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="relative">
                <SlidersHorizontal className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <select value={filter} onChange={(e) => setFilter(e.target.value as any)} className="appearance-none pl-9 pr-6 py-2 border border-gray-200 rounded-lg text-sm">
                  <option value="all">Tất cả</option>
                  <option value="published">Đã xuất bản</option>
                  <option value="draft">Bản nháp</option>
                </select>
              </div>
              <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="newest">Mới nhất</option>
                <option value="popular">Phổ biến</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Danh sách bài học</h2>
          </div>

          <div className="divide-y divide-gray-200">
            {loading ? (
              <div className="px-6 py-12 text-center text-gray-500">
                Đang tải dữ liệu...
              </div>
            ) : filteredStories.length === 0 ? (
              <EmptyState
                icon={<Video className="w-8 h-8" />}
                title="Không có bài học phù hợp"
                subtitle={stories.length === 0 ? 'Hãy tạo bài học đầu tiên của bạn' : 'Hãy thử thay đổi bộ lọc hoặc từ khóa'}
                action={<button onClick={() => setShowCreateModal(true)} className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">Tạo bài học</button>}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
                {filteredStories.map((story) => (
                  <div key={story.id} className="relative group">
                    <StoryCard story={story} />
                    <div className="absolute top-3 left-3 flex gap-2 opacity-100">
                      <button
                        onClick={() => setPreviewStory(story)}
                        className="inline-flex items-center gap-1 text-xs bg-blue-600 text-white px-2 py-1 rounded-md hover:bg-blue-700"
                        title="Xem trước"
                      >
                        <Eye className="w-3 h-3" /> Preview
                      </button>
                      <button
                        onClick={() => setEditStory(story)}
                        className="inline-flex items-center gap-1 text-xs bg-amber-600 text-white px-2 py-1 rounded-md hover:bg-amber-700"
                        title="Chỉnh sửa"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                    </div>
                    <div className="absolute top-3 right-3 flex gap-2">
                      {story.status !== 'published' && (
                        <button
                          onClick={() => handlePublish(story.id)}
                          className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md ${publishingId===story.id? 'bg-yellow-500 text-white opacity-80 cursor-wait':'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                          title="Xuất bản"
                        >
                          <Rocket className="w-3 h-3" /> {publishingId===story.id? 'Đang dựng âm thanh…':'Xuất bản'}
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(story.id)}
                        className="inline-flex items-center gap-1 text-xs bg-red-600 text-white px-2 py-1 rounded-md hover:bg-red-700"
                        title="Xóa bài"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="mt-8 text-center text-sm text-gray-700">
          <div className="inline-flex items-center gap-4 px-4 py-2 bg-orange-50 border border-orange-200 rounded-full">
            <span>📞 Điện thoại: <span className="font-medium">0986645406</span></span>
            <span>💬 Email: <span className="font-medium">contact.duongthanh@gmail.com</span></span>
          </div>
        </div>
      </main>

      {showCreateModal && (
        <CreateStoryModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadStories();
          }}
        />
      )}
      {editStory && (
        <EditStoryModal
          story={editStory}
          onClose={() => setEditStory(null)}
          onSuccess={() => {
            setEditStory(null);
            loadStories();
          }}
        />
      )}
      {previewStory && (
        <StoryPlayerModal
          story={previewStory as any}
          onClose={() => setPreviewStory(null)}
        />
      )}

      {verifyStory && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6">
            <div className="text-lg font-semibold mb-1">Kiểm tra trước khi xuất bản</div>
            <div className="text-sm text-gray-600 mb-4">Bài: {verifyStory.title}</div>
            {verifyLoading ? (
              <div className="text-sm text-gray-600 space-y-2">
                <div>
                  Đang kiểm tra...
                  {verifyRequiredSlides > 0 && (
                    <span className="ml-2 font-medium">{Math.min(100, Math.round((verifyTTSCount/Math.max(1, verifyRequiredSlides))*100))}%</span>
                  )}
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                  <div className="h-2 bg-gradient-to-r from-blue-600 to-orange-500 transition-all" style={{ width: `${Math.min(100, Math.round((verifyTTSCount/Math.max(1, verifyRequiredSlides))*100))}%` }} />
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">Ảnh minh họa: </span>
                  {verifyImages?.exists ? `${verifyImages.count}/${verifyRequiredSlides}` : `0/${verifyRequiredSlides} (Chưa thấy thư mục ảnh)`}
          
                </div>
                <div>
                  <span className="font-medium">Âm thanh đã dựng: </span>
                  {verifyTTSCount}/{verifyRequiredSlides}
                </div>
                {verifyRequiredSlides>0 && verifyTTSCount<verifyRequiredSlides && (
                  <div className="text-xs text-gray-600">Thiếu slide: {
                    Array.from({length: verifyRequiredSlides}, (_,i)=>i+1)
                      .filter(i=> !verifyTTSList.some(u=> u.includes(`/slide_${i}.mp3`)))
                      .join(', ') || '-'
                  }</div>
                )}
                {(verifyTTSCount < verifyRequiredSlides) && (
                  <div className="text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">Âm thanh chưa đủ. Bạn có thể bấm "Dựng đủ âm thanh" để hệ thống tạo nốt. Vẫn có thể xuất bản ngay; file còn thiếu sẽ được dựng nền.</div>
                )}
              </div>
            )}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button className="px-3 py-2 border rounded" onClick={()=> setVerifyStory(null)}>Đóng</button>
              <button
                className="px-3 py-2 rounded bg-blue-600 text-white disabled:opacity-50"
                disabled={verifyLoading}
                onClick={async ()=>{
                  setVerifyLoading(true);
                  try {
                    await api.aiPrecacheTTS({ story_id: verifyStory!.id, script: verifyStory!.ai_script || verifyStory!.content || '', slides_count: verifyStory!.slides_count || 8 });
                    // Poll tts_list until enough or timeout ~45s, with stall detection and backoff
                    const deadline = Date.now() + 45000;
                    let lastCnt = -1; let stall = 0; let delay = 2000;
                    while (Date.now() < deadline) {
                      const ttslist = await api.ttsList(verifyStory!.id);
                      const list = Array.isArray(ttslist?.audio_urls) ? ttslist.audio_urls : [];
                      const cnt = list.length;
                      setVerifyTTSList(list);
                      setVerifyTTSCount(cnt);
                      if (cnt >= verifyRequiredSlides) break;
                      if (cnt === lastCnt) {
                        stall += 1;
                        if (stall >= 3) {
                          // re-trigger precache for missing slides
                          await api.aiPrecacheTTS({ story_id: verifyStory!.id, script: verifyStory!.ai_script || verifyStory!.content || '', slides_count: verifyRequiredSlides });
                          stall = 0;
                        }
                      } else { stall = 0; }
                      lastCnt = cnt;
                      await new Promise(res => setTimeout(res, delay));
                      delay = Math.min(4000, Math.floor(delay * 1.1));
                    }
                  } finally { setVerifyLoading(false); }
                }}
              >Dựng đủ âm thanh</button>
              <button
                className="px-3 py-2 rounded bg-emerald-600 text-white disabled:opacity-50"
                disabled={verifyLoading}
                onClick={async ()=>{
                  setPublishingId(verifyStory!.id);
                  try { await api.publishStory(verifyStory!.id); await loadStories(); }
                  finally { setPublishingId(null); setVerifyStory(null); }
                }}
              >Xuất bản</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

