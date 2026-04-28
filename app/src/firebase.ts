import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

const requiredFirebaseEnvKeys = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID"
] as const;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const firebaseMissingKeys = requiredFirebaseEnvKeys.filter((key) => !import.meta.env[key]);
export const firebaseConfigReady = firebaseMissingKeys.length === 0;

const app = initializeApp(
  firebaseConfigReady
    ? firebaseConfig
    : {
        projectId: "stavion-local-preview",
        apiKey: "missing",
        appId: "missing",
        authDomain: "missing"
      }
);

export const auth = firebaseConfigReady ? getAuth(app) : (null as unknown as ReturnType<typeof getAuth>);
export const db = firebaseConfigReady ? getFirestore(app) : (null as unknown as ReturnType<typeof getFirestore>);
export const functions = firebaseConfigReady
  ? getFunctions(app, "europe-west1")
  : (null as unknown as ReturnType<typeof getFunctions>);
export const googleProvider = firebaseConfigReady
  ? new GoogleAuthProvider()
  : (null as unknown as GoogleAuthProvider);
