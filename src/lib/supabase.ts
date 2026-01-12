import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  full_name: string;
  role: 'teacher' | 'student';
  school: string;
  created_at: string;
};

export type HistoryStory = {
  id: string;
  title: string;
  content: string;
  ai_summary: string;
  ai_script: string;
  video_url: string;
  thumbnail_url: string;
  teacher_id: string;
  duration: number;
  views: number;
  status: 'draft' | 'processing' | 'published';
  created_at: string;
  updated_at: string;
  // extra optional fields
  audience?: string | null;
  slides_count?: number | null;
  include_video?: boolean | null;
  include_images?: boolean | null;
  extra_description?: string | null;
};

export type Quiz = {
  id: string;
  story_id: string;
  question: string;
  options: { [key: string]: string };
  correct_answer: string;
  explanation: string;
  order_index: number;
  created_at: string;
};

export type StudentProgress = {
  id: string;
  student_id: string;
  story_id: string;
  watched: boolean;
  quiz_score: number;
  quiz_answers: any[];
  completed_at: string | null;
  created_at: string;
};
