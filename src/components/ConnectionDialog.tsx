import { ui } from "../lib/ui";
import { useEffect, useRef } from "react";
import type { BluetoothDeviceInfo, PortInfo } from "../types";
import { Cable, RefreshCw, X } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Props = {
  open: boolean;
  transport: "serial" | "bluetooth" | "tcp";
  ports: PortInfo[];
  port: string;
  baudRate: string;
  host: string;
  tcpPort: string;
  error: string;
  desktop: boolean;
  devMode: boolean;
  bluetoothDevices: BluetoothDeviceInfo[];
  selectedBluetoothAddress: string;
  scanningBluetooth: boolean;
  bluetoothScanError: string;
  onTransport: (value: "serial" | "bluetooth" | "tcp") => void;
  onPort: (value: string) => void;
  onBaudRate: (value: string) => void;
  onHost: (value: string) => void;
  onTcpPort: (value: string) => void;
  onBluetoothDevice: (value: string) => void;
  onScanBluetooth: () => void;
  onRefresh: () => void;
  onClose: () => void;
  onConnect: () => void;
  onConnectDummy: () => void;
};

export function ConnectionDialog(props: Props) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(props.onClose);
  onCloseRef.current = props.onClose;
  useEffect(() => {
    if (!props.open) {
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
      return;
    }
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled])")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])");
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [props.open]);
  if (!props.open) return null;
  const selectedDevice = props.bluetoothDevices.find(
    (device) => device.address === props.selectedBluetoothAddress,
  );
  const mappedBluetoothPorts = selectedDevice?.com_ports ?? [];
  const portChoices =
    props.transport === "bluetooth" && mappedBluetoothPorts.length > 0
      ? mappedBluetoothPorts.map((name) => ({
          name,
          description: "Matched to selected Bluetooth device",
        }))
      : props.ports;
  const canOpen =
    props.transport === "tcp"
      ? props.desktop &&
        props.host.trim().length > 0 &&
        Number.isInteger(Number(props.tcpPort)) &&
        Number(props.tcpPort) >= 1 &&
        Number(props.tcpPort) <= 65535
      : props.desktop &&
        props.port.length > 0 &&
        (props.transport === "serial" ||
          props.selectedBluetoothAddress.length > 0);
  return (
    <div
      className={ui("modal-backdrop")}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={ui("connect-modal")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-title"
      >
        <div className={ui("modal-head")}>
          <div>
            <div className={ui("connection-kicker")}>
              <Cable aria-hidden="true" /> DEVICE CONNECTION
            </div>
            <h2 id="connect-title" className={ui("panel-title")}>Connect to ECU</h2>
            <p className={ui("modal-copy")}>
              Open the transport first. Then read the ECU from a map workspace.
            </p>
          </div>
          <button
            className={ui("modal-close")}
            onClick={props.onClose}
            aria-label="Close"
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div className={ui("transport-tabs")} role="group" aria-label="Connection type">
          <button
            className={ui("transport-tab", props.transport === "bluetooth" && "transport-tab-active")}
            onClick={() => props.onTransport("bluetooth")}
            aria-pressed={props.transport === "bluetooth"}
          >
            Bluetooth
          </button>
          <button
            className={ui("transport-tab", props.transport === "serial" && "transport-tab-active")}
            onClick={() => props.onTransport("serial")}
            aria-pressed={props.transport === "serial"}
          >
            USB serial
          </button>
          <button
            className={ui("transport-tab", props.transport === "tcp" && "transport-tab-active")}
            onClick={() => props.onTransport("tcp")}
            aria-pressed={props.transport === "tcp"}
          >
            Wi-Fi / TCP
          </button>
        </div>
        {props.transport !== "tcp" ? (
          <>
            {props.transport === "bluetooth" && (
              <BluetoothScanPanel
                devices={props.bluetoothDevices}
                selectedAddress={props.selectedBluetoothAddress}
                scanning={props.scanningBluetooth}
                error={props.bluetoothScanError}
                onSelect={props.onBluetoothDevice}
                onScan={props.onScanBluetooth}
              />
            )}
            <label className={ui("field-label")} htmlFor="serial-port">
              {props.transport === "bluetooth"
                ? mappedBluetoothPorts.length > 0
                  ? selectedDevice?.port_based
                    ? "BLUETOOTH SERIAL PORT"
                    : "MATCHED BLUETOOTH SERIAL PORT"
                  : "BLUETOOTH SERIAL PORT"
                : "USB SERIAL PORT"}
            </label>
            <div className={ui("port-row")}>
              <select
                id="serial-port"
                className={ui("form-select")}
                value={props.port}
                onChange={(event) => props.onPort(event.target.value)}
              >
                <option value="">
                  {props.desktop
                    ? portChoices.length
                      ? "Select a port"
                      : "No serial ports found"
                    : "Desktop app required"}
                </option>
                {portChoices.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                    {item.description ? ` — ${item.description}` : ""}
                  </option>
                ))}
              </select>
              <button
                className={ui("refresh-btn")}
                onClick={props.onRefresh}
                aria-label="Refresh ports"
              >
                <RefreshCw aria-hidden="true" />
              </button>
            </div>
            <label className={ui("field-label")} htmlFor="baud-rate">
              BAUD RATE
            </label>
            <select
              id="baud-rate"
              className={ui("form-select")}
              value={props.baudRate}
              onChange={(event) => props.onBaudRate(event.target.value)}
            >
              <option value="57600">57600 · Legacy default</option>
              <option value="460800">460800 · Logger mode</option>
              <option value="115200">115200 · Common adapter</option>
            </select>
            <div className={ui("connect-help")}>
              {props.transport === "bluetooth"
                ? mappedBluetoothPorts.length === 1
                  ? selectedDevice?.port_based
                    ? "Using the RFCOMM serial port provided by your operating system."
                    : "Matched automatically from the selected device's Bluetooth address."
                  : mappedBluetoothPorts.length > 1
                    ? "Several serial ports match this device. Choose the one configured for the ECU."
                    : "Pair and connect the ECU adapter in your system Bluetooth settings, then select its serial port above."
                : "Select the serial port created by your USB adapter."}
            </div>
          </>
        ) : (
          <>
            <label className={ui("field-label")} htmlFor="ecu-host">
              ECU / ADAPTER IP ADDRESS
            </label>
            <Input
              id="ecu-host"
              className={ui("text-field")}
              value={props.host}
              onChange={(event) => props.onHost(event.target.value)}
              placeholder="192.168.2.6"
            />
            <label className={ui("field-label")} htmlFor="ecu-tcp-port">
              TCP PORT
            </label>
            <Input
              id="ecu-tcp-port"
              className={ui("text-field")}
              value={props.tcpPort}
              onChange={(event) => props.onTcpPort(event.target.value)}
              inputMode="numeric"
            />
            <div className={ui("connect-help")}>
              The legacy app defaults to 192.168.2.6:80. Confirm this address
              for your adapter.
            </div>
          </>
        )}
        {props.error && <div className={ui("connect-error")}>{props.error}</div>}
        <div className={ui("modal-actions")}>
          {props.devMode && (
            <Button variant="secondary" onClick={props.onConnectDummy}>
              Connect dummy ECU
            </Button>
          )}
          <Button variant="secondary" onClick={props.onClose}>
            Cancel
          </Button>
          <Button
            disabled={!canOpen}
            onClick={props.onConnect}
          >
            Open link
          </Button>
        </div>
      </div>
    </div>
  );
}

