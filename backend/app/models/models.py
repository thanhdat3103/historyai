from sqlalchemy import Column, String, Text, Enum, Integer, Boolean, JSON, ForeignKey, TIMESTAMP, func
from sqlalchemy.orm import relationship
from ..db.session import Base
import uuid

ROLE_ENUM = ("teacher", "student")
STATUS_ENUM = ("draft", "processing", "published")


def gen_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp())

    profile = relationship("Profile", back_populates="user", uselist=False)


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    full_name = Column(Text, nullable=False)
    role = Column(Enum(*ROLE_ENUM), nullable=False)
    school = Column(Text, default="")
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp())

    user = relationship("User", back_populates="profile")
    stories = relationship("HistoryStory", back_populates="teacher", cascade="all, delete-orphan")


class HistoryStory(Base):
    __tablename__ = "history_stories"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    title = Column(Text, nullable=False)
    content = Column(Text, nullable=False)
    ai_summary = Column(Text, default="")
    ai_script = Column(Text, default="")
    video_url = Column(Text, default="")
    thumbnail_url = Column(Text, default="")
    teacher_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    duration = Column(Integer, default=0)
    views = Column(Integer, default=0)
    status = Column(Enum(*STATUS_ENUM), default="draft")
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp())
    updated_at = Column(TIMESTAMP, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    teacher = relationship("Profile", back_populates="stories")
    quizzes = relationship("Quiz", back_populates="story", cascade="all, delete-orphan")


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    story_id = Column(String(36), ForeignKey("history_stories.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    options = Column(JSON, nullable=False)
    correct_answer = Column(Text, nullable=False)
    explanation = Column(Text, default="")
    order_index = Column(Integer, default=0)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp())

    story = relationship("HistoryStory", back_populates="quizzes")


class StudentProgress(Base):
    __tablename__ = "student_progress"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    student_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    story_id = Column(String(36), ForeignKey("history_stories.id", ondelete="CASCADE"), nullable=False)
    watched = Column(Boolean, default=False)
    quiz_score = Column(Integer, default=0)
    quiz_answers = Column(JSON, default=list)
    completed_at = Column(TIMESTAMP)
    created_at = Column(TIMESTAMP, server_default=func.current_timestamp())
