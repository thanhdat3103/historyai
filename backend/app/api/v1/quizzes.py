from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...schemas.schemas import Quiz as QuizSchema, QuizCreate, QuizUpdate
from ...models.models import Quiz, HistoryStory, Profile
from ..deps import get_db, get_current_profile

router = APIRouter()


def can_view_story(profile: Profile, story: HistoryStory) -> bool:
    if story.status == "published":
        return True
    return profile.role == "teacher" and story.teacher_id == profile.id


def ensure_teacher_owns(profile: Profile, story: HistoryStory):
    if not (profile.role == "teacher" and story.teacher_id == profile.id):
        raise HTTPException(status_code=403, detail="Not allowed")


@router.get("/stories/{story_id}/quizzes", response_model=List[QuizSchema])
def list_quizzes(story_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    if not can_view_story(profile, story):
        raise HTTPException(status_code=403, detail="Not allowed")
    return db.query(Quiz).filter(Quiz.story_id == story_id).order_by(Quiz.order_index.asc()).all()


@router.post("/stories/{story_id}/quizzes", response_model=QuizSchema)
def create_quiz(story_id: str, payload: QuizCreate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    ensure_teacher_owns(profile, story)
    q = Quiz(
        story_id=story_id,
        question=payload.question,
        options=payload.options,
        correct_answer=payload.correct_answer,
        explanation=payload.explanation,
        order_index=payload.order_index,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return q


@router.put("/quizzes/{quiz_id}", response_model=QuizSchema)
def update_quiz(quiz_id: str, payload: QuizUpdate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    q = db.get(Quiz, quiz_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quiz not found")
    story = db.get(HistoryStory, q.story_id)
    ensure_teacher_owns(profile, story)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(q, k, v)
    db.add(q)
    db.commit()
    db.refresh(q)
    return q


@router.delete("/quizzes/{quiz_id}")
def delete_quiz(quiz_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    q = db.get(Quiz, quiz_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quiz not found")
    story = db.get(HistoryStory, q.story_id)
    ensure_teacher_owns(profile, story)
    db.delete(q)
    db.commit()
    return {"ok": True}
