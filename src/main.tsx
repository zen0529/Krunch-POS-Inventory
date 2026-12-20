import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './index.css';
import { parseClientEnv } from './lib/env';

const root = createRoot(document.getElementById('root')!);
let configured = true;
try {
  parseClientEnv(import.meta.env);
} catch {
  configured = false;
}
if (configured)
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
          <h1 className="text-2xl font-bold">Unable to load Krunch</h1>
          <p role="alert">
            The application could not load. Check your connection and reload to
            try again.
          </p>
          <button
            className="min-h-11 rounded-md bg-primary-solid px-4 text-white"
            onClick={() => window.location.reload()}
          >
            Reload application
          </button>
        </main>,
      );
    });
else
  root.render(
    <main className="mx-auto max-w-lg space-y-4 p-8">
      <h1 className="text-2xl font-bold">Krunch setup required</h1>
      <p role="alert">
        Check the public Supabase configuration in .env.local and reload. Use a
        publishable key; never a secret or service-role key.
      </p>
    </main>,
  );
