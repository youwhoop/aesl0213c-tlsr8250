import { useEffect, useRef, useState } from "react";
import { Bluetooth, RefreshCw, X } from "lucide-react";
import { useApp } from "../context/useApp";
import { scanInkDevices } from "../lib/nativeBleScan";
import type { ScannedDevice } from "../lib/nativeBleScan";

export interface DevicePickerProps {
  open: boolean;
  onClose: () => void;
  /** Which device names to list. Defaults to InkCard/ATC displays. */
  accept?: (name: string) => boolean;
  /** Title shown in the sheet. */
  title?: string;
  /** Optional hint text under the title. */
  hint?: string;
  /** Custom connect handler receiving the chosen device name. Defaults to main InkCard BLE connect. */
  onPick?: (name: string) => void | Promise<void>;
  /** Hide current-connection status / disconnect button (for standalone tool pages). */
  standalone?: boolean;
}

function signalLabel(rssi: number): string {
  if (rssi >= -55) return "强";
  if (rssi >= -70) return "中";
  return "弱";
}

export function DevicePicker({
  open,
  onClose,
  accept,
  title = "选择墨水屏设备",
  hint,
  onPick,
  standalone = false,
}: DevicePickerProps) {
  const { ble, bleName, bleConnected } = useApp();
  const [devices, setDevices] = useState<ScannedDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const scanToken = useRef(0);

  const startScan = () => {
    const token = ++scanToken.current;
    setDevices([]);
    setScanning(true);
    void scanInkDevices(9000, (device) => {
      if (scanToken.current !== token) return;
      setDevices((prev) => {
        const idx = prev.findIndex((d) => d.deviceId === device.deviceId);
        if (idx === -1) return [...prev, device].sort((a, b) => b.rssi - a.rssi);
        const next = [...prev];
        next[idx] = device;
        return next.sort((a, b) => b.rssi - a.rssi);
      });
    }, accept).finally(() => {
      if (scanToken.current === token) setScanning(false);
    });
  };

  useEffect(() => {
    if (!open) return;
    startScan();
    return () => {
      scanToken.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const pick = async (device: ScannedDevice) => {
    setConnecting(device.name);
    onClose();
    try {
      if (onPick) await onPick(device.name);
      else await ble.toggleConnect(device.name);
    } finally {
      setConnecting(null);
    }
  };

  const defaultHint = standalone
    ? "正在扫描附近的 BLE 设备，点选一台连接。"
    : `正在扫描附近的 InkCard / ATC 墨水屏，点选一台连接。${bleConnected ? `当前已连接 ${bleName}。` : ""}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-[540px] rounded-t-2xl border border-[#293856] bg-[#131c31] p-4 pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[15px] font-bold text-slate-100">
            <Bluetooth size={18} className="text-emerald-400" />
            {title}
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#293856] bg-[#0b1120] text-slate-300"
          >
            <X size={17} />
          </button>
        </div>

        <p className="m-0 mb-3 text-[11.5px] leading-relaxed text-slate-400">{hint ?? defaultHint}</p>

        <div className="mb-3 flex min-h-[64px] flex-col gap-2">
          {devices.length === 0 && (
            <div className="grid min-h-[64px] place-items-center rounded-[10px] border border-dashed border-[#293856] bg-[#0b1120]/60 text-[12px] text-slate-500">
              {scanning ? "扫描中，请靠近设备..." : "未发现设备，请确认设备已通电并重新扫描"}
            </div>
          )}
          {devices.map((d) => {
            const isCurrent = !standalone && bleConnected && bleName === d.name;
            return (
              <button
                key={d.deviceId}
                type="button"
                onClick={() => void pick(d)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-[#293856] bg-[#0b1120]/60 px-3 py-2.5 text-left transition active:opacity-80"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-mono text-[13px] font-semibold text-slate-100">
                    {d.name}
                    {isCurrent && <span className="ml-2 text-[10px] font-normal text-emerald-400">当前设备</span>}
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500">{d.deviceId}</span>
                </div>
                <span className="shrink-0 rounded-full border border-[#293856] px-2 py-0.5 text-[10.5px] text-slate-400">
                  信号 {signalLabel(d.rssi)} · {d.rssi}dBm
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={startScan}
            disabled={scanning}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#293856] bg-[#1c2842] px-3 py-2.5 text-[13px] font-semibold text-slate-100 transition active:opacity-80 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={15} className={scanning ? "animate-spin" : ""} />
            {scanning ? "扫描中..." : "重新扫描"}
          </button>
          {!standalone && bleConnected ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                void ble.toggleConnect();
              }}
              className="w-full cursor-pointer rounded-[10px] border border-red-500/45 bg-[#1c2842] px-3 py-2.5 text-[13px] font-semibold text-red-300 transition active:opacity-80"
            >
              断开当前连接
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full cursor-pointer rounded-[10px] border border-[#293856] bg-[#1c2842] px-3 py-2.5 text-[13px] font-semibold text-slate-300 transition active:opacity-80"
            >
              取消
            </button>
          )}
        </div>

        {connecting && <div className="mt-2 text-center text-[11.5px] text-amber-300">正在连接 {connecting}...</div>}
      </div>
    </div>
  );
}
