import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { AppProvider } from "./context/AppContext";
import { router } from "./router";
import { installBleShim } from "./bleShim";
import "./styles.css";

// In the Capacitor APK, provide navigator.bluetooth via native BLE before UI mounts.
void installBleShim().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    </StrictMode>,
  );
});
