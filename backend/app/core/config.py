from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "School ERP System"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = "A_VERY_SECRET_KEY_CHANGE_ME_IN_PRODUCTION"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # Database
    SQLALCHEMY_DATABASE_URI: str = "sqlite:///./school_erp.db"

    model_config = SettingsConfigDict(
        env_file=".env", 
        env_file_encoding="utf-8",
        # Important for running from different directories
        extra="ignore"
    )

settings = Settings()
