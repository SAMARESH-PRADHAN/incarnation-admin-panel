/** Default print catalogue supported by the storefront. Seeds every category/subcategory. */
export interface DefaultPrintType {
  key: string;
  name: string;
  options: { name: string; size?: string; pricePerPc: number }[];
}

export const DEFAULT_PRINT_TYPES: DefaultPrintType[] = [
  { key: "none", name: "No Print", options: [] },
  {
    key: "dtf",
    name: "DTF Print",
    options: [
      { name: "Chest Print", size: "4×4 inch", pricePerPc: 0 },
      { name: "Back Name", size: "9×2 inch", pricePerPc: 40 },
      { name: "Front Print", size: "A4", pricePerPc: 40 },
      { name: "Back Print", size: "A4", pricePerPc: 40 },
      { name: "Front Print", size: "A3", pricePerPc: 80 },
      { name: "Back Print", size: "A3", pricePerPc: 80 },
    ],
  },
  {
    key: "sublimation",
    name: "Sublimation Print",
    options: [
      { name: "Sublimation A4 Print", pricePerPc: 30 },
      { name: "Sublimation Back Name", pricePerPc: 20 },
      { name: "Sublimation Logo", pricePerPc: 10 },
    ],
  },
  {
    key: "embroidery",
    name: "Embroidery Print",
    options: [{ name: "Chest Logo", size: "1–3 thread colors", pricePerPc: 20 }],
  },
];
