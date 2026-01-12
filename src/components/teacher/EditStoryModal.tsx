import { useState } from 'react';
import { X, Save } from 'lucide-react';
import { api } from '../../lib/api';

type Props = {
  story: any;
  onClose: () => void;
  onSuccess: () => void;
};

export default function EditStoryModal({ story, onClose, onSuccess }: Props) {
  const [title, setTitle] = useState<string>(story?.title || '');
  const [content, setContent] = useState<string>(story?.content || '');
  const [status, setStatus] = useState<string>(story?.status || 'draft');
  const [thumbnail, setThumbnail] = useState<string>(story?.thumbnail_url || '');
  const [duration, setDuration] = useState<number>(story?.duration || 0);
  const [slidesCount, setSlidesCount] = useState<number>(story?.slides_count || 8);
  const [includeImages, setIncludeImages] = useState<boolean>(story?.include_images ?? true);
  const [aiSummary, setAiSummary] = useState<string>(story?.ai_summary || '');
  const [aiScript, setAiScript] = useState<string>(story?.ai_script || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.updateStory(story.id, {
        title,
        content,
        thumbnail_url: thumbnail,
        duration,
        slides_count: slidesCount,
        include_images: includeImages,
        ai_summary: aiSummary,
        ai_script: aiScript,
        status,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Đã xảy ra lỗi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-orange-500 px-6 py-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Chỉnh sửa Bài Giảng</h2>
          <button onClick={onClose} className="text-white hover:bg-white hover:bg-opacity-20 p-2 rounded-lg transition">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Tiêu đề</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Nội dung</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent min-h-[180px]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Số lượng slide</label>
              <input type="number" min={1} max={30} value={slidesCount} onChange={(e)=>setSlidesCount(parseInt(e.target.value||'1',10)||1)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent" />
            </div>
            <div className="flex items-center gap-2 mt-7">
              <input type="checkbox" className="w-4 h-4" checked={includeImages} onChange={(e)=>setIncludeImages(e.target.checked)} />
              <span className="text-sm text-gray-700">+ Hình ảnh minh họa</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Tóm tắt (AI)</label>
              <textarea value={aiSummary} onChange={(e)=>setAiSummary(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent min-h-[120px]" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Kịch bản giọng đọc (AI)</label>
              <textarea value={aiScript} onChange={(e)=>setAiScript(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent min-h-[180px]" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Trạng thái</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent">
                <option value="draft">Nháp</option>
                <option value="published">Đã xuất bản</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Thời lượng (giây)</label>
              <input type="number" min={0} value={duration} onChange={(e) => setDuration(parseInt(e.target.value || '0', 10) || 0)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Thumbnail URL</label>
              <input value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:border-transparent" />
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition">Hủy</button>
            <button type="submit" disabled={loading} className="flex-1 bg-gradient-to-r from-blue-600 to-orange-500 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-orange-600 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {loading ? 'Đang lưu...' : (<><Save className="w-5 h-5" />Lưu</>)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
