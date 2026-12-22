import { useSyncExternalStore } from 'react';
import { useAppStore } from '@/store/useAppStore';

import { type DeviceData, deviceKey, readDevice } from './deviceData';
const subscribe = (fn: () => void) => {
  window.addEventListener('storage', fn);
  window.addEventListener('fitsim-device', fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener('fitsim-device', fn);
  };
};
export function useDeviceData() {
  const user = useAppStore((s) => s.profile?.id);
  const raw = useSyncExternalStore(subscribe, () => (user ? localStorage.getItem(deviceKey(user)) : null));
  const data: DeviceData = JSON.parse(raw ?? '{}');
  function save(change: (current: DeviceData) => DeviceData) {
    const state = useAppStore.getState();
    if (!user || state.profile?.id !== user || !state.isAuthenticated) return false;
    try {
      localStorage.setItem(deviceKey(user), JSON.stringify(change(readDevice(user))));
      window.dispatchEvent(new Event('fitsim-device'));
      return true;
    } catch {
      return false;
    }
  }
  return { user, data, save };
}
