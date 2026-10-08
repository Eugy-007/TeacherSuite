import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, collection, addDoc, doc, getDoc, setDoc, query, where, getDocs, limit, orderBy, enableMultiTabIndexedDbPersistence, enableIndexedDbPersistence } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getRemoteConfig } from "firebase/remote-config";
import { getDatabase } from "firebase/database";
import { getMessaging, getToken, onMessage } from "firebase/messaging";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { LessonPlan, FlashcardDeck } from "../types";
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Use the named database ID from config, falling back to the default if not specified
const databaseId = (firebaseConfig as any).firestoreDatabaseId || '(default)';
export const db = getFirestore(app, databaseId); // CRITICAL: Must use named DB ID

if (typeof window !== "undefined") {
  enableMultiTabIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn("Multiple tabs open, persistence can only be enabled in one tab at a time.");
    } else if (err.code === 'unimplemented') {
      console.warn("The current browser does not support all of the features required to enable persistence");
    } else {
      enableIndexedDbPersistence(db).catch((e) => console.warn("Persistence enable failed:", e));
    }
  });
}
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1');
export const rtdb = getDatabase(app);

export const messaging = typeof window !== "undefined" ? (() => {
  try {
    return getMessaging(app);
  } catch (e) {
    console.warn("Messaging not supported or blocked", e);
    return null;
  }
})() : null;

export const requestFCMToken = async (uid: string) => {
  if (!messaging) return null;
  try {
    const token = await getToken(messaging, { 
      vapidKey: "BDZXXnxLNoyvvigXGhfhFDJrjmW1_wyX2fXXdPHcPnCrbf5EoBuLjjxzExrY32LjfW3yN8UC7i4ftuixLAMlSks" 
    });
    console.log("FCM Token:", token);
    
    if (uid && token) {
      // Save token to user document
      const userRef = doc(db, "users", uid);
      await setDoc(userRef, {
        fcmToken: token,
        fcmTokenUpdatedAt: new Date().toISOString()
      }, { merge: true });
    }

    return token;
  } catch (error) {
    console.error("An error occurred while retrieving token. ", error);
    return null;
  }
};

export const remoteConfig = typeof window !== "undefined" ? (() => {
  const rc = getRemoteConfig(app);
  // Set fetch interval to 10 seconds to ensure the admin dashboard and app reflect changes quickly
  rc.settings.minimumFetchIntervalMillis = 10000; 
  rc.defaultConfig = {
    enable_ai_planner: true,
    enable_termly_sync: true,
    enable_handwriting_ocr: true,
    maintenance_mode: false,
    global_announcement: "",
    free_tier_limit: 3,
    ai_system_prompt: "You are an expert Ghanaian educator.",
    ai_model: "gemini-2.5-flash",
  };
  return rc;
})() : null;

// Initialize App Check with the reCAPTCHA Enterprise site key
// Pass debug token for local development
if (typeof window !== "undefined") {
  // Bypass AppCheck token enforcement in non-production environments
  if (process.env.NODE_ENV !== 'production') {
    (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  } else {
    (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.MODE !== "production";
  }
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider('6LeA9P8sAAAAAP94MlN4p7JlyTjHyqege9jhrPVJ'),
      isTokenAutoRefreshEnabled: true
    });
  } catch (error) {
    console.warn("App Check failed to initialize (likely blocked by an extension). Continuing without it.", error);
  }
}

// if (typeof window !== 'undefined' && window.location.hostname === "localhost") {
//   connectFunctionsEmulator(functions, "127.0.0.1", 5001);
// }

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Saves a lesson plan to a public shared collection.
 */
