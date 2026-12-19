import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBIZl7NxIlGARSR5CeJLHV3oq_D1zhZItk',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'health-962a2.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'health-962a2',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'health-962a2.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_SENDER_ID || '1072356982194',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1072356982194:web:f8f67fe71eb1fb637138ab',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://health-962a2-default-rtdb.firebaseio.com',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export default app;
