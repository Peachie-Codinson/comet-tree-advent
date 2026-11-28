import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/newsreader/wght.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const Proof = lazy(() => import('./ui/Proof'));
const proof = new URLSearchParams(location.search).has('proof');
document.documentElement.classList.toggle('is-proof', proof);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {proof ? (
      <Suspense fallback={null}>
        <Proof />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
