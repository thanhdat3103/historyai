from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...schemas.schemas import Profile as ProfileSchema, ProfileUpdate
from ...models.models import Profile
from ..deps import get_db, get_current_profile

router = APIRouter()


@router.get("/me", response_model=ProfileSchema)
def get_me(profile: Profile = Depends(get_current_profile)):
    return profile


@router.put("/me", response_model=ProfileSchema)
def update_me(payload: ProfileUpdate, db: Session = Depends(get_db), profile: Profile = Depends(get_current_profile)):
    if payload.full_name is not None:
        profile.full_name = payload.full_name
    if payload.school is not None:
        profile.school = payload.school
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile
