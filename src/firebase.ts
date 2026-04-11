import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDkV0etQzPbaDlhdWNUaZHztWUuTE_78eE",
  authDomain: "wedflow-jd-a7f9d.firebaseapp.com",
  projectId: "wedflow-jd-a7f9d",
  storageBucket: "wedflow-jd-a7f9d.appspot.com",
  messagingSenderId: "260608919253",
  appId: "1:260608919253:web:80ef99f4f247b2b132845c"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;