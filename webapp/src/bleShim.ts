/**
 * Installs a Web Bluetooth shim when running inside the Capacitor native WebView.
 * In a normal browser navigator.bluetooth is provided natively, so nothing to do.
 * The dynamic import keeps the plugin out of the initial web/PWA bundle chunk.
 */
export async function installBleShim(): Promise<void> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;

    const { BluetoothLowEnergy } = await import("@capgo/capacitor-bluetooth-low-energy");

    // Android 12+ runtime BLE permissions (Noop on iOS/web).
    try {
      await BluetoothLowEnergy.requestPermissions();
    } catch {
      // Throws when already granted on some versions; safe to ignore.
    }

    await BluetoothLowEnergy.shimWebBluetooth();
    console.info("[InkCard] Web Bluetooth shim installed (native BLE)");
  } catch (err) {
    // On a plain web build the plugin simply cannot resolve native bridge; ignore.
    console.debug("[InkCard] BLE shim not installed", err);
  }
}
