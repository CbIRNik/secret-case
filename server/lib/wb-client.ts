// Mock Wildberries API client. Replace with real HTTP calls when ready.
export async function fetchWbProducts(): Promise<any[]> {
  // Example data; fields may differ from real WB API
  return [
    { id: '1', name: 'WB Наушники Blaze', priceMinor: 50000 },
    { id: '2', name: 'WB Смарт-часы Pulse', priceMinor: 70000 },
  ]
}
