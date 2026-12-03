import { useMemo } from 'react';

import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';

import { useSemanticModelQuery } from '@/hooks/use-semantic-model-query';
import { toDataTable } from '@/lib/to-data-table';
import { withMarkColor } from '@/lib/with-mark-color';
import {
  salesTrend,
  salesTrendVegaLiteSpec,
} from '@/queries/overview/sales-trend';

import { QueryState } from './query-state';

interface SalesTrendChartProps {
  selectedCountry?: string | null;
}

export function SalesTrendChart({
  selectedCountry = null,
}: SalesTrendChartProps) {
  const theme = useCssTheme();
  const { connection, query, columnMetadata } = salesTrend(
    selectedCountry ? { countries: [selectedCountry] } : undefined
  );
  const coloredSpec = useMemo(
    () => withMarkColor(salesTrendVegaLiteSpec, theme.brandBackground),
    [theme.brandBackground]
  );
  const { data, isLoading, error } = useSemanticModelQuery({ connection, query });

  const queryError =
    data?.status === 'error' ? data.error.message : undefined;
  const dataTable =
    data?.status === 'success'
      ? toDataTable(data.table, columnMetadata)
      : undefined;

  return (
    <section className="rounded-xl border border-border/80 bg-card p-500">
      <header className="mb-400">
        <h2 className="font-heading text-500 font-semibold tracking-tight">
          Monthly created sales
        </h2>
        <p className="mt-100 text-300 text-muted-foreground">
          {selectedCountry
            ? `Last 12 months · filtered to ${selectedCountry}`
            : 'Last 12 months from OneBigData'}
        </p>
      </header>
      <QueryState
        isLoading={isLoading}
        error={error}
        queryError={queryError}
        loadingLabel="Loading sales trend…"
        className="min-h-[280px]"
      >
        {dataTable ? (
          <div className="min-h-[280px] w-full">
            <VegaVisual
              spec={coloredSpec}
              data={dataTable}
              theme={theme}
            />
          </div>
        ) : null}
      </QueryState>
    </section>
  );
}
