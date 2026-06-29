import { setGlobalOptions } from "firebase-functions";
import { onRequest } from "firebase-functions/https";
import * as admin from "firebase-admin";
import axios from "axios";

setGlobalOptions({ maxInstances: 10 });

admin.initializeApp();

export { cleanupExpiredMessages } from "./chatCleanup";

const LINKEDIN_CLIENT_ID     = "77dmornrlbbut2";
const LINKEDIN_CLIENT_SECRET = "WPL_AP1.BUyABZ2tVdlSmjxW.veGqUQ==";

// Exchange LinkedIn auth code for access token + user profile, return Firebase custom token
export const linkedinAuth = onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.status(204).send(""); return; }

  const { code, redirectUri } = req.body;
  if (!code || !redirectUri) {
    res.status(400).json({ error: "Missing code or redirectUri" });
    return;
  }

  try {
    // 1. Exchange code for access token
    const tokenRes = await axios.post(
      "https://www.linkedin.com/oauth/v2/accessToken",
      new URLSearchParams({
        grant_type:    "authorization_code",
        code,
        redirect_uri:  redirectUri,
        client_id:     LINKEDIN_CLIENT_ID,
        client_secret: LINKEDIN_CLIENT_SECRET,
      }).toString(),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );
    const accessToken = tokenRes.data.access_token;

    // 2. Get user profile (OpenID Connect)
    const profileRes = await axios.get("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const profile = profileRes.data;

    const uid   = `linkedin:${profile.sub}`;
    const name  = profile.name  ?? profile.given_name ?? "LinkedIn User";
    const email = profile.email ?? "";
    const photo = profile.picture ?? "";

    // 3. Create/update Firebase user
    try {
      await admin.auth().updateUser(uid, { displayName: name, email: email || undefined, photoURL: photo || undefined });
    } catch {
      await admin.auth().createUser({ uid, displayName: name, email: email || undefined, photoURL: photo || undefined });
    }

    // 4. Create custom token
    const customToken = await admin.auth().createCustomToken(uid, { name, email, photo });

    res.json({ customToken, name, email, photo });
  } catch (error: any) {
    console.error("LinkedIn auth error:", error?.response?.data ?? error.message);
    res.status(500).json({ error: "LinkedIn authentication failed" });
  }
});
