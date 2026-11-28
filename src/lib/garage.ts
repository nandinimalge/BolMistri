export type RateItem = {
  id: string;
  name: string;
  type: "Part" | "Labor";
  price: number;
  keywords: string[];
};
export type JobItem = RateItem & { lineId: number };

export const defaultRates: RateItem[] = [
  {
    id: "brake-pad",
    name: "Front Brake Pad",
    type: "Part",
    price: 350,
    keywords: ["front brake pad", "brake pad", "brek paid", "ब्रेक पैड", "ब्रेक पेड"],
  },
  {
    id: "brake-shoe",
    name: "Rear Brake Shoe",
    type: "Part",
    price: 320,
    keywords: ["rear brake shoe", "brake shoe", "brek shoe", "ब्रेक शू"],
  },
  {
    id: "oil",
    name: "Engine Oil Change",
    type: "Labor",
    price: 450,
    keywords: ["engine oil", "oil", "ऑयल", "तेल"],
  },
  {
    id: "clutch",
    name: "Clutch Wire",
    type: "Part",
    price: 220,
    keywords: ["clutch wire", "clutch taar", "क्लच वायर", "क्लच तार"],
  },
  {
    id: "filter",
    name: "Air Filter",
    type: "Part",
    price: 280,
    keywords: ["air filter", "एयर फिल्टर", "एअर फिल्टर"],
  },
  {
    id: "plug",
    name: "Spark Plug",
    type: "Part",
    price: 180,
    keywords: ["spark plug", "स्पार्क प्लग"],
  },
  {
    id: "chain",
    name: "Chain Lubing & Tightening",
    type: "Labor",
    price: 150,
    keywords: ["chain", "चेन", "चैन"],
  },
  {
    id: "service",
    name: "Full General Service",
    type: "Labor",
    price: 799,
    keywords: ["full service", "general service", "फुल सर्विस", "जनरल सर्विस"],
  },
  {
    id: "battery",
    name: "Battery Check & Charging",
    type: "Labor",
    price: 200,
    keywords: ["battery", "बैटरी"],
  },
  {
    id: "bulb",
    name: "Headlight Bulb",
    type: "Part",
    price: 160,
    keywords: ["headlight", "bulb", "हेडलाइट", "बल्ब"],
  },
  {
    id: "puncture",
    name: "Puncture Repair",
    type: "Labor",
    price: 100,
    keywords: ["puncture", "पंक्चर"],
  },
  {
    id: "alignment",
    name: "Wheel Alignment",
    type: "Labor",
    price: 400,
    keywords: ["wheel alignment", "व्हील अलाइनमेंट"],
  },
];

export function parseRepair(text: string, rates: RateItem[]) {
  const normalized = text.toLowerCase().replace(/[.,!?]/g, " ");
  if (/clear card|कार्ड साफ|कार्ड क्लियर/.test(normalized))
    return { command: "clear" as const, matches: [] };
  if (/remove last|आखिरी हटाओ|लास्ट हटाओ/.test(normalized))
    return { command: "remove" as const, matches: [] };
  const matches = rates.filter((item) =>
    item.keywords.some((keyword) => {
      const start = normalized.indexOf(keyword);
      if (start < 0) return false;
      if (!/^[a-z ]+$/.test(keyword)) return true;
      return new RegExp(`(?:^|[^a-z])${keyword}(?:$|[^a-z])`).test(normalized);
    }),
  );
  return { command: "add" as const, matches };
}

export const totalPrice = (items: Pick<RateItem, "price">[]) =>
  items.reduce((total, item) => total + item.price, 0);
export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export function estimateLink(vehicle: string, customer: string, phone: string, items: RateItem[]) {
  const digits = phone.replace(/\D/g, "");
  const recipient = digits.length === 10 ? `91${digits}` : digits;
  const message = `*BolMistri — Repair Estimate*\n\nCustomer: ${customer}\nVehicle: ${vehicle}\n\n${items.map((item) => `${item.name} (${item.type}) — ${rupees(item.price)}`).join("\n")}\n\n*Grand Total: ${rupees(totalPrice(items))}*\n\nThank you! 🔧`;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}
