import ipaddress
import time
import uuid
from collections import defaultdict, deque
from functools import lru_cache
from typing import Deque, Dict
import jwt
from fastapi import Depends, Header, HTTPException, Request, status
from app.core.config import Settings, get_settings

_RATE_LIMIT_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


@lru_cache(maxsize=8)
def _jwks_client(project_url: str):
    return jwt.PyJWKClient(f"{project_url.rstrip('/')}/auth/v1/.well-known/jwks.json", timeout=5)


def check_rate_limit(identifier: str, limit_per_minute: int) -> None:
    now = time.monotonic()
    cutoff = now - 60.0
    if len(_RATE_LIMIT_BUCKETS) > 1024:
        stale_keys = [k for k, q in _RATE_LIMIT_BUCKETS.items() if not q or q[-1] < cutoff]
        for k in stale_keys:
            del _RATE_LIMIT_BUCKETS[k]
    bucket = _RATE_LIMIT_BUCKETS[identifier]
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= limit_per_minute:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait briefly before retrying.",
        )
    bucket.append(now)


def resolve_client_ip(request: Request, settings: Settings) -> str:
    peer_host = request.client.host if request.client else "unknown"
    trusted_networks = settings.trusted_proxy_networks
    if not trusted_networks:
        return peer_host
    try:
        peer_ip = ipaddress.ip_address(peer_host)
    except ValueError:
        return peer_host
    if not any(peer_ip in network for network in trusted_networks):
        return peer_host

    forwarded = request.headers.get("x-forwarded-for", "")
    if not forwarded:
        return peer_host
    for raw_hop in reversed(forwarded.split(",")):
        hop = raw_hop.strip()
        if not hop:
            return peer_host
        try:
            hop_ip = ipaddress.ip_address(hop)
        except ValueError:
            return peer_host
        if not any(hop_ip in network for network in trusted_networks):
            return str(hop_ip)
    return peer_host


def rate_limit_dependency(request: Request, settings: Settings = Depends(get_settings)) -> None:
    check_rate_limit(resolve_client_ip(request, settings), settings.rate_limit_per_minute)


def verify_supabase_jwt(
    authorization: str | None = Header(default=None),
    x_dev_user_id: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> uuid.UUID:
    """
    Verifies Supabase JWT Bearer token and returns the authenticated user's UUID.
    In explicit development fallback mode, accepts X-Dev-User-Id when JWT is absent.
    """
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        try:
            algorithm = jwt.get_unverified_header(token).get('alg')
            if algorithm == 'HS256' and settings.supabase_jwt_secret:
                key = settings.supabase_jwt_secret
            elif algorithm in ('ES256', 'RS256') and settings.supabase_url:
                key = _jwks_client(settings.supabase_url).get_signing_key_from_jwt(token).key
            else:
                raise jwt.InvalidAlgorithmError('Unsupported or unconfigured signing algorithm')
            payload = jwt.decode(
                token,
                key,
                algorithms=[algorithm],
                audience='authenticated',
                issuer=f"{settings.supabase_url.rstrip('/')}/auth/v1" if settings.supabase_url else None,
                options={"require": ["sub", "exp", "aud"]},
            )
            sub = payload.get("sub")
            if not sub:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token missing subject claim.",
                )
            return uuid.UUID(str(sub))
        except (jwt.PyJWTError, ValueError) as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            ) from exc

    if settings.allow_dev_fallback_auth and settings.app_env == "development" and x_dev_user_id:
        try:
            return uuid.UUID(x_dev_user_id)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid X-Dev-User-Id UUID format.",
            ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )
