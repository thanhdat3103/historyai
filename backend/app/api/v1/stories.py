from typing import List, Optional
from io import BytesIO
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from ...schemas.schemas import Story as StorySchema, StoryCreate, StoryUpdate
from ...models.models import HistoryStory, Profile
from ..deps import get_db, get_current_profile

router = APIRouter()


def is_teacher(profile: Profile) -> bool:
    return profile.role == "teacher"


@router.get("/", response_model=List[StorySchema])
def list_stories(
    db: Session = Depends(get_db),
    profile: Profile = Depends(get_current_profile),
    mine: bool = Query(False, description="Teacher: list own stories"),
):
    q = db.query(HistoryStory)
    if is_teacher(profile):
        if mine:
            q = q.filter(HistoryStory.teacher_id == profile.id)
        else:
            q = q.filter(HistoryStory.status == "published")
    else:
        q = q.filter(HistoryStory.status == "published")
    return q.order_by(HistoryStory.created_at.desc()).all()


@router.get("/{story_id}", response_model=StorySchema)
def get_story(story_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    if story.status != "published" and (not is_teacher(profile) or story.teacher_id != profile.id):
        raise HTTPException(status_code=403, detail="Not allowed")
    return story


@router.post("/upload-doc")
def upload_doc(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    profile: Profile = Depends(get_current_profile),
):
    """Accept a .txt or .docx file, extract text server-side, and return it.
    This does not create a story yet; the frontend will populate the creation form.
    """
    if not is_teacher(profile):
        raise HTTPException(status_code=403, detail="Only teacher can upload documents")

    filename = file.filename or "uploaded"
    ctype = file.content_type or ""

    try:
        text = ""
        if ctype == "text/plain" or filename.lower().endswith(".txt"):
            data = file.file.read()
            try:
                text = data.decode("utf-8")
            except Exception:
                text = data.decode("utf-16", errors="ignore")
        elif (
            ctype
            in (
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/msword",
            )
            or filename.lower().endswith(".docx")
        ):
            try:
                from docx import Document  # type: ignore
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail="DOCX parsing not available. Please install python-docx on the server.",
                )
            # Parse directly from memory to avoid Windows temp file reopen issues
            data = file.file.read()
            doc = Document(BytesIO(data))
            text = "\n".join(p.text for p in doc.paragraphs)
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type. Please upload .txt or .docx")

        text = (text or "").strip()
        if not text:
            raise HTTPException(status_code=400, detail="Empty document content")

        # Simple placeholders for AI summary/script
        ai_summary = (text[:300] + ("..." if len(text) > 300 else ""))
        ai_script = text

        suggested_title = filename.rsplit(".", 1)[0]

        return {
            "title": suggested_title,
            "content": text,
            "ai_summary": ai_summary,
            "ai_script": ai_script,
        }
    finally:
        try:
            file.file.close()
        except Exception:
            pass


@router.post("/", response_model=StorySchema)
@router.post("", response_model=StorySchema)
def create_story(payload: StoryCreate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    if not is_teacher(profile):
        raise HTTPException(status_code=403, detail="Only teacher can create stories")
    story = HistoryStory(
        title=payload.title,
        content=payload.content,
        ai_summary=payload.ai_summary,
        ai_script=payload.ai_script,
        video_url=payload.video_url,
        thumbnail_url=payload.thumbnail_url,
        duration=payload.duration,
        status=payload.status,
        teacher_id=profile.id,
    )
    db.add(story)
    db.commit()
    db.refresh(story)
    return story


@router.post("/{story_id}/view")
def add_view(story_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    # Any authenticated user can add a view if story is published or owner viewing draft
    if story.status != "published" and (profile.role != "teacher" or story.teacher_id != profile.id):
        raise HTTPException(status_code=403, detail="Not allowed")
    story.views = (story.views or 0) + 1
    db.add(story)
    db.commit()
    return {"views": story.views}


@router.put("/{story_id}", response_model=StorySchema)
def update_story(story_id: str, payload: StoryUpdate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    if not is_teacher(profile) or story.teacher_id != profile.id:
        raise HTTPException(status_code=403, detail="Not allowed")

    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(story, k, v)
    db.add(story)
    db.commit()
    db.refresh(story)
    return story


@router.delete("/{story_id}")
def delete_story(story_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    if not is_teacher(profile) or story.teacher_id != profile.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    db.delete(story)
    db.commit()
    return {"ok": True}


@router.post("/{story_id}/publish", response_model=StorySchema)
def publish_story(story_id: str, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    story = db.get(HistoryStory, story_id)
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    if not is_teacher(profile) or story.teacher_id != profile.id:
        raise HTTPException(status_code=403, detail="Not allowed")
    story.status = "published"
    db.add(story)
    db.commit()
    db.refresh(story)
    return story
