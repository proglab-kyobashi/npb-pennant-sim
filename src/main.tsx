import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary title="アプリの表示中にエラーが発生しました">
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
