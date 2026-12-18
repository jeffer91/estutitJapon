import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import * as fs from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-lite.js';
import {firebaseConfig} from './config.js';
export const db = fs.getFirestore(initializeApp(firebaseConfig));
export {fs};
