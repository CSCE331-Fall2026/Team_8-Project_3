import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from './context/AuthContext.tsx';

import './index.css'
import './lib/i18n'
import App from './App.tsx'

// Translations for a non-English language load from the backend before the first render.
// The fallback can't be translated yet, so it's language-neutral.
const loading = (
  <p role="status" aria-label="Loading" className="min-h-screen grid place-items-center text-muted-foreground">
    …
  </p>
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={loading}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </Suspense>
  </StrictMode>
);
