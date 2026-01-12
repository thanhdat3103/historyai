from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

# Auth
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str
    school: str = ""

# Users / Profiles
class ProfileBase(BaseModel):
    full_name: str
    role: str
    school: str = ""

class Profile(ProfileBase):
    id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    school: Optional[str] = None

# Stories
class StoryBase(BaseModel):
    title: str
    content: str
    ai_summary: str = ""
    ai_script: str = ""
    video_url: str = ""
    thumbnail_url: str = ""
    duration: int = 0
    status: str = "draft"
    # New optional fields for enhanced lesson creation
    audience: Optional[str] = None
    slides_count: Optional[int] = None
    include_video: Optional[bool] = None
    include_images: Optional[bool] = None
    extra_description: Optional[str] = None

class StoryCreate(StoryBase):
    pass

class StoryUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    ai_summary: Optional[str] = None
    ai_script: Optional[str] = None
    video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    duration: Optional[int] = None
    status: Optional[str] = None
    audience: Optional[str] = None
    slides_count: Optional[int] = None
    include_video: Optional[bool] = None
    include_images: Optional[bool] = None
    extra_description: Optional[str] = None

class Story(StoryBase):
    id: str
    teacher_id: str
    views: int = 0

    class Config:
        from_attributes = True

# Quizzes
class QuizBase(BaseModel):
    question: str
    options: Dict[str, str]
    correct_answer: str
    explanation: str = ""
    order_index: int = 0

class QuizCreate(QuizBase):
    pass

class QuizUpdate(BaseModel):
    question: Optional[str] = None
    options: Optional[Dict[str, str]] = None
    correct_answer: Optional[str] = None
    explanation: Optional[str] = None
    order_index: Optional[int] = None

class Quiz(BaseModel):
    id: str
    story_id: str
    question: str
    options: Dict[str, str]
    correct_answer: str
    explanation: str
    order_index: int

    class Config:
        from_attributes = True

# Progress
class ProgressBase(BaseModel):
    watched: bool = False
    quiz_score: int = 0
    quiz_answers: Any = Field(default_factory=list)
    completed_at: Optional[datetime] = None

class ProgressCreate(ProgressBase):
    story_id: str

class Progress(ProgressBase):
    id: str
    student_id: str
    story_id: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
