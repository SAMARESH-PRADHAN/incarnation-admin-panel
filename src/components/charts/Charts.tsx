import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, ComposedChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatINR, formatINRCompact, formatNumber } from "@/lib/format";
import { CHART_COLORS } from "./ChartCard";
import type { SeriesPoint } from "@/lib/analytics";

export function SalesOverviewChart({ data, className = "h-[300px] w-full" }: { data: SeriesPoint[]; className?: string }) {
  const config = {
    revenue: { label: "Revenue", color: "var(--chart-1)" },
    orders: { label: "Orders", color: "var(--chart-2)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={className}>
      <ComposedChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
        <defs>
          <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.18} />
            <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis yAxisId="rev" tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => formatINRCompact(v)} />
        <YAxis yAxisId="ord" orientation="right" tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{name === "revenue" ? "Revenue" : "Orders"}</span>
                  <span className="font-mono font-medium tabular">{name === "revenue" ? formatINR(Number(value)) : formatNumber(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Area yAxisId="rev" dataKey="revenue" type="monotone" fill="url(#fillRevenue)" stroke="var(--color-revenue)" strokeWidth={2} />
        <Line yAxisId="ord" dataKey="orders" type="monotone" stroke="var(--color-orders)" strokeWidth={2} dot={false} strokeDasharray="4 3" />
      </ComposedChart>
    </ChartContainer>
  );
}

export interface DonutDatum {
  key: string;
  label: string;
  value: number;
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
  className = "mx-auto aspect-square h-[220px]",
  valueFormatter = formatNumber,
}: {
  data: DonutDatum[];
  centerLabel: string;
  centerValue: string;
  className?: string;
  valueFormatter?: (n: number) => string;
}) {
  const config = Object.fromEntries(data.map((d, i) => [d.key, { label: d.label, color: CHART_COLORS[i % CHART_COLORS.length] }])) as ChartConfig;
  const shown = data.filter((d) => d.value > 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <ChartContainer config={config} className={className}>
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent nameKey="key" hideLabel formatter={(v, _n, item) => (
            <div className="flex w-full items-center justify-between gap-4">
              <span className="text-muted-foreground">{(item.payload as DonutDatum).label}</span>
              <span className="font-mono font-medium tabular">{valueFormatter(Number(v))}</span>
            </div>
          )} />} />
          <Pie data={shown} dataKey="value" nameKey="key" innerRadius="62%" outerRadius="92%" paddingAngle={2} strokeWidth={0}>
            {shown.map((d) => (
              <Cell key={d.key} fill={`var(--color-${d.key})`} />
            ))}
          </Pie>
          <text x="50%" y="47%" textAnchor="middle" className="fill-foreground font-display text-2xl">{centerValue}</text>
          <text x="50%" y="60%" textAnchor="middle" className="fill-muted-foreground text-[10px] uppercase tracking-widest">{centerLabel}</text>
        </PieChart>
      </ChartContainer>
      <ul className="grid w-full min-w-0 flex-1 gap-1.5 text-xs">
        {data.map((d, i) => (
          <li key={d.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} aria-hidden />
            <span className="flex-1 truncate text-muted-foreground">{d.label}</span>
            <span className="font-medium tabular">{valueFormatter(d.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HorizontalBarChart({
  data,
  valueFormatter = formatINRCompact,
  className = "h-[300px] w-full",
  label = "Revenue",
}: {
  data: { name: string; value: number }[];
  valueFormatter?: (n: number) => string;
  className?: string;
  label?: string;
}) {
  const config = { value: { label, color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={className}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16 }}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v: number) => valueFormatter(v)} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={150} tick={{ fontSize: 11 }} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => (
          <div className="flex w-full items-center justify-between gap-4">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-mono font-medium tabular">{label === "Revenue" ? formatINR(Number(v)) : formatNumber(Number(v))}</span>
          </div>
        )} />} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
          {data.map((_, i) => (
            <Cell key={i} fill={i === 0 ? "var(--chart-2)" : "var(--chart-1)"} fillOpacity={i === 0 ? 1 : 0.85 - i * 0.07} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export function ColumnChart({
  data,
  label = "Count",
  className = "h-[240px] w-full",
  valueFormatter = formatNumber,
}: {
  data: { name: string; value: number }[];
  label?: string;
  className?: string;
  valueFormatter?: (n: number) => string;
}) {
  const config = { value: { label, color: "var(--chart-2)" } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={className}>
      <BarChart data={data} margin={{ top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={(v: number) => valueFormatter(v)} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => (
          <div className="flex w-full items-center justify-between gap-4">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-mono font-medium tabular">{valueFormatter(Number(v))}</span>
          </div>
        )} />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={[6, 6, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  );
}

export function TrendAreaChart({ data, dataKey, label, className = "h-[220px] w-full", valueFormatter = formatINR }: { data: Record<string, string | number>[]; dataKey: string; label: string; className?: string; valueFormatter?: (n: number) => string }) {
  const config = { [dataKey]: { label, color: "var(--chart-2)" } } as ChartConfig;
  return (
    <ChartContainer config={config} className={className}>
      <AreaChart data={data} margin={{ top: 8, left: 4, right: 4 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => formatINRCompact(v)} />
        <ChartTooltip content={<ChartTooltipContent formatter={(v) => (
          <div className="flex w-full items-center justify-between gap-4">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-mono font-medium tabular">{valueFormatter(Number(v))}</span>
          </div>
        )} />} />
        <Area dataKey={dataKey} type="monotone" stroke={`var(--color-${dataKey})`} fill={`var(--color-${dataKey})`} fillOpacity={0.12} strokeWidth={2} />
      </AreaChart>
    </ChartContainer>
  );
}
