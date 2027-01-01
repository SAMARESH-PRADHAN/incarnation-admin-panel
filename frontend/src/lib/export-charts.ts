/* Draws the charts for the Excel "Analytics" sheet. Runs only in the browser. */
export type ChartItem = { label: string; value: number; color?: string };
export type Chart = {
  kind: "donut" | "bars" | "columns";
  title: string;
  color: string;
  items: ChartItem[];
  money?: boolean;
};

export const CHART_WIDTH = 610;
export const CHART_HEIGHT = 300;
/** Fixed order, checked for colour-blind readers. */
export const CHART_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"];
const INK = "#191919";
const MUTED = "#666666";
const GRID = "#e7e7e7";

export function shortNumber(n: number, money = false) {
  const sign = money ? "₹" : "";
  const trim = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  if (n >= 1e7) return `${sign}${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `${sign}${trim(n / 1e5)} L`;
  return `${sign}${n.toLocaleString("en-IN", { maximumFractionDigits: n < 100 ? 1 : 0 })}`;
}

function cut(ctx: CanvasRenderingContext2D, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > width) end--;
  return `${text.slice(0, end)}…`;
}

function drawDonut(ctx: CanvasRenderingContext2D, chart: Chart) {
  const total = chart.items.reduce((s, i) => s + i.value, 0) || 1;
  const [cx, cy, outer, inner] = [150, 172, 100, 64];
  let angle = -Math.PI / 2;
  chart.items.forEach((item, i) => {
    const next = angle + (item.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outer, angle, next);
    ctx.arc(cx, cy, inner, next, angle, true);
    ctx.closePath();
    ctx.fillStyle = item.color ?? CHART_COLORS[i % CHART_COLORS.length] ?? chart.color;
    ctx.fill();
    if (chart.items.length > 1) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    angle = next;
  });
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = "bold 28px Arial";
  ctx.fillText(shortNumber(total, chart.money), cx, cy + 5);
  ctx.fillStyle = MUTED;
  ctx.font = "12px Arial";
  ctx.fillText("Total", cx, cy + 25);

  const step = chart.items.length > 6 ? 26 : 30;
  let y = cy - ((chart.items.length - 1) * step) / 2;
  chart.items.forEach((item, i) => {
    ctx.fillStyle = item.color ?? CHART_COLORS[i % CHART_COLORS.length] ?? chart.color;
    ctx.beginPath();
    ctx.roundRect(290, y - 7, 14, 14, 4);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = "13px Arial";
    ctx.fillText(cut(ctx, item.label, 165), 314, y + 5);
    ctx.textAlign = "right";
    ctx.font = "bold 13px Arial";
    ctx.fillText(shortNumber(item.value, chart.money), 535, y + 5);
    ctx.fillStyle = MUTED;
    ctx.font = "12px Arial";
    ctx.fillText(`${Math.round((item.value / total) * 100)}%`, 584, y + 5);
    y += step;
  });
}

function drawBars(ctx: CanvasRenderingContext2D, chart: Chart) {
  const max = Math.max(...chart.items.map((i) => i.value), 1);
  const [left, right, top, bottom] = [190, 510, 64, 286];
  const step = Math.min(36, (bottom - top) / chart.items.length);
  const bar = Math.min(18, step * 0.62);
  chart.items.forEach((item, i) => {
    const y = top + i * step + step / 2;
    const width = Math.max(2, (item.value / max) * (right - left));
    ctx.textAlign = "right";
    ctx.fillStyle = INK;
    ctx.font = "12px Arial";
    ctx.fillText(cut(ctx, item.label, 162), left - 10, y + 4);
    ctx.fillStyle = chart.color;
    ctx.beginPath();
    ctx.roundRect(left, y - bar / 2, width, bar, [0, 4, 4, 0]);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = "bold 12px Arial";
    ctx.fillText(shortNumber(item.value, chart.money), left + width + 8, y + 4);
  });
}

function drawColumns(ctx: CanvasRenderingContext2D, chart: Chart) {
  const max = Math.max(...chart.items.map((i) => i.value), 1);
  const power = 10 ** Math.floor(Math.log10(max));
  const axisMax = ([1, 2, 4, 5, 8, 10].find((m) => m * power >= max) ?? 10) * power;
  const [left, right, top, bottom] = [74, 590, 76, 256];
  const parts = !chart.money && axisMax < 4 ? axisMax : 4;
  ctx.font = "11px Arial";
  for (let i = 0; i <= parts; i++) {
    const y = bottom - ((bottom - top) * i) / parts;
    ctx.fillStyle = i ? GRID : "#c2c2c2";
    ctx.fillRect(left, y, right - left, 1);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "right";
    ctx.fillText(shortNumber((axisMax * i) / parts, chart.money), left - 8, y + 4);
  }
  const step = (right - left) / chart.items.length;
  const width = Math.min(24, step * 0.6);
  const every = Math.ceil(chart.items.length / 10);
  const peak = chart.items.findIndex((i) => i.value === Math.max(...chart.items.map((c) => c.value)));
  chart.items.forEach((item, i) => {
    const x = left + i * step + step / 2;
    const height = (item.value / axisMax) * (bottom - top);
    ctx.fillStyle = chart.color;
    if (height > 0) {
      ctx.beginPath();
      ctx.roundRect(x - width / 2, bottom - height, width, height, [4, 4, 0, 0]);
      ctx.fill();
    }
    ctx.textAlign = "center";
    if (i === peak && item.value > 0) {
      ctx.fillStyle = INK;
      ctx.font = "bold 12px Arial";
      ctx.fillText(shortNumber(item.value, chart.money), x, bottom - height - 7);
    }
    if (i % every === 0) {
      ctx.fillStyle = MUTED;
      ctx.font = "11px Arial";
      ctx.fillText(cut(ctx, item.label, step * every - 4), x, bottom + 18);
    }
  });
}

/** Returns a PNG, or null where pictures cannot be drawn (the Excel file still works without them). */
export function drawChart(chart: Chart): string | null {
  if (typeof document === "undefined" || !chart.items.length) return null;
  const canvas = document.createElement("canvas");
  canvas.width = CHART_WIDTH * 2;
  canvas.height = CHART_HEIGHT * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(2, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CHART_WIDTH, CHART_HEIGHT);
  ctx.strokeStyle = "#dfe3ea";
  ctx.strokeRect(0.5, 0.5, CHART_WIDTH - 1, CHART_HEIGHT - 1);
  ctx.fillStyle = chart.color;
  ctx.fillRect(0, 0, CHART_WIDTH, 5);
  ctx.fillStyle = INK;
  ctx.font = "bold 16px Arial";
  ctx.textAlign = "left";
  ctx.fillText(cut(ctx, chart.title, CHART_WIDTH - 40), 20, 36);
  if (chart.kind === "donut") drawDonut(ctx, chart);
  else if (chart.kind === "bars") drawBars(ctx, chart);
  else drawColumns(ctx, chart);
  return canvas.toDataURL("image/png");
}
