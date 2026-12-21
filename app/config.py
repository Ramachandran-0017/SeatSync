from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite+aiosqlite:///./seatsync.db"
    jwt_secret: str
    redis_url: str = ""
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = "tickets@example.org"
    seed_demo: bool = True

    @field_validator("database_url")
    @classmethod
    def select_async_driver(cls, url: str) -> str:
        # Managed databases supply a standard PostgreSQL URI without a driver.
        scheme, _, rest = url.partition("://")
        if scheme in ("postgres", "postgresql"):
            return "postgresql+psycopg://" + rest
        return url


settings = Settings()
if len(settings.jwt_secret) < 32:
    raise RuntimeError("Generate a fresh JWT_SECRET using scripts/setup.py")
if bool(settings.razorpay_key_id) != bool(settings.razorpay_key_secret) or (
    settings.razorpay_key_id and not settings.razorpay_key_id.startswith("rzp_test_")
):
    raise RuntimeError("Use both Razorpay TEST credentials or leave both empty")
