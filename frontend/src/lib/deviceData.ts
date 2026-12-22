export interface JournalEntry {
  id: string;
  day: string;
  kind: 'meal' | 'water';
  name: string;
  amount: number;
  kcal: number;
  protein: number;
  deleted?: boolean;
}
export interface DeviceData {
  favorites?: string[];
  programWeeks?: Record<string, number>;
  entries?: JournalEntry[];
  preference?: 'all' | 'vegetarian' | 'vegan';
  targets?: { kcal?: number; protein?: number; water?: number };
  reminder?: string;
  dismissed?: string;
}
export const deviceKey = (user: string) => 'fitsim-device-v1:' + user;
export function readDevice(user: string): DeviceData {
  return JSON.parse(localStorage.getItem(deviceKey(user)) ?? '{}');
}
export function clearDevice(user: string) {
  localStorage.removeItem(deviceKey(user));
  window.dispatchEvent(new Event('fitsim-device'));
}
export function localDay(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
