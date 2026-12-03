import type { ColumnMetadataMap } from '@/lib/to-data-table';
import type { DashboardVisualSpec } from '@/lib/with-mark-color';

import baseQuery from './sales-by-country.dax?raw';
import spec from './sales-by-country.json';

const connection = 'salesmodel';
export const salesByCountryVegaLiteSpec = spec as DashboardVisualSpec;

/** Column metadata keyed by exact CLI column names. */
const columnMetadata: ColumnMetadataMap = {
  'dim_StoreProfile[Country]': {
    name: 'dim_StoreProfileCountry',
    displayName: 'Country',
  },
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
};

export function salesByCountry() {
  return {
    connection,
    query: baseQuery,
    columnMetadata,
    vegaLiteSpec: salesByCountryVegaLiteSpec,
  };
}
