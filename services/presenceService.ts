import { ref, onValue, set, onDisconnect, serverTimestamp, off } from "firebase/database";
import { rtdb } from "./firebase";
import type { User } from "firebase/auth";

let currentUid: string | null = null;
let connectedRef: ReturnType<typeof ref> | null = null;
let heartbeatInterval: any = null;

/**
 * Initialise presence tracking for an authenticated user.
 * Writes a session node to `presence/{uid}`, registers an
 * `onDisconnect()` handler, and starts a periodic heartbeat.
 */
export function initPresence(user: User): void {
  if (!rtdb || !user?.uid) return;

  // Prevent double-init for the same user
  if (currentUid === user.uid) return;
  currentUid = user.uid;

  const userPresenceRef = ref(rtdb, `presence/${user.uid}`);
  connectedRef = ref(rtdb, ".info/connected");

  onValue(connectedRef, (snap) => {
    if (snap.val() === true) {
      // Set up onDisconnect first to guarantee cleanup
      onDisconnect(userPresenceRef)
        .remove()
        .then(() => {
          // Write initial presence data
          set(userPresenceRef, {
            email: user.email || "unknown",
            displayName: user.displayName || user.email?.split("@")[0] || "Teacher",
            photoURL: user.photoURL || null,
            connectedAt: serverTimestamp(),
            lastActive: serverTimestamp(),
            currentContext: "Dashboard",
            online: true,
          });
        })
        .catch((err) => console.warn("[Presence] onDisconnect setup failed:", err));

      // Start periodic heartbeat every 30 seconds
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      heartbeatInterval = setInterval(() => {
        if (!rtdb || !currentUid) return;
        set(ref(rtdb, `presence/${currentUid}/lastActive`), serverTimestamp()).catch(() => {});
      }, 30000);
    }
  });

  // Handle tab closing or unmount
  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", () => {
      disconnectPresence();
    });
  }
}

/**
 * Update the user's current context (which screen they're on).
 */
export function updatePresenceContext(context: string): void {
  if (!rtdb || !currentUid) return;

  set(ref(rtdb, `presence/${currentUid}/currentContext`), context).catch(() => {});
  set(ref(rtdb, `presence/${currentUid}/lastActive`), serverTimestamp()).catch(() => {});
}

/**
 * Manually remove the presence node (called on sign-out).
 */
export function disconnectPresence(): void {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }

  if (!rtdb || !currentUid) return;

  const userPresenceRef = ref(rtdb, `presence/${currentUid}`);
  set(userPresenceRef, null).catch(() => {});

  if (connectedRef) {
    off(connectedRef);
    connectedRef = null;
  }

  currentUid = null;
}
