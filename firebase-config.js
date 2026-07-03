/*
 * ⚙️ CONFIGURACIÓN DE LA NUBE (opcional)
 *
 * La app funciona 100% sin tocar este archivo: tus carritos se guardan en tu
 * teléfono y podés compartir COPIAS por link o WhatsApp.
 *
 * Si además querés CARRITOS COMPARTIDOS EN VIVO (dos o más personas viendo el
 * mismo carrito y enterándose al instante cuando alguien agarra un producto),
 * seguí los pasos de la sección "Carritos compartidos en vivo" del README.md
 * (lleva ~10 minutos y es gratis) y pegá acá abajo la configuración de tu
 * proyecto de Firebase, así:
 *
 * window.FIREBASE_CONFIG = {
 *   apiKey: "AIza....",
 *   authDomain: "tu-proyecto.firebaseapp.com",
 *   projectId: "tu-proyecto",
 *   storageBucket: "tu-proyecto.appspot.com",
 *   messagingSenderId: "1234567890",
 *   appId: "1:1234567890:web:abc123"
 * };
 */
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDbxzJhkIPy4IpwaEKmToYBEVd5ydic6tg",
  authDomain: "carrito-b8c4a.firebaseapp.com",
  projectId: "carrito-b8c4a",
  storageBucket: "carrito-b8c4a.firebasestorage.app",
  messagingSenderId: "41785363080",
  appId: "1:41785363080:web:2fa833e2bc12f2e0212d3d"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
