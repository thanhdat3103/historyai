from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
from .db.session import Base, engine
from .api.v1 import auth, profiles, stories, quizzes, progress, ai
from fastapi.staticfiles import StaticFiles

Base.metadata.create_all(bind=engine)

app = FastAPI(title="History AI Backend", version="1.0.0")

origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"]) 
app.include_router(profiles.router, prefix="/profiles", tags=["profiles"]) 
app.include_router(stories.router, prefix="/stories", tags=["stories"]) 
app.include_router(quizzes.router, tags=["quizzes"]) 
app.include_router(progress.router, prefix="/progress", tags=["progress"]) 
app.include_router(ai.router, prefix="/ai", tags=["ai"]) 

# Static mount for media (e.g., TTS mp3 files)
import os
MEDIA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "media"))
os.makedirs(MEDIA_DIR, exist_ok=True)
app.mount("/media", StaticFiles(directory=MEDIA_DIR), name="media")

# Static mount for images folder at project root: ../../image
IMAGES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "image"))
if os.path.isdir(IMAGES_DIR):
    app.mount("/images", StaticFiles(directory=IMAGES_DIR), name="images")

@app.get("/")
def root():
    return {"status": "ok"}
