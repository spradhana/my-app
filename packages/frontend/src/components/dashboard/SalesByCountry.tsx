import { useMemo } from 'react';

import { DataGrid } from '@microsoft/fabric-datagrid';
import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import type { InteractionEvent } from '@microsoft/fabric-visuals-core';

import { useSemanticModelQuery } from '@/hooks/use-semantic-model-query';
import { toDataTable } from '@/lib/to-data-table';
import {
  withCategoryHighlight,
  withMarkColor,
} from '@/lib/with-mark-color';
import {
  salesByCountry,
  salesByCountryVegaLiteSpec,
} from '@/queries/overview/sales-by-country';

import { QueryState } from './query-state';

interface SalesByCountryProps {
  selectedCountry?: string | null;
  onCountryChange?: (country: string | null) => void;
}

function countryFromInteraction(
  events: InteractionEvent[]
): string | null | undefined {
  for (const event of events) {
    if (event.action === 'clear') return null;

    if (event.action === 'select') {
      for (const selection of event.selections) {
        for (const predicate of selection.predicates) {
          if (
            predicate.type === 'set' &&
            predicate.name === 'dim_StoreProfileCountry' &&
            predicate.values.length > 0 &&
            typeof predicate.values[0] === 'string'
          ) {
            return predicate.values[0];
          }
        }
      }
    }
  }

  return undefined;
}

export function SalesByCountry({
  selectedCountry = null,
  onCountryChange,
}: SalesByCountryProps) {
  const theme = useCssTheme();
  const { connection, query, columnMetadata } = salesByCountry();
  const coloredSpec = useMemo(
    () =>
      withCategoryHighlight(
        withMarkColor(salesByCountryVegaLiteSpec, theme.brandBackground),
        'dim_StoreProfileCountry',
        selectedCountry
      ),
    [selectedCountry, theme.brandBackground]
  );
  const { data, isLoading, error } = useSemanticModelQuery({ connection, query });

  const queryError =
    data?.status === 'error' ? data.error.message : undefined;
  const dataTable =
    data?.status === 'success'
      ? toDataTable(data.table, columnMetadata)
      : undefined;

  const handleInteraction = (events: InteractionEvent[]) => {
    const next = countryFromInteraction(events);
    if (next !== undefined) onCountryChange?.(next);
  };

  return (
    <div className="grid gap-400 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <section className="rounded-xl border border-border/80 bg-card p-500">
        <header className="mb-400 flex flex-wrap items-start justify-between gap-300">
          <div>
            <h2 className="font-heading text-500 font-semibold tracking-tight">
              Verkäufe nach Land
            </h2>
            <p className="mt-100 text-300 text-muted-foreground">
              {selectedCountry
                ? `Dashboard gefiltert auf ${selectedCountry}`
                : 'Balken anklicken, um KPIs und Trend zu filtern'}
            </p>
          </div>
          {selectedCountry ? (
            <button
              type="button"
              onClick={() => onCountryChange?.(null)}
              className="rounded-md border border-border bg-background px-300 py-100 text-200 font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Filter zurücksetzen
            </button>
          ) : null}
        </header>
        <QueryState
          isLoading={isLoading}
          error={error}
          queryError={queryError}
          loadingLabel="Länderverkäufe werden geladen…"
          className="min-h-[320px]"
        >
          {dataTable ? (
            <div className="min-h-[320px] w-full">
              <VegaVisual
                spec={coloredSpec}
                data={dataTable}
                theme={theme}
                onInteraction={handleInteraction}
              />
            </div>
          ) : null}
        </QueryState>
      </section>

      <section className="rounded-xl border border-border/80 bg-card p-500">
        <header className="mb-400">
          <h2 className="font-heading text-500 font-semibold tracking-tight">
            Länderdetails
          </h2>
          <p className="mt-100 text-300 text-muted-foreground">
            Verkäufe, offene Filialen und P&L-Umsatz
          </p>
        </header>
        <QueryState
          isLoading={isLoading}
          error={error}
          queryError={queryError}
          loadingLabel="Ländertabelle wird geladen…"
          className="min-h-[320px]"
        >
          {dataTable ? (
            <div className="min-h-[320px] overflow-auto">
              <DataGrid
                data={dataTable}
                theme={theme}
                onInteraction={handleInteraction}
              />
            </div>
          ) : null}
        </QueryState>
      </section>
    </div>
  );
}
