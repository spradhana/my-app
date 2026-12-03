/** Escape a value for a DAX double-quoted string literal. */
export function escapeDaxString(value: string): string {
  return value.replaceAll('"', '""');
}

/** Build a TREATAS filter for one or more store-profile countries. */
export function countryTreatasFilter(countries: string[]): string {
  const values = countries
    .map((country) => `"${escapeDaxString(country)}"`)
    .join(', ');
  return `TREATAS({${values}}, 'dim_StoreProfile'[Country])`;
}
