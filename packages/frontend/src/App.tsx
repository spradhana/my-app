//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { useState } from 'react';

import { Dashboard } from './components/dashboard/Dashboard';
import { DeskBooking } from './components/desk-booking/DeskBooking';
import { ThemeContext } from './hooks/theme.context';
import { useContext } from 'react';

function App() {
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const [page, setPage] = useState<'sales' | 'desks'>('sales');

  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-300 px-400 py-300 sm:px-600">
          <div className="flex items-center gap-400">
            <span className="font-heading text-400 font-semibold tracking-tight">
              Fielmann
            </span>
            <nav aria-label="Main navigation" className="flex items-center gap-100">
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
                Desk Booking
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
                Sales Overview
              </button>
            </nav>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-md border border-border bg-card px-300 py-200 text-300 font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isDark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </header>
      {page === 'sales' ? <Dashboard /> : <DeskBooking />}
    </div>
  );
}

export default App;
