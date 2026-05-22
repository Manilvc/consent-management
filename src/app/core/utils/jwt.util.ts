/** Decoded JWT payload (access token). `sub` is the user's UUID. */
export interface JwtClaims {
  sub: string;
  role: string;
  org_id: string | null;
}

export function decodeJwtPayload(token: string | null): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const segment = token.split('.')[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** `sub` claim from the access token — use as `user_uuid` for GET /api/v1/users/{id}. */
export function getUserUuidFromToken(token: string | null): string | null {
  const payload = decodeJwtPayload(token);
  const sub = payload?.['sub'];
  return sub != null && String(sub).length > 0 ? String(sub) : null;
}

export function parseJwtClaims(token: string | null): JwtClaims | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const sub = payload['sub'];
  if (sub == null || String(sub).length === 0) return null;
  return {
    sub: String(sub),
    role: String(payload['role'] ?? ''),
    org_id: payload['org_id'] != null ? String(payload['org_id']) : null,
  };
}
