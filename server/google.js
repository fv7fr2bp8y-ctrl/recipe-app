// "Continue with Google" (Google Identity Services). The browser gets an ID token for our
// OAuth client; the server checks it with Google and that it was issued for this client.
// The client ID is public. VITE_GOOGLE_CLIENT_ID is set once in Vercel and read here too.
export const googleClientId = () => process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '';

export async function verifyGoogleCredential(credential, fetchImpl = fetch) {
  const clientId = googleClientId();
  if (!clientId || !credential || typeof credential !== 'string' || credential.length > 4096) return null;
  const response = await fetchImpl(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!response.ok) return null;
  const info = await response.json();
  const issuerOk = info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com';
  const verified = info.email_verified === true || info.email_verified === 'true';
  if (info.aud !== clientId || !issuerOk || !verified || !info.sub || !info.email) return null;
  if (Number(info.exp) * 1000 < Date.now()) return null;
  return { sub: info.sub, email: String(info.email).toLowerCase(), name: info.name || '', picture: info.picture || '' };
}
