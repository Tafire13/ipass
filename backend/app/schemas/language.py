from pydantic import BaseModel, ConfigDict

class LanguageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    language_id: int
    language_code: str
    display_name: str
    version: str | None = None