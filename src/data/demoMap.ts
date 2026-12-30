export const demoFuelMap = [
  [18, 20, 23, 25, 27, 29, 31, 33],
  [19, 21, 24, 26, 28, 30, 33, 35],
  [21, 23, 25, 28, 30, 33, 36, 39],
  [23, 25, 28, 31, 34, 37, 40, 43],
  [25, 27, 30, 34, 37, 41, 44, 47],
  [27, 30, 33, 37, 41, 45, 49, 52],
  [29, 32, 36, 40, 44, 49, 53, 57],
  [31, 35, 39, 43, 48, 53, 58, 62],
];

export const demoRpm = [
  "1000",
  "1500",
  "2000",
  "2500",
  "3000",
  "3500",
  "4000",
  "4500",
];
export const demoTps = ["0", "10", "20", "30", "40", "50", "60", "70"];

export function makeDemoMap(offset: number) {
  return demoFuelMap.map((row) =>
    row.map((value) => Math.max(0, Math.min(99, value + offset))),
  );
}
