import { useSemanticModelQuery } from '@/hooks/use-semantic-model-query';
import { kpiSummary } from '@/queries/overview/kpi-summary';

import { QueryState } from './query-state';

function formatCompact(value: unknown, fractionDigits = 0): string {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: fractionDigits,
  }).format(n);
}

const KPI_DEFS = [
  {
    key: 'CreatedSalesUnits',
    label: 'Erstellte Verkäufe',
    hint: 'Einheiten',
    format: (v: unknown) => formatCompact(v),
  },
  {
    key: 'OpenStores',
    label: 'Offene Filialen',
    hint: 'Anzahl',
    format: (v: unknown) => formatCompact(v),
  },
  {
    key: 'PLGroupRevenueEUR',
    label: 'P&L-Umsatz',
    hint: 'EUR',
    format: (v: unknown) => formatCompact(v, 1),
  },
  {
    key: 'MAGEWIndex',
    label: 'MAGEW-Index',
    hint: 'Produktivität',
    format: (v: unknown) => formatCompact(v, 1),
  },
] as const;

interface KpiStripProps {
  selectedCountry?: string | null;
}

export function KpiStrip({ selectedCountry = null }: KpiStripProps) {
  const { connection, query } = kpiSummary(
    selectedCountry ? { countries: [selectedCountry] } : undefined
  );
  const { data, isLoading, error } = useSemanticModelQuery({ connection, query });

  const queryError =
    data?.status === 'error' ? data.error.message : undefined;
  const row =
    data?.status === 'success'
      ? Object.fromEntries(
          data.table.columns.map((col, index) => [
            col.name.replace(/^\[|\]$/g, ''),
            data.table.rows[0]?.[index],
          ])
        )
      : undefined;

  return (
    <QueryState
      isLoading={isLoading}
      error={error}
      queryError={queryError}
      loadingLabel="KPIs werden geladen…"
      className="min-h-28"
    >
      <div className="grid gap-300 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_DEFS.map((kpi) => (
          <article
            key={kpi.key}
            className="rounded-xl border border-border/80 bg-card px-500 py-400 shadow-[0_1px_0_rgba(15,23,42,0.04)]"
          >
            <p className="text-200 font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {kpi.label}
            </p>
            <p className="mt-200 font-numeric text-hero-800 font-semibold tracking-tight text-foreground">
              {row ? kpi.format(row[kpi.key]) : '—'}
            </p>
            <p className="mt-100 text-200 text-muted-foreground">{kpi.hint}</p>
          </article>
        ))}
      </div>
    </QueryState>
  );
}
