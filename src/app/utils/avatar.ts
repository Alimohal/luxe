// Shared avatar look (initials + gradient color), so the same account always
// renders identically across the picker, chat header, and message bubbles.

const AVATAR_PALETTE: [string, string][] = [
  ['#6366f1', '#818cf8'],
  ['#0ea5e9', '#38bdf8'],
  ['#10b981', '#34d399'],
  ['#f59e0b', '#fb923c'],
  ['#ef4444', '#f87171'],
  ['#8b5cf6', '#c084fc'],
  ['#ec4899', '#f472b6'],
  ['#14b8a6', '#5eead4'],
];

export function avatarInitials(displayName: string | null, email: string | null): string {
  const source = (displayName || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function avatarGradient(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) hash = (hash * 31 + uid.charCodeAt(i)) | 0;
  const [c1, c2] = AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
  return `linear-gradient(135deg, ${c1}, ${c2})`;
}

// Gravatar URL for the account's profile picture - used for accounts signed
// up with email/password, which Firebase never gives a photoURL for.
// `d=404` makes Gravatar return a 404 (instead of a placeholder image) when
// this email has no avatar registered, so the caller can fall back cleanly.
export async function gravatarUrl(email: string, size = 200): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  return `https://www.gravatar.com/avatar/${hash}?d=404&s=${size}`;
}