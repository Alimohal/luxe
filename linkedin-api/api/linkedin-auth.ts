import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import * as admin from 'firebase-admin';

const LINKEDIN_CLIENT_ID     = '77dmornrlbbut2';
const LINKEDIN_CLIENT_SECRET = 'WPL_AP1.BUyABZ2tVdlSmjxW.veGqUQ==';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId:   process.env['FIREBASE_PROJECT_ID'],
      clientEmail: process.env['FIREBASE_CLIENT_EMAIL'],
      privateKey:  (process.env['FIREBASE_PRIVATE_KEY'] ?? '').replace(/\\n/g, '\n'),
    }),
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { code, redirectUri, mode } = req.body;
  if (!code || !redirectUri) return res.status(400).json({ error: 'Missing code or redirectUri' });

  try {
    // Exchange code for access token
    const tokenRes = await axios.post(
      'https://www.linkedin.com/oauth/v2/accessToken',
      new URLSearchParams({
        grant_type:    'authorization_code',
        code,
        redirect_uri:  redirectUri,
        client_id:     LINKEDIN_CLIENT_ID,
        client_secret: LINKEDIN_CLIENT_SECRET,
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );
    const accessToken = tokenRes.data.access_token;

    // Get user profile via OpenID Connect
    const profileRes = await axios.get('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const profile = profileRes.data;

    const uid   = `linkedin:${profile.sub}`;
    const name  = profile.name ?? profile.given_name ?? 'LinkedIn User';
    const email = profile.email ?? '';
    const photo = profile.picture ?? '';

    // Check whether this LinkedIn account already has a Firebase user
    let existingUser = true;
    try {
      await admin.auth().getUser(uid);
    } catch {
      existingUser = false;
    }

    if (mode === 'signin' && !existingUser) {
      return res.status(404).json({ error: 'NO_ACCOUNT' });
    }
    if (mode === 'signup' && existingUser) {
      return res.status(409).json({ error: 'ACCOUNT_EXISTS', name, email, photo });
    }

    // Create or update Firebase user
    if (existingUser) {
      await admin.auth().updateUser(uid, {
        displayName: name,
        email:       email || undefined,
        photoURL:    photo || undefined,
      });
    } else {
      await admin.auth().createUser({
        uid,
        displayName: name,
        email:       email || undefined,
        photoURL:    photo || undefined,
      });
    }

    const customToken = await admin.auth().createCustomToken(uid);
    res.json({ customToken, name, email, photo, isNewUser: !existingUser });
  } catch (error: any) {
    console.error('LinkedIn auth error:', error?.response?.data ?? error.message);
    res.status(500).json({ error: 'LinkedIn authentication failed' });
  }
}
