export async function requestPushPermission(): Promise<boolean> {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return false;
  if (Notification.permission === 'granted') return registerInternal();
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  if (result !== 'granted') return false;
  return registerInternal();
}

async function registerInternal(): Promise<boolean> {
  try {
    await navigator.serviceWorker.register('/sw.js');
    // Push subscription requires VAPID keys — skipped for now
    return false;
  } catch {
    return false;
  }
}
