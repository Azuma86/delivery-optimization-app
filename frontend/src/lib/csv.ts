import { Customer } from "../types/planning";

function toCustomerId(index: number) {
  return `csv-${Date.now()}-${index}`;
}

export function parseCustomersCsv(text: string): Customer[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("CSV にデータ行がありません。");
  }

  const headers = lines[0].split(",").map((value) => value.trim().toLowerCase());
  const requiredHeaders = ["name", "lat", "lng", "demand"];

  for (const header of requiredHeaders) {
    if (!headers.includes(header)) {
      throw new Error("CSV の見出しは name, lat, lng, demand を含めてください。");
    }
  }

  const headerIndex = new Map(headers.map((header, index) => [header, index]));

  return lines.slice(1).map((line, index) => {
    const columns = line.split(",").map((value) => value.trim());
    return {
      id: toCustomerId(index),
      name: columns[headerIndex.get("name") ?? 0] || `配送先${index + 1}`,
      lat: Number(columns[headerIndex.get("lat") ?? 1]),
      lng: Number(columns[headerIndex.get("lng") ?? 2]),
      demand: Number(columns[headerIndex.get("demand") ?? 3]),
      note: columns[headerIndex.get("note") ?? -1] || ""
    };
  });
}
