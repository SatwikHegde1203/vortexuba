from __future__ import annotations

import threading
import time
import secrets
import string
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.config import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    JWT_ALGORITHM,
    JWT_SECRET_KEY,
    LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
    LOGIN_RATE_LIMIT_WINDOW_SECONDS,
)
from app.database import SessionLocal, get_db, initialize_database
from app.models import User

ALLOWED_ROLES = {"admin", "analyst", "user"}

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
fallback_pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
_http_bearer = HTTPBearer(auto_error=False)

_rate_lock = threading.RLock()
_login_attempts: dict[str, list[float]] = {}

CAPTCHA_TTL_SECONDS = 180
CAPTCHA_CODE_LENGTH = 6
_captcha_lock = threading.RLock()
_captcha_challenges: dict[str, dict[str, object]] = {}


def hash_password(password: str) -> str:
    try:
        return pwd_context.hash(password)
    except Exception:
        # Fallback when bcrypt backend is incompatible in local env.
        return fallback_pwd_context.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        if hashed.startswith("$2"):
            return pwd_context.verify(password, hashed)
        return fallback_pwd_context.verify(password, hashed)
    except Exception:
        return False


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def seed_users(db: Session) -> None:
    defaults = [
        ("admin@system.com", "admin123", "admin"),
        ("analyst@system.com", "analyst123", "analyst"),
        ("user@system.com", "user12345", "user"),
    ]

    if db.query(User).count() == 0:
        for email, password, role in defaults:
            db.add(
                User(
                    email=email,
                    password_hash=hash_password(password),
                    role=role,
                )
            )
        db.commit()
        return

    # Ensure default users exist and credentials match expected demo values.
    for email, password, role in defaults:
        normalized = _normalize_email(email)
        user = db.query(User).filter(User.email == normalized).first()
        if user is None:
            db.add(
                User(
                    email=normalized,
                    password_hash=hash_password(password),
                    role=role,
                )
            )
            continue
        changed = False
        if user.role != role:
            user.role = role
            changed = True
        if not verify_password(password, user.password_hash):
            user.password_hash = hash_password(password)
            changed = True
        if changed:
            db.add(user)
    db.commit()


def initialize_auth_database() -> None:
    initialize_database()
    db = SessionLocal()
    try:
        seed_users(db)
    finally:
        db.close()


def _prune_attempts(client_key: str) -> None:
    now = time.time()
    min_ts = now - LOGIN_RATE_LIMIT_WINDOW_SECONDS
    existing = _login_attempts.get(client_key, [])
    _login_attempts[client_key] = [stamp for stamp in existing if stamp >= min_ts]


def _rate_limit_check(client_key: str) -> None:
    with _rate_lock:
        _prune_attempts(client_key)
        if len(_login_attempts.get(client_key, [])) >= LOGIN_RATE_LIMIT_MAX_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many login attempts. Try again in a minute.",
            )


def _register_failed_attempt(client_key: str) -> None:
    with _rate_lock:
        _prune_attempts(client_key)
        _login_attempts.setdefault(client_key, []).append(time.time())


def _clear_attempts(client_key: str) -> None:
    with _rate_lock:
        if client_key in _login_attempts:
            del _login_attempts[client_key]


def _random_captcha_token() -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(32))


def _prune_captchas() -> None:
    now = time.time()
    expired = [
        token
        for token, challenge in _captcha_challenges.items()
        if float(challenge.get("expires_at", 0)) <= now
    ]
    for token in expired:
        del _captcha_challenges[token]


def create_captcha_challenge() -> dict[str, object]:
    left = secrets.randbelow(9) + 1
    right = secrets.randbelow(9) + 1
    answer = str(left + right)
    token = _random_captcha_token()
    expires_at = time.time() + CAPTCHA_TTL_SECONDS

    with _captcha_lock:
        _prune_captchas()
        _captcha_challenges[token] = {
            "answer": answer,
            "expires_at": expires_at,
        }

    return {
        "captcha_token": token,
        "challenge": f"{left} + {right}",
        "expires_in": CAPTCHA_TTL_SECONDS,
    }


def verify_captcha(captcha_token: str | None, captcha_answer: str | None) -> bool:
    if not captcha_token or not captcha_answer:
        return False

    with _captcha_lock:
        _prune_captchas()
        challenge = _captcha_challenges.pop(captcha_token, None)

    if challenge is None:
        return False

    expected = str(challenge.get("answer", "")).strip()
    submitted = str(captcha_answer).strip()
    return secrets.compare_digest(expected, submitted)


def authenticate_user(db: Session, email: str, password: str, client_key: str | None = None) -> User | None:
    normalized = _normalize_email(email)
    key = client_key or normalized
    _rate_limit_check(key)

    user = db.query(User).filter(User.email == normalized).first()
    if user is None or not verify_password(password, user.password_hash):
        _register_failed_attempt(key)
        return None

    _clear_attempts(key)
    return user


def create_access_token(user: User) -> tuple[str, int]:
    expires_delta = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    expire_at = datetime.now(timezone.utc) + expires_delta
    payload = {
        "user_id": user.id,
        "email": user.email,
        "role": user.role,
        "exp": int(expire_at.timestamp()),
    }
    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_http_bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized") from exc

    user_id = payload.get("user_id")
    role = payload.get("role")
    if user_id is None or role not in ALLOWED_ROLES:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    return user


def require_role(required_role: str):
    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role != required_role:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return current_user

    return _dependency


def require_any_role(roles: list[str]):
    allowed = {role for role in roles if role in ALLOWED_ROLES}

    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return current_user

    return _dependency
