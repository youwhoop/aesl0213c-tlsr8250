/**
 * Native-only BLE device discovery for the Capacitor APK.
 * Web Bluetooth's requestDevice() has no device-picker we can drive from JS,
 * so on native we use the capgo plugin's raw scan + deviceScanned events to
 * list nearby InkCard / ATC displays, then connect to the chosen one by exact
 * name via the Web Bluetooth shim.
 */
export interface ScannedDevice {
  deviceId: string;
  name: string;
  rssi: number;
}

/** True when running inside the Capacitor native WebView (not a normal browser). */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (
    window as unknown as {
      Capacitor?: { getPlatform?: () => string; isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  if (!cap) return false;
  if (typeof cap.isNativePlatform === "function") return cap.isNativePlatform();
  const platform = cap.getPlatform?.();
  return Boolean(platform && platform !== "web");
}

/** Default filter: only InkCard / ATC displays (used by the main push page). */
export const isInkDevice = (name: string): boolean =>
  name.startsWith("InkCard_") || name.startsWith("ATC_");

/** Accept any named device (used by the OTA / UART tool pages). */
export const isAnyNamedDevice = (name: string): boolean => name.trim().length > 0;

/**
 * Scan for nearby BLE devices for `durationMs`, reporting each device as it is
 * found (deduped, strongest RSSI kept). `accept` decides which names to keep —
 * defaults to InkCard/ATC displays. Safe to call on web: resolves with an empty
 * list.
 */
export async function scanInkDevices(
  durationMs = 9000,
  onDevice?: (device: ScannedDevice) => void,
  accept: (name: string) => boolean = isInkDevice,
): Promise<ScannedDevice[]> {
  if (!isNativeApp()) return [];

  const { BluetoothLowEnergy } = await import("@capgo/capacitor-bluetooth-low-energy");

  try {
    await BluetoothLowEnergy.requestPermissions();
  } catch {
    // Already granted or not required — ignore.
  }

  const found = new Map<string, ScannedDevice>();
  let handle: { remove: () => Promise<void> } | undefined;
  try {
    handle = await BluetoothLowEnergy.addListener("deviceScanned", (event) => {
      const d = (event as { device: { deviceId: string; name: string | null; rssi?: number } }).device;
      const name = d?.name ?? "";
      if (!accept(name)) return;
      const rssi = d.rssi ?? -999;
      const prev = found.get(d.deviceId);
      if (prev && prev.rssi >= rssi) return;
      const device: ScannedDevice = { deviceId: d.deviceId, name, rssi };
      found.set(d.deviceId, device);
      onDevice?.(device);
    });

    await BluetoothLowEnergy.startScan({ allowDuplicates: true, timeout: 0 });
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    await BluetoothLowEnergy.stopScan().catch(() => undefined);
  } catch {
    // Best effort: return whatever was collected.
    await BluetoothLowEnergy.stopScan().catch(() => undefined);
  } finally {
    try {
      await handle?.remove();
    } catch {
      // ignore
    }
  }

  return [...found.values()].sort((a, b) => b.rssi - a.rssi);
}
