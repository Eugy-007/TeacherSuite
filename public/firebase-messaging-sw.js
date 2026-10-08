importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  projectId: "my-school-system-de2e7",
  appId: "1:1015732469737:web:cf9f88c4cad0698ae2d578",
  apiKey: "AIzaSyD5dPI3s6ewcNKtIz8I2d5rRANBXviCwdY",
  authDomain: "my-school-system-de2e7.firebaseapp.com",
  messagingSenderId: "1015732469737",
  storageBucket: "my-school-system-de2e7.firebasestorage.app"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  // Optional: customize notification here if needed, but Firebase handles standard display.
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.link || event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          try {
            client.postMessage({
              type: 'DEEP_LINK_NAVIGATE',
              url: urlToOpen
            });
          } catch (e) {
            console.error('Error posting deep link to client:', e);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
