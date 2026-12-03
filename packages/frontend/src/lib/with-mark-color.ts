import type { TopLevelUnitSpec } from 'vega-lite/types_unstable/spec/unit.js';

export type DashboardVisualSpec = TopLevelUnitSpec<string>;

export function withMarkColor(
  spec: DashboardVisualSpec,
  color: string
): DashboardVisualSpec {
  if (!('mark' in spec) || typeof spec.mark !== 'object' || !spec.mark) {
    return spec;
  }

  const mark = spec.mark;

  return {
    ...spec,
    mark: {
      ...mark,
      color,
      ...(mark.type === 'area' && mark.line === true
        ? { line: { color } }
        : {}),
      ...(mark.type === 'area' && mark.point === true
        ? { point: { color } }
        : {}),
    },
  };
}

export function withCategoryHighlight(
  spec: DashboardVisualSpec,
  field: string,
  selectedValue: string | null
): DashboardVisualSpec {
  return {
    ...spec,
    encoding: {
      ...spec.encoding,
      opacity: selectedValue
        ? {
            condition: {
              test: `datum[${JSON.stringify(field)}] === ${JSON.stringify(selectedValue)}`,
              value: 1,
            },
            value: 0.35,
          }
        : { value: 1 },
    },
  };
}
