import { SectionCard } from "@/components/common/PageHeader";

export function ChartCard(props: React.ComponentProps<typeof SectionCard>) {
  return <SectionCard {...props} />;
}

/** Shared chart palette keyed to design tokens. */
export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
];
