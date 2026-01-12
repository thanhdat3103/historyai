import { useMemo, useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { HistoryStory } from '../../lib/supabase';
import { api } from '../../lib/api';
import { Play, CheckCircle, LogOut, TrendingUp, Search, SlidersHorizontal } from 'lucide-react';
import StatCard from '../common/StatCard';
import ProgressRing from '../common/ProgressRing';
import StoryCard from '../common/StoryCard';
import EmptyState from '../common/EmptyState';
import StoryPlayerModal from './StoryPlayerModal';
import Logo from '../../../HistoVerse.png';

export default function StudentDashboard() {
  const { profile, signOut } = useAuth();
  const [stories, setStories] = useState<HistoryStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStory, setSelectedStory] = useState<HistoryStory | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, any>>({});
  const [stats, setStats] = useState({
    watched: 0,
    completed: 0,
    averageScore: 0
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unwatched' | 'inprogress' | 'completed'>('all');
  const [sort, setSort] = useState<'newest' | 'popular' | 'score'>('newest');

  useEffect(() => {
    if (profile) loadData();
  }, [profile?.id]);

  const loadData = async () => {
    setLoading(true);

    try {
      const [stories, prog] = await Promise.all([
        api.listStories(),
        api.myProgress(),
      ]);
      setStories(stories);

      // Normalize progress: pick the most relevant/latest per story_id
      const map: Record<string, any> = {};
      for (const p of prog as any[]) {
        const key = p.story_id;
        const prev = map[key];
        const pTime = p.completed_at ? new Date(p.completed_at).getTime() : new Date(p.created_at || 0).getTime();
        if (!prev) {
          map[key] = p;
        } else {
          const prevTime = prev.completed_at ? new Date(prev.completed_at).getTime() : new Date(prev.created_at || 0).getTime();
          // Prefer higher score; then completed entries; then latest timestamp
          const pScore = typeof p.quiz_score === 'number' ? p.quiz_score : parseInt(p.quiz_score || '0', 10) || 0;
          const prevScore = typeof prev.quiz_score === 'number' ? prev.quiz_score : parseInt(prev.quiz_score || '0', 10) || 0;
          const pScored = !!p.completed_at;
          const prevScored = !!prev.completed_at;
          if (
            pScore > prevScore ||
            (pScore === prevScore && pScored && !prevScored) ||
            (pScore === prevScore && pScored === prevScored && pTime >= prevTime)
          ) {
            map[key] = p;
          }
        }
      }
      setProgressMap(map);

      const normList = Object.values(map);
      // Watched: số bài học đã xem (có watched=true)
      const watched = normList.filter((p: any) => !!p.watched).length;
      // Completed: số bài có completed_at và có điểm (quiz_score là số)
      const completedItems = normList.filter((p: any) => p.completed_at && (typeof p.quiz_score === 'number' || !isNaN(parseInt(p.quiz_score || ''))));
      const completed = completedItems.length;
      const totalScore = completedItems.reduce((sum: number, p: any) => {
        const val = typeof p.quiz_score === 'number' ? p.quiz_score : parseInt(p.quiz_score || '0', 10) || 0;
        return sum + val;
      }, 0);
      const avgScore = completed > 0 ? Math.round(totalScore / completed) : 0;

      setStats({
        watched,
        completed,
        averageScore: avgScore
      });
    } catch {}

    setLoading(false);
  };

  const getStoryProgress = (storyId: string) => {
    return progressMap[storyId];
  };

  const filteredStories = useMemo(() => {
    let list = [...stories];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(s => s.title.toLowerCase().includes(q) || (s.ai_summary || s.content).toLowerCase().includes(q));
    }
    if (filter !== 'all') {
      list = list.filter(s => {
        const p = getStoryProgress(s.id);
        if (filter === 'unwatched') return !p?.watched;
        if (filter === 'inprogress') return p?.watched && !p?.completed_at;
        if (filter === 'completed') return !!p?.completed_at;
        return true;
      });
    }
    if (sort === 'popular') list.sort((a, b) => (b.views || 0) - (a.views || 0));
    if (sort === 'score') list.sort((a, b) => (getStoryProgress(b.id)?.quiz_score || 0) - (getStoryProgress(a.id)?.quiz_score || 0));
    // newest by assumption of API order (already newest first)
    return list;
  }, [stories, query, filter, sort, progressMap]);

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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <StatCard title="Đã xem" value={stats.watched} suffix="bài" icon={<Play className="w-5 h-5" />} />
          <StatCard title="Hoàn thành" value={stats.completed} suffix="bài" icon={<CheckCircle className="w-5 h-5" />} />
          <StatCard title="Điểm trung bình" value={stats.averageScore} suffix="điểm" icon={<TrendingUp className="w-5 h-5" />} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="md:col-span-2 bg-gradient-to-r from-blue-50 to-orange-50 border border-gray-200 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Tiếp tục học</h2>
              <p className="text-sm text-gray-500">Duy trì thói quen học mỗi ngày để tăng điểm số</p>
            </div>
            <ProgressRing progress={Math.min(100, Math.round((stats.watched / Math.max(1, stories.length)) * 100))} label="Hoàn tất" />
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
                  <option value="unwatched">Chưa xem</option>
                  <option value="inprogress">Đang học</option>
                  <option value="completed">Hoàn thành</option>
                </select>
              </div>
              <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm">
                <option value="newest">Mới nhất</option>
                <option value="popular">Phổ biến</option>
                <option value="score">Điểm cao</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Bài học lịch sử</h2>
            <p className="text-sm text-gray-500 mt-1">Xem video và làm bài kiểm tra để kiểm tra kiến thức</p>
          </div>

          <div className="divide-y divide-gray-200">
            {loading ? (
              <div className="px-6 py-12 text-center text-gray-500">
                Đang tải dữ liệu...
              </div>
            ) : filteredStories.length === 0 ? (
              <EmptyState
                icon={<Play className="w-8 h-8" />}
                title="Chưa có bài phù hợp"
                subtitle={stories.length === 0 ? 'Hiện chưa có bài học nào được xuất bản' : 'Thử đổi từ khóa hoặc bỏ bớt bộ lọc'}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
                {filteredStories.map((story) => (
                  <div key={story.id} onClick={() => setSelectedStory(story)}>
                    <StoryCard story={story} progress={getStoryProgress(story.id)} onPlay={() => setSelectedStory(story)} />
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

      {selectedStory && (
        <StoryPlayerModal
          story={selectedStory}
          onClose={() => { setSelectedStory(null); loadData(); }}
        />
      )}
    </div>
  );
}