function BluetoothScanPanel({
  devices,
  selectedAddress,
  scanning,
  error,
  onSelect,
  onScan,
}: {
  devices: BluetoothDeviceInfo[];
  selectedAddress: string;
  scanning: boolean;
  error: string;
  onSelect: (address: string) => void;
  onScan: () => void;
}) {
  return (
    <section className={ui("bluetooth-scan-panel")}>
      <div className={ui("bluetooth-scan-head")}>
        <div className={ui("bluetooth-scan-title")}>
          <b>Bluetooth adapters and serial ports</b>
          <p>Bluetooth devices and RFCOMM serial ports</p>
        </div>
        <Button variant="secondary" size="sm" disabled={scanning} onClick={onScan}>
          {scanning ? "Scanning…" : "Scan devices"}
        </Button>
      </div>
      {devices.length > 0 && (
        <div className={ui("bluetooth-device-list")}>
          {devices.map((device) => (
            <button
              key={device.address}
              className={ui("bluetooth-device", selectedAddress === device.address && "bluetooth-device-selected")}
              onClick={() => onSelect(device.address)}
            >
              <span className={ui("bluetooth-symbol")}>ᛒ</span>
              <span className={ui("bluetooth-device-main")}>
                <b>{device.name}</b>
                <small>{device.address}</small>
              </span>
              <span className={ui("bluetooth-state")}>
                {device.com_ports.length > 0
                  ? device.com_ports.join(", ")
                  : device.connected
                    ? "CONNECTED · NO COM"
                    : device.paired
                      ? "PAIRED · NO COM"
                      : "VISIBLE · NO COM"}
              </span>
            </button>
          ))}
        </div>
      )}
      {!scanning && devices.length === 0 && (
        <div className={ui("bluetooth-empty")}>
          Scan for classic Bluetooth devices or configured RFCOMM serial ports.
          Pair and connect the ECU adapter in your system Bluetooth settings first.
        </div>
      )}
      {error && <div className={ui("connect-error")}>{error}</div>}
      <div className={ui("bluetooth-scan-note")}>
        Windows scans classic devices. Linux lists configured RFCOMM ports;
        macOS lists serial device candidates. Pair the adapter in system
        settings first. Bluetooth LE is not supported.
      </div>
    </section>
  );
}
