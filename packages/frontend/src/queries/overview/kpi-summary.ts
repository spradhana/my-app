import type { ColumnMetadataMap } from '@/lib/to-data-table';
import { countryTreatasFilter } from '@/lib/dax-filters';

import baseQuery from './kpi-summary.dax?raw';

const connection = 'salesmodel';

/** Column metadata keyed by exact CLI column names. */
export const kpiSummaryColumnMetadata: ColumnMetadataMap = {
  '[CreatedSalesUnits]': {
    name: 'CreatedSalesUnits',
    displayName: 'Created sales (units)',
    format: '#,##0',
  },
  '[OpenStores]': {
    name: 'OpenStores',
    displayName: 'Open stores',
    format: '#,##0',
  },
  '[PLGroupRevenueEUR]': {
    name: 'PLGroupRevenueEUR',
    displayName: 'P&L group revenue (EUR)',
    format: '#,##0',
  },
  '[MAGEWIndex]': {
    name: 'MAGEWIndex',
    displayName: 'MAGEW index',
    format: '#,##0.0',
  },
};

interface KpiSummaryParams {
  /** Cross-filter from the sales-by-country chart. */
  countries?: string[];
}

export function kpiSummary(params?: KpiSummaryParams) {
  let query = baseQuery.trim();

  if (params?.countries?.length) {
    query = `EVALUATE\nCALCULATETABLE(\n${query.replace(/^EVALUATE\s*/i, '')},\n    ${countryTreatasFilter(params.countries)}\n)`;
  }

  return {
    connection,
    query,
    columnMetadata: kpiSummaryColumnMetadata,
  };
}