export const saveSharedPlan = async (plan: LessonPlan): Promise<string> => {
  if (!db) throw new Error("Firebase not initialized");
  try {
    const docRef = await addDoc(collection(db, "shared_plans"), {
      plan,
      createdAt: new Date().toISOString(),
      ownerId: auth.currentUser?.uid || null
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'shared_plans');
    throw error;
  }
};

/**
 * Retrieves a shared lesson plan by its ID.
 */
export const getSharedPlan = async (id: string): Promise<LessonPlan | null> => {
  if (!db) throw new Error("Firebase not initialized");
  try {
    const docSnap = await getDoc(doc(db, "shared_plans", id));
    if (docSnap.exists()) {
      return docSnap.data().plan as LessonPlan;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `shared_plans/${id}`);
    throw error;
  }
};

/**
 * Saves a flashcard deck to the user's flashcard_decks collection.
 */
export const saveFlashcardDeck = async (deck: FlashcardDeck): Promise<string> => {
  if (!db) throw new Error("Firebase not initialized");
  if (!auth.currentUser) throw new Error("User not authenticated");
  
  try {
    const q = query(
      collection(db, "flashcard_decks"),
      where("teacherId", "==", auth.currentUser.uid),
      where("topic", "==", deck.topic),
      limit(1)
    );
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const docId = querySnapshot.docs[0].id;
      await setDoc(doc(db, "flashcard_decks", docId), {
        ...deck,
        teacherId: auth.currentUser.uid,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      return docId;
    } else {
      const docRef = await addDoc(collection(db, "flashcard_decks"), {
        ...deck,
        teacherId: auth.currentUser.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      return docRef.id;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'flashcard_decks');
    throw error;
  }
};

/**
 * Retrieves a flashcard deck by topic for the current user.
 */
export const getFlashcardDeck = async (topic: string): Promise<FlashcardDeck | null> => {
  if (!db) return null;
  if (!auth.currentUser) return null;
  
  try {
    const q = query(
      collection(db, "flashcard_decks"),
      where("teacherId", "==", auth.currentUser.uid),
      where("topic", "==", topic),
      limit(1)
    );
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const data = querySnapshot.docs[0].data();
      return { id: querySnapshot.docs[0].id, ...data } as FlashcardDeck;
    }
    return null;
  } catch (error) {
    console.error("Error fetching flashcard deck:", error);
    return null;
  }
};

/**
 * Retrieves all flashcard decks for the current user.
 */
export const getAllFlashcardDecks = async (): Promise<FlashcardDeck[]> => {
  if (!db) return [];
  if (!auth.currentUser) return [];
  
  try {
    const q = query(
      collection(db, "flashcard_decks"),
      where("teacherId", "==", auth.currentUser.uid)
    );
    const querySnapshot = await getDocs(q);
    const decks = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FlashcardDeck));
    
    // Sort client-side so we don't exclude decks missing the updatedAt field
    return decks.sort((a, b) => {
      const dateA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const dateB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return dateB - dateA;
    });
  } catch (error) {
    console.error("Error fetching all flashcard decks:", error);
    return [];
  }
};

/**
 * Saves an interactive module.
 */
export const saveInteractiveModule = async (module: import('../types').InteractiveModule): Promise<string> => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("User not authenticated");
    const docId = module.id || crypto.randomUUID();
    const data = {
      ...module,
      id: docId,
      teacherId: user.uid,
      updatedAt: Date.now()
    };

    await setDoc(doc(db, "interactive_modules", docId), data);
    return docId;
  } catch (error: any) {
    handleFirestoreError(error, OperationType.WRITE, 'interactive_modules');
    throw error;
  }
};

/**
 * Retrieves an interactive module by topic and optionally gradeLevel.
 */
export const getInteractiveModule = async (topic: string, gradeLevel?: string): Promise<import('../types').InteractiveModule | null> => {
  try {
    const user = auth.currentUser;
    if (!user) return null;

    let q;
    if (gradeLevel) {
      q = query(
        collection(db, "interactive_modules"),
        where("teacherId", "==", user.uid),
        where("topic", "==", topic),
        where("gradeLevel", "==", gradeLevel)
      );
    } else {
      q = query(
        collection(db, "interactive_modules"),
        where("teacherId", "==", user.uid),
        where("topic", "==", topic)
      );
    }

    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const data = querySnapshot.docs[0].data();
      return { id: querySnapshot.docs[0].id, ...data } as import('../types').InteractiveModule;
    }
    return null;
  } catch (error) {
    console.error("Error fetching interactive module:", error);
    return null;
  }
};

/**
 * Retrieves all interactive modules for the current user.
 */
export const getAllInteractiveModules = async (): Promise<import('../types').InteractiveModule[]> => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("User not authenticated");

    const q = query(
      collection(db, "interactive_modules"),
      where("teacherId", "==", user.uid)
    );

    const querySnapshot = await getDocs(q);
    const modules = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as import('../types').InteractiveModule));
    
    // Sort descending by created/updated time
    return modules.sort((a, b) => {
      const timeA = a.createdAt || 0;
      const timeB = b.createdAt || 0;
      return Number(timeB) - Number(timeA);
    });
  } catch (error: any) {
    handleFirestoreError(error, OperationType.GET, 'interactive_modules');
    throw error;
  }
};

export const getClasses = async () => {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be signed in to fetch classes');
  try {
    const q = query(
      collection(db, 'classes'),
      where("teacherId", "==", user.uid)
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as import('../types').ClassDef));
  } catch (error: any) {
    handleFirestoreError(error, OperationType.GET, 'classes');
    throw error;
  }
};
