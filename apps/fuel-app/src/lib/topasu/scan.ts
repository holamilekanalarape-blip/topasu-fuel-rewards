/** Read a pump plate. Live tickets encode TOPASU:station:pump:123456. */
export function parsePumpScan(raw: string): { code?: string } {
  const text = raw.trim();
  const tagged = text.match(/TOPASU[:|][^:|\s]+[:|][^:|\s]+[:|](\d{6})/i);
  if (tagged) return { code: tagged[1] };
  if (/^\d{6}$/.test(text)) return { code: text };
  const loose = text.match(/(?:^|\D)(\d{6})(?:\D|$)/);
  if (loose && text.length < 48) return { code: loose[1] };
  return {};
}
