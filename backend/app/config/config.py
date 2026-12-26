from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    database_url: str
    llm_base_url: str = ""
    llm_mode: str = ""
    llm_api_key: str = ""
    runner_max_concurrent: int = 4
    runner_dry_run_max_concurrent: int = 2
    llm_max_concurrent: int = 2

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()