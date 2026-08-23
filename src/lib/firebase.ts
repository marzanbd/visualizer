import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, query, where, getDocs, orderBy, limit } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyD3pgYXXsjbhkMt-16sFW1jAwQwKxm3yEs",
  authDomain: "visualizer-of.firebaseapp.com",
  projectId: "visualizer-of",
  storageBucket: "visualizer-of.firebasestorage.app",
  messagingSenderId: "736400525556",
  appId: "1:736400525556:web:405bd40e3a2027637e36a1",
  measurementId: "G-G6WZGVQNEL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Analytics (only initialized if supported in the environment)
let analytics = null;
isSupported().then((supported) => {
  if (supported) {
    analytics = getAnalytics(app);
  }
});

export { app, auth, db, analytics, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, doc, setDoc, getDoc, collection, addDoc, query, where, getDocs, orderBy, limit };
