// This file can be replaced during build by using the `fileReplacements` array.
// `ng build` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  facebookAppId: '2573281749740842',
  facebookClientToken: 'cb222e74663fab77aa8ff81badc1cd66',
  // Free Cloudinary account used for chat image/video uploads (unsigned
  // preset - see README/setup notes for how to create one). Replace both
  // values with your own cloud name + unsigned upload preset name.
  cloudinary: {
    cloudName: 'dphuevs2q',
    uploadPreset: 'luxe_chat_media',
  },
  firebaseConfig: {
    apiKey: "AIzaSyCxzeqE036_W2kB4zv5PGitQZXIbX42fH0",
    authDomain: "create-805a8.firebaseapp.com",
    projectId: "create-805a8",
    storageBucket: "create-805a8.firebasestorage.app",
    messagingSenderId: "480887657768",
    appId: "1:480887657768:web:1b340952aab5f1914a6c1d",
    measurementId: "G-2DZ0879T6S",
    vapidKey: "BGK3NxKzu7jGHrRCkeaP9O_24zPJ8HLeIAmirqWS0x7XVxLeG-vrU9V6CJPpuqL7h3EwTKAUR1vXLCson_RGNR0"
  },
  // STUN-only ICE config for WebRTC calls - no TURN server configured, so
  // calls between peers on restrictive/symmetric NATs may fail to connect.
  rtcConfig: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/plugins/zone-error';  // Included with Angular CLI.
