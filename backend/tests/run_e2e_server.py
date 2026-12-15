"""Disposable API for browser tests; never opens the developer database."""
import os
import tempfile
from pathlib import Path

import uvicorn


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='fitsim-e2e-') as directory:
        os.environ.update(
            DATABASE_URL=f"sqlite:///{(Path(directory) / 'e2e.db').as_posix()}",
            APP_ENV='development',
            ALLOW_DEV_FALLBACK_AUTH='true',
            SUPABASE_JWT_SECRET='',
            GEMINI_API_KEY='',
            CORS_ORIGINS='http://127.0.0.1:5174',
            RATE_LIMIT_PER_MINUTE='1000',
        )
        from app.db.session import engine
        try:
            uvicorn.run('app.main:app', host='127.0.0.1', port=8001)
        finally:
            engine.dispose()
