import { initializeApp } from "firebase/app";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAXIkR5dTNsPvMFORr0o2oR0IwazxZJdjE",
  authDomain: "gastos-app-cca7f.firebaseapp.com",
  projectId: "gastos-app-cca7f",
  storageBucket: "gastos-app-cca7f.firebasestorage.app",
  messagingSenderId: "1097533511988",
  appId: "1:1097533511988:web:9af4a86d76210b2f15ad61"
};

const app = initializeApp(firebaseConfig);
// Caché local persistente: la app muestra datos y acepta registros sin conexión,
// y Firestore los sincroniza cuando vuelve la red.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
export const auth = getAuth(app);
export const proveedorGoogle = new GoogleAuthProvider();