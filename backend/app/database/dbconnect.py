from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from app.config.config import settings

def _to_psycopg3_url(url: str) -> str:
    if url.startswith("postgresql://"):
        return url.replace("postgresql://","postgresql+psycopg://", 1)
    return url

engine = create_engine(
    _to_psycopg3_url(settings.database_url),
    pool_size = 5,
    max_overflow = 10,
    pool_pre_ping = True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
