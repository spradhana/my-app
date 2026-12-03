import type { ColumnMetadataMap } from '@/lib/to-data-table';
import type { DashboardVisualSpec } from '@/lib/with-mark-color';
import { countryTreatasFilter } from '@/lib/dax-filters';

import baseQuery from './sales-trend.dax?raw';
import spec from './sales-trend.json';

const connection = 'salesmodel';
export const salesTrendVegaLiteSpec = spec as DashboardVisualSpec;

/** Column metadata keyed by exact CLI column names. */
const columnMetadata: ColumnMetadataMap = {
  'dim_Dates[YearMonth]': {
    name: 'dim_DatesYearMonth',
    displayName: 'Month',
  },
  'dim_Dates[YearMonthNumber]': {
    name: 'dim_DatesYearMonthNumber',
    displayName: 'Year month number',
    format: '0',
  },
  '[CreatedSalesUnits]': {
    name: 'CreatedSalesUnits',
    displayName: 'Created sales (units)',
    format: '#,##0',
  },
  '[PLGroupRevenueEUR]': {
    name: 'PLGroupRevenueEUR',
    displayName: 'P&L group revenue (EUR)',
    format: '#,##0',
  },
};

interface SalesTrendParams {
  /** Cross-filter from the sales-by-country chart. */
  countries?: string[];
}

export function salesTrend(params?: SalesTrendParams) {
  let query = baseQuery;

  if (params?.countries?.length) {
    const filter = countryTreatasFilter(params.countries);
    query = query.replace(
      /SUMMARIZECOLUMNS\(\s*'dim_Dates'\[YearMonth\],\s*'dim_Dates'\[YearMonthNumber],/,
      `SUMMARIZECOLUMNS(\n        'dim_Dates'[YearMonth],\n        'dim_Dates'[YearMonthNumber],\n        ${filter},`
    );
  }

  return {
    connection,
    query,
    columnMetadata,
    vegaLiteSpec: salesTrendVegaLiteSpec,
  };
}
