import { onSchedule } from "firebase-functions/scheduler";
import * as admin from "firebase-admin";

// Sweeps every chat's messages subcollection (via a collection-group query -
// see firestore.indexes.json for the required index) and hard-deletes any
// message whose disappearing-messages `expiresAt` has passed. Hard-deletes
// rather than field-clearing (unlike deleteMessageForEveryone) since
// disappearing messages should leave no trace, matching WhatsApp. Runs under
// the Admin SDK, so it bypasses firestore.rules entirely.
//
// Hourly is enough lag given the shortest duration users can pick is 24h
// (see ChatService.setDisappearingDuration) - in the meantime, each client
// also filters expired-but-not-yet-swept messages out of its own view (see
// ChatService.listenMessages), so nothing stale is ever shown.
export const cleanupExpiredMessages = onSchedule("every 60 minutes", async () => {
  const db = admin.firestore();
  const now = admin.firestore.Timestamp.now();
  const BATCH_LIMIT = 400; // stay under Firestore's 500-writes-per-batch cap

  let deletedTotal = 0;
  for (;;) {
    const snap = await db
      .collectionGroup("messages")
      .where("expiresAt", "<=", now)
      .limit(BATCH_LIMIT)
      .get();

    if (snap.empty) break;

    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    deletedTotal += snap.docs.length;

    if (snap.docs.length < BATCH_LIMIT) break;
  }

  console.log(`cleanupExpiredMessages: deleted ${deletedTotal} expired message(s).`);
});
