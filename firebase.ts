
import { initializeApp } from "firebase/app";
// Use namespace import for auth to resolve member access errors
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "chatagenda-e7a8f.firebaseapp.com",
  projectId: "chatagenda-e7a8f",
  storageBucket: "chatagenda-e7a8f.appspot.com",
  messagingSenderId: "484708756182",
  appId: "1:484708756182:web:dfd22e7429ce5e8f9af777",
};

const app = initializeApp(firebaseConfig);
// Access getAuth via namespace
export const auth = firebaseAuth.getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "us-central1");
