//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { useContext, useEffect, useState } from 'react';

import { Dashboard } from './components/dashboard/Dashboard';
import { DeskBooking } from './components/desk-booking/DeskBooking';
import { useAuth } from './hooks/auth.context';
import { ThemeContext } from './hooks/theme.context';
import { getRayfinClient } from './lib/rayfin-client';

function App() {
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const { session } = useAuth();
  const [page, setPage] = useState<'sales' | 'desks'>('sales');
  const [clientEmail, setClientEmail] = useState<string | null>(null);
  const signedInEmail =
    session?.user?.email?.trim() || clientEmail?.trim() || null;

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void (async () => {
      try {
        const client = await getRayfinClient();
        const current = client.auth.getSession().user?.email?.trim() || null;
        if (cancelled) return;
        setClientEmail(current);
        unsubscribe = client.auth.onSessionChange((next) => {
          setClientEmail(next?.user?.email?.trim() || null);
        });
      } catch {
        if (!cancelled) setClientEmail(null);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-300 px-400 py-300 sm:px-600">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-400">
            <span className="font-heading text-400 font-semibold tracking-tight">
              Fielmann
            </span>
            <nav aria-label="Hauptnavigation" className="flex items-center gap-100">
              <button
                type="button"
                aria-current={page === 'desks' ? 'page' : undefined}
                onClick={() => setPage('desks')}
                className={`rounded-md px-300 py-200 text-300 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  page === 'desks'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                Schreibtischbuchung
              </button>
              <button
                type="button"
                aria-current={page === 'sales' ? 'page' : undefined}
                onClick={() => setPage('sales')}
                className={`rounded-md px-300 py-200 text-300 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  page === 'sales'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                Verkaufsübersicht
              </button>
            </nav>
          </div>
          <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-300">
            {signedInEmail ? (
              <p
                className="rounded-md border border-border bg-muted/60 px-300 py-200 text-300 text-foreground"
                title={signedInEmail}
              >
                <span className="text-muted-foreground">Angemeldet </span>
                <span className="font-semibold">{signedInEmail}</span>
              </p>
            ) : (
              <p className="text-200 text-muted-foreground">Angemeldet</p>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-md border border-border bg-card px-300 py-200 text-300 font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isDark ? 'Hellmodus' : 'Dunkelmodus'}
            </button>
          </div>
        </div>
      </header>
      {page === 'sales' ? <Dashboard /> : <DeskBooking />}
    </div>
  );
}

export default App;
