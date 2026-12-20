"""Create local secrets once. Never replace existing settings."""

import secrets
from pathlib import Path

if not Path(".env").exists():
    with open(".env", "x", encoding="utf-8") as f:
        f.write(f"JWT_SECRET={secrets.token_hex(32)}\nPOSTGRES_PASSWORD={secrets.token_hex(24)}\n")
    print("Generated private .env")
