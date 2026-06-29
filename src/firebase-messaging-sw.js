importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCxzeqE036_W2kB4zv5PGitQZXIbX42fH0",
  authDomain: "create-805a8.firebaseapp.com",
  projectId: "create-805a8",
  storageBucket: "create-805a8.firebasestorage.app",
  messagingSenderId: "480887657768",
  appId: "1:480887657768:web:1b340952aab5f1914a6c1d",
  measurementId: "G-2DZ0879T6S"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    icon: '/assets/icon/favicon.png'
  });
});
