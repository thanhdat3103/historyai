from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60
    CORS_ORIGINS: str = "http://localhost:5173"
    GROQ_API_KEY: str = ""
    FPT_TTS_API_KEY: str = ""
    VIETTEL_TTS_TOKEN: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
