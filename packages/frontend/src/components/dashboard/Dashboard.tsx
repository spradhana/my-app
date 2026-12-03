import { useState } from 'react';

import { KpiStrip } from './KpiStrip';
import { SalesByCountry } from './SalesByCountry';
import { SalesTrendChart } from './SalesTrendChart';

export function Dashboard() {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);

  return (
    <div className="min-h-full bg-[radial-gradient(1200px_600px_at_10%_-10%,rgba(15,118,110,0.12),transparent),radial-gradient(900px_500px_at_90%_0%,rgba(15,23,42,0.08),transparent)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-600 px-400 py-600 sm:px-600">
        <header className="flex flex-wrap items-end justify-between gap-400 border-b border-border/70 pb-500">
          <div>
            <p className="text-200 font-semibold uppercase tracking-[0.14em] text-primary">
              OneBigData
            </p>
            <h1 className="mt-200 flex flex-wrap items-baseline gap-x-300 gap-y-100 font-heading text-hero-800 font-semibold tracking-tight">
              <span className="font-display title-glossy">
                Store performance
              </span>
              <span
                className="text-hero-700 font-medium text-primary"
                lang="zh-Hans"
              >
                门店业绩
              </span>
            </h1>
            <p className="mt-200 max-w-2xl text-300 text-muted-foreground">
              Live KPIs and trends from the Fabric semantic model — sales units,
              open stores, and P&L group revenue.
              {selectedCountry
                ? ` Filtered to ${selectedCountry}.`
                : ''}
            </p>
          </div>
        </header>

        <KpiStrip selectedCountry={selectedCountry} />
        <SalesTrendChart selectedCountry={selectedCountry} />
        <SalesByCountry
          selectedCountry={selectedCountry}
          onCountryChange={setSelectedCountry}
        />
      </div>
    </div>
  );
}
