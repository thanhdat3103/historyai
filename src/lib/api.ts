const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:8000';

function getToken(): string | null {
  return localStorage.getItem('accessToken');
}

async function request(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      message = data.detail || message;
    } catch {}
    if (res.status === 401) {
      // auth invalid; clear token and surface special error code
      try { localStorage.removeItem('accessToken'); } catch {}
      throw new Error('AUTH_REQUIRED');
    }
    throw new Error(message);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return null as any;
}

export const api = {
  setToken(token: string | null) {
    if (token) localStorage.setItem('accessToken', token);
    else localStorage.removeItem('accessToken');
  },
  apiUrl(path: string) {
    if (!path) return '';
    if (/^https?:\/\//i.test(path)) return path;
    return `${API_URL}${path.startsWith('/') ? path : '/' + path}`;
  },
  async signup(payload: { email: string; password: string; full_name: string; role: 'teacher' | 'student'; school: string }) {
    return request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) });
  },
  async login(email: string, password: string) {
    const body = new URLSearchParams();
    body.set('username', email);
    body.set('password', password);
    return fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    }).then(async (res) => {
      if (!res.ok) throw new Error((await res.json()).detail || `HTTP ${res.status}`);
      return res.json();
    });
  },
  async me() {
    return request('/auth/me');
  },
  async myProfile() {
    return request('/profiles/me');
  },
  async updateMyProfile(payload: { full_name?: string; school?: string }) {
    return request('/profiles/me', { method: 'PUT', body: JSON.stringify(payload) });
  },
  async listStories(params?: { mine?: boolean }) {
    const q = params?.mine ? '?mine=true' : '';
    return request(`/stories/${q}`);
  },
  async getStory(id: string) {
    return request(`/stories/${id}`);
  },
  async createStory(payload: any) {
    return request('/stories', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateStory(id: string, payload: any) {
    return request(`/stories/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  async deleteStory(id: string) {
    return request(`/stories/${id}`, { method: 'DELETE' });
  },
  async publishStory(id: string) {
    return request(`/stories/${id}/publish`, { method: 'POST' });
  },
  async viewStory(id: string) {
    return request(`/stories/${id}/view`, { method: 'POST' });
  },
  async listQuizzes(storyId: string) {
    return request(`/stories/${storyId}/quizzes`);
  },
  async createQuiz(storyId: string, payload: any) {
    return request(`/stories/${storyId}/quizzes`, { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateQuiz(id: string, payload: any) {
    return request(`/quizzes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  async deleteQuiz(id: string) {
    return request(`/quizzes/${id}`, { method: 'DELETE' });
  },
  async myProgress() {
    return request('/progress/my');
  },
  async upsertProgress(payload: any) {
    return request('/progress/', { method: 'POST', body: JSON.stringify(payload) });
  },
  async uploadDoc(file: File) {
    const form = new FormData();
    form.append('file', file);
    const token = getToken();
    const res = await fetch(`${API_URL}/stories/upload-doc`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    });
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const data = await res.json();
        message = data.detail || message;
      } catch {}
      throw new Error(message);
    }
    return res.json();
  },
  async aiGenerate(prompt: string, context?: string) {
    return request('/ai/generate', { method: 'POST', body: JSON.stringify({ prompt, context }) });
  },
  async tts(text: string, voice = 'thuminh', speed = '', extra?: { story_id?: string; slide_index?: number }) {
    return request('/ai/tts', { method: 'POST', body: JSON.stringify({ text, voice, speed, ...(extra||{}) }) });
  },
  async randomImage() {
    return request('/ai/random_image');
  },
  async aiPrecacheTTS(payload: { story_id: string; script: string; slides_count: number; voice?: string; speed?: string }) {
    return request('/ai/precache_tts', { method: 'POST', body: JSON.stringify(payload) });
  },
  async ttsList(storyId: string) {
    const q = new URLSearchParams({ story_id: storyId }).toString();
    return request(`/ai/tts_list?${q}`);
  },
  async imagesStats() {
    return request('/ai/images_stats');
  },
  async imageGenerate(payload: { prompt: string; story_id?: string; slide_index?: number; size?: string }) {
    return request('/ai/image_generate', { method: 'POST', body: JSON.stringify(payload) });
  },
};

