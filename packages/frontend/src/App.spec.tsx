//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/hooks/use-semantic-model-query', () => ({
  useSemanticModelQuery: () => ({
    data: undefined,
    isLoading: true,
    error: undefined,
    refetch: vi.fn(),
  }),
}));

vi.mock('@microsoft/fabric-visuals', () => ({
  VegaVisual: () => null,
  useCssTheme: () => ({}),
}));

vi.mock('@microsoft/fabric-datagrid', () => ({
  DataGrid: () => null,
}));

import App from '@/App';
import { ThemeContext } from '@/hooks/theme.context';

describe('App', () => {
  it('renders without throwing', () => {
    expect(() =>
      render(
        <ThemeContext.Provider
          value={{ isDark: false, toggleTheme: () => undefined }}
        >
          <App />
        </ThemeContext.Provider>
      )
    ).not.toThrow();
  });

  it('mounts the dashboard shell', () => {
    render(
      <ThemeContext.Provider
        value={{ isDark: false, toggleTheme: () => undefined }}
      >
        <App />
      </ThemeContext.Provider>
    );
    expect(screen.getByText('Store performance')).toBeInTheDocument();
    expect(screen.getByText('门店业绩')).toBeInTheDocument();
  });
});
