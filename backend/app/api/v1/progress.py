from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...schemas.schemas import Progress as ProgressSchema, ProgressCreate
from ...models.models import StudentProgress, HistoryStory, Profile
from ..deps import get_db, get_current_profile
from sqlalchemy import update

router = APIRouter()


@router.get("/my", response_model=list[ProgressSchema])
def my_progress(db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    return db.query(StudentProgress).filter(StudentProgress.student_id == profile.id).all()


@router.post("/", response_model=ProgressSchema)
def upsert_progress(payload: ProgressCreate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    # Validate story visibility
    story = db.get(HistoryStory, payload.story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    # Students may update only their own progress, and for published stories or any only if teacher owns (kept simple: allow published)
    if story.status != "published" and profile.role != "teacher":
        raise HTTPException(status_code=403, detail="Not allowed for non-published story")

    # Try UPDATE first (covering possible duplicates)
    stmt = (
        update(StudentProgress)
        .where(
            StudentProgress.student_id == profile.id,
            StudentProgress.story_id == payload.story_id,
        )
        .values(
            watched=payload.watched,
            quiz_score=payload.quiz_score,
            quiz_answers=payload.quiz_answers,
            completed_at=payload.completed_at,
        )
    )
    result = db.execute(stmt)
    if result.rowcount == 0:
        # Insert new
        progress = StudentProgress(
            student_id=profile.id,
            story_id=payload.story_id,
            watched=payload.watched,
            quiz_score=payload.quiz_score,
            quiz_answers=payload.quiz_answers,
            completed_at=payload.completed_at,
        )
        db.add(progress)
        db.commit()
        db.refresh(progress)
        return progress
    else:
        db.commit()
        # Return one of the updated rows
        progress = db.query(StudentProgress).filter(
            StudentProgress.student_id == profile.id,
            StudentProgress.story_id == payload.story_id,
        ).first()
        return progress


# Accept also without trailing slash to avoid 307 redirect from some clients
@router.post("", response_model=ProgressSchema)
def upsert_progress_noslash(payload: ProgressCreate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    return upsert_progress(payload, db, profile)
