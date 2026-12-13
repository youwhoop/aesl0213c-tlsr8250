import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor config for the InkCard Android APK.
 * The web build (dist/) is loaded as-is; all BLE work uses the Web Bluetooth
 * API, supplied in the native WebView by @capgo/capacitor-bluetooth-low-energy.
 */
const config: CapacitorConfig = {
  appId: "com.inkcard.epd",
  appName: "InkCard 墨水屏助手",
  webDir: "dist",
  android: {
    // Let WebView load local http origin so Web Bluetooth shim / Service Worker behave.
    allowMixedContent: true,
  },
  server: {
    // Capacitor serves assets from a local https:// origin by default;
    // keep it so Web Bluetooth has a secure context.
    androidScheme: "https",
  },
};

export default config;
