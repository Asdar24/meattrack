import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

export const firebaseConfig = {
  apiKey: "AIzaSyDLX8E4DQIFrJjNfRss1TBOvO7PDZMR8H0",
  authDomain: "sistemmonitoring-c4baa.firebaseapp.com",
  projectId: "sistemmonitoring-c4baa",
  storageBucket: "sistemmonitoring-c4baa.firebasestorage.app",
  messagingSenderId: "905498422881",
  appId: "1:905498422881:web:0f752c46b557dff89f4420",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);