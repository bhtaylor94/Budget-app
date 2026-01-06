// firebase-sync.js
// Cross-device sync using Firebase Realtime Database
// 
// SETUP INSTRUCTIONS:
// 1. Go to https://console.firebase.google.com
// 2. Create a new project (free tier is plenty for personal use)
// 3. Go to "Realtime Database" → Create Database → Start in Test Mode
// 4. Go to Project Settings → Your Apps → Web → Register App
// 5. Copy your config values below
// 6. Add "firebase": "^10.7.0" to package.json dependencies

import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, off } from 'firebase/database';

// TODO: Replace with your Firebase config from the Firebase Console
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Generate a simple user ID (or use Firebase Auth for proper auth)
const getUserId = () => {
  let userId = localStorage.getItem('budget-user-id');
  if (!userId) {
    userId = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('budget-user-id', userId);
  }
  return userId;
};

let app = null;
let db = null;

// Initialize Firebase (call once on app start)
export const initFirebase = () => {
  if (firebaseConfig.apiKey === "YOUR_API_KEY") {
    console.warn('Firebase not configured - using localStorage only');
    return false;
  }
  try {
    app = initializeApp(firebaseConfig);
    db = getDatabase(app);
    return true;
  } catch (e) {
    console.error('Firebase init error:', e);
    return false;
  }
};

// Storage helper with Firebase sync
export const cloudStorage = {
  // Get data - tries Firebase first, falls back to localStorage
  get: async (key) => {
    // Always return localStorage immediately for fast loading
    const local = localStorage.getItem(`budget-${key}`);
    return local ? JSON.parse(local) : null;
  },

  // Set data - saves to both localStorage AND Firebase
  set: async (key, value) => {
    const json = JSON.stringify(value);
    
    // Always save locally first (instant)
    localStorage.setItem(`budget-${key}`, json);
    
    // Then sync to Firebase if configured
    if (db) {
      try {
        const userId = getUserId();
        await set(ref(db, `users/${userId}/${key}`), value);
      } catch (e) {
        console.error('Firebase sync error:', e);
      }
    }
  },

  // Subscribe to real-time updates from other devices
  subscribe: (key, callback) => {
    if (!db) return () => {};
    
    const userId = getUserId();
    const dataRef = ref(db, `users/${userId}/${key}`);
    
    const unsubscribe = onValue(dataRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        // Update localStorage with cloud data
        localStorage.setItem(`budget-${key}`, JSON.stringify(data));
        callback(data);
      }
    });
    
    // Return cleanup function
    return () => off(dataRef);
  }
};

// Simple localStorage-only storage (no Firebase)
export const localOnlyStorage = {
  get: async (key) => {
    try {
      const item = localStorage.getItem(`budget-${key}`);
      return item ? JSON.parse(item) : null;
    } catch { return null; }
  },
  set: async (key, value) => {
    try {
      localStorage.setItem(`budget-${key}`, JSON.stringify(value));
    } catch (e) { console.error('Storage error:', e); }
  },
  subscribe: () => () => {} // No-op for local storage
};

// Export the appropriate storage based on Firebase availability
export const storage = db ? cloudStorage : localOnlyStorage;
