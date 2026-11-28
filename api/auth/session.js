import { createSessionToken, setSessionCookie } from '../../server/session.js';
import { jsonError, methodNotAllowed, readJson } from '../../server/http.js';
import { createGoogleUser, getUserByEmail, recordFunnelEvent } from '../../server/db.js';
import { verifyGoogleCredential } from '../../server/google.js';
import { sanitizeAttribution } from '../../server/attribution.js';

// "Continue with Google": signs in, or creates the account like /api/auth/register does
// (created: true), so the caller starts the 7-day trial the same way.
export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  try {
    const { credential, attribution: rawAttribution } = await readJson(req);
    const profile = await verifyGoogleCredential(credential);
    if (!profile) return jsonError(res, 401, 'invalid_google_token', 'Входът с Google не можа да бъде потвърден.');
    // Google has verified the address, so an existing account with it (email and password,
    // or Google before) is the same person.
    let user = await getUserByEmail(profile.email);
    let created = false;
    if (!user) {
      const attribution = sanitizeAttribution(rawAttribution);
      user = await createGoogleUser({ id: `google:${profile.sub}`, ...profile, attribution });
      created = true;
      await recordFunnelEvent({ name: 'signup', plan: 'google', userId: user.id, attribution }).catch(() => {});
    }
    const sessionUser = { id: user.id, email: user.email, name: user.name || '', picture: user.picture || '' };
    setSessionCookie(res, await createSessionToken(sessionUser));
    return res.status(created ? 201 : 200).json({ user: sessionUser, created });
  } catch (error) {
    console.error('google_session_failed', error);
    return jsonError(res, 500, 'session_create_failed', 'Входът с Google не успя. Опитай пак.');
  }
}
