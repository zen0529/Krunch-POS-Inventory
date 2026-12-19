import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './index.css';

const root = createRoot(document.getElementById('root')!);
// Load after env validation so configuration failures render a useful screen.
void import('./app/App')
  .then(({ App }) =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch(() => {
    root.render(
      <main className="mx-auto max-w-lg space-y-4 p-8">
        <h1 className="text-2xl font-bold">Krunch setup required</h1>
        <p role="alert">
          Check the public Supabase configuration in .env.local and reload. Use
          a publishable key; never a secret or service-role key.
        </p>
      </main>,
    );
  });
