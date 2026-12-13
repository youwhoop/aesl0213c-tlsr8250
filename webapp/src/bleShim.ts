/**
 * Installs a Web Bluetooth shim when running inside the Capacitor native WebView.
 * In a normal browser navigator.bluetooth is provided natively, so nothing to do.
 * The dynamic import keeps the plugin out of the initial web/PWA bundle chunk.
 */
function hasBluetooth(): boolean {
  return typeof navigator !== "undefined" && Boolean((navigator as Navigator & { bluetooth?: unknown }).bluetooth);
}

export async function installBleShim(): Promise<void> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;

    // The native bridge injects Capacitor.PluginHeaders shortly after the WebView
    // starts. Wait for it so the plugin proxy resolves correctly.
    for (let i = 0; i < 40 && !hasBluetooth(); i++) {
      await new Promise((r) => setTimeout(r, 50));
    }

    const cap = (
      window as unknown as {
        Capacitor?: { PluginHeaders?: Array<{ name?: string }> };
      }
    ).Capacitor;
    const pluginReady = Boolean(cap?.PluginHeaders?.some?.((h) => h?.name === "BluetoothLowEnergy"));

    const { BluetoothLowEnergy } = await import("@capgo/capacitor-bluetooth-low-energy");

    // Android 12+ runtime BLE permissions (Noop on iOS/web).
    try {
      await BluetoothLowEnergy.requestPermissions();
    } catch {
      // Throws when already granted on some versions; safe to ignore.
    }

    if (!hasBluetooth()) {
      try {
        // Force-install the shim, bypassing the plugin-availability probe (which
        // can race the bridge initialisation inside the WebView).
        const { installBluetoothLowEnergyShim } = await import(
          "@capgo/capacitor-bluetooth-low-energy/dist/esm/shim"
        );
        installBluetoothLowEnergyShim(BluetoothLowEnergy, {
          isNativePlatform: true,
          isPluginAvailable: true,
        });
      } catch {
        // Fall back to the plugin helper (it self-guards and may still work).
        await BluetoothLowEnergy.shimWebBluetooth();
      }
    }

    // Last resort: the public helper, in case the forced path was skipped.
    if (!hasBluetooth()) {
      await BluetoothLowEnergy.shimWebBluetooth();
    }

    if (pluginReady && hasBluetooth()) {
      console.info("[InkCard] Web Bluetooth shim installed (native BLE)");
    } else {
      console.warn("[InkCard] BLE shim state", { pluginReady, bluetooth: hasBluetooth() });
    }
  } catch (err) {
    // On a plain web build the plugin simply cannot resolve native bridge; ignore.
    console.debug("[InkCard] BLE shim not installed", err);
  }
}
