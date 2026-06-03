from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # 基础
    app_name: str = "xyj-voice-match"
    debug: bool = False

    # 持久化
    db_path: str = "data/app.db"
    audio_dir: str = "data/audios"

    # 推理
    inference_backend: str = "mock"  # "mock" | "real"
    max_audio_seconds: float = 10.0
    silence_rms_threshold: float = 0.01
    text_match_threshold: float = 0.8
    sample_rate: int = 16000

    # 限流
    rate_limit_seconds: int = 60

    # Admin 鉴权 (Basic)
    admin_user: str = "admin"
    admin_pass: str = "admin123"

    # CORS
    cors_origins: str = "*"


settings = Settings()
