import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import { GlobalToastProvider } from './components/GlobalToastContext';
import { GlobalDialogProvider } from './components/GlobalDialogContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <GlobalToastProvider>
    <GlobalDialogProvider>
      <App />
    </GlobalDialogProvider>
  </GlobalToastProvider>
);