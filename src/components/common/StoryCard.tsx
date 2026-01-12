import { HistoryStory } from '../../lib/supabase';
import { Play, Eye } from 'lucide-react';

type Props = {
  story: HistoryStory;
  progress?: { watched?: boolean; quiz_score?: number; completed_at?: string | null };
  onPlay?: (story: HistoryStory) => void;
};

export default function StoryCard({ story, progress, onPlay }: Props) {
  const watched = !!progress?.watched;
  const rawScore = (progress as any)?.quiz_score;
  const score = typeof rawScore === 'number' ? rawScore : parseInt(rawScore || '', 10);
  const safeScore = Number.isFinite(score) ? score : null;

  return (
    <div className="group bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition">
      <div className="relative h-40 bg-gray-100">
        {story.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story.thumbnail_url} alt={story.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300">No image</div>
        )}
        <div className="absolute top-2 left-2 text-xs px-2 py-1 rounded-md bg-white/80 backdrop-blur text-gray-700">
          {Math.floor((story.duration || 0) / 60)}:{String((story.duration || 0) % 60).padStart(2, '0')}
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="font-semibold text-gray-900 line-clamp-2">{story.title}</h3>
          <span className={`text-[10px] px-2 py-1 rounded-md ${
            story.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}>{story.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'}</span>
        </div>
        <p className="text-sm text-gray-500 line-clamp-2">{story.ai_summary || story.content}</p>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1"><Eye className="w-4 h-4" />{story.views || 0}</span>
            {safeScore !== null && <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Điểm {safeScore}</span>}
            {watched && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">Đã xem</span>}
          </div>
          {onPlay && (
            <button
              onClick={() => onPlay(story)}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-orange-500 text-white text-sm px-3 py-1.5 rounded-lg hover:from-blue-700 hover:to-orange-600"
            >
              <Play className="w-4 h-4" /> Xem
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
