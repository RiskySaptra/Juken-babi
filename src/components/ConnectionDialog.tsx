import type { PortInfo } from "../types";

type Props = {
  open: boolean;
  transport: "serial" | "tcp";
  ports: PortInfo[];
  port: string;
  baudRate: string;
  host: string;
  tcpPort: string;
  error: string;
  desktop: boolean;
  onTransport: (value: "serial" | "tcp") => void;
  onPort: (value: string) => void;
  onBaudRate: (value: string) => void;
  onHost: (value: string) => void;
  onTcpPort: (value: string) => void;
  onRefresh: () => void;
  onClose: () => void;
  onConnect: () => void;
};

export function ConnectionDialog(props: Props) {
  if (!props.open) return null;
  const canOpen =
    props.transport === "serial"
      ? props.desktop && props.port.length > 0
      : props.desktop &&
        props.host.trim().length > 0 &&
        Number.isInteger(Number(props.tcpPort)) &&
        Number(props.tcpPort) >= 1 &&
        Number(props.tcpPort) <= 65535;
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <div
        className="connect-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-title"
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">DEVICE CONNECTION</div>
            <h2 id="connect-title">Connect to ECU</h2>
            <p>
              Open the transport first. Then read the ECU from a map workspace.
            </p>
          </div>
          <button
            className="modal-close"
            onClick={props.onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="transport-tabs">
          <button
            className={props.transport === "serial" ? "chosen" : ""}
            onClick={() => props.onTransport("serial")}
          >
            Serial / Bluetooth
          </button>
          <button
            className={props.transport === "tcp" ? "chosen" : ""}
            onClick={() => props.onTransport("tcp")}
          >
            Wi-Fi / TCP
          </button>
        </div>
        {props.transport === "serial" ? (
          <>
            <label className="field-label" htmlFor="serial-port">
              SERIAL PORT · USB OR PAIRED BLUETOOTH
            </label>
            <div className="port-row">
              <select
                id="serial-port"
                value={props.port}
                onChange={(event) => props.onPort(event.target.value)}
              >
                <option value="">
                  {props.desktop
                    ? props.ports.length
                      ? "Select a port"
                      : "No serial ports found"
                    : "Desktop app required"}
                </option>
                {props.ports.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                    {item.description ? ` — ${item.description}` : ""}
                  </option>
                ))}
              </select>
              <button
                className="refresh-btn"
                onClick={props.onRefresh}
                aria-label="Refresh ports"
              >
                ↻
              </button>
            </div>
            <label className="field-label" htmlFor="baud-rate">
              BAUD RATE
            </label>
            <select
              id="baud-rate"
              value={props.baudRate}
              onChange={(event) => props.onBaudRate(event.target.value)}
            >
              <option value="57600">57600 · Legacy default</option>
              <option value="460800">460800 · Logger mode</option>
              <option value="115200">115200 · Common adapter</option>
            </select>
            <div className="connect-help">
              For Bluetooth, pair in Windows Settings first and choose the
              adapter's outgoing COM port.
            </div>
          </>
        ) : (
          <>
            <label className="field-label" htmlFor="ecu-host">
              ECU / ADAPTER IP ADDRESS
            </label>
            <input
              id="ecu-host"
              className="text-field"
              value={props.host}
              onChange={(event) => props.onHost(event.target.value)}
              placeholder="192.168.2.6"
            />
            <label className="field-label" htmlFor="ecu-tcp-port">
              TCP PORT
            </label>
            <input
              id="ecu-tcp-port"
              className="text-field"
              value={props.tcpPort}
              onChange={(event) => props.onTcpPort(event.target.value)}
              inputMode="numeric"
            />
            <div className="connect-help">
              The legacy app defaults to 192.168.2.6:80. Confirm this address
              for your adapter.
            </div>
          </>
        )}
        {props.error && <div className="connect-error">{props.error}</div>}
        <div className="modal-actions">
          <button className="btn subtle" onClick={props.onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={!canOpen}
            onClick={props.onConnect}
          >
            Open link
          </button>
        </div>
      </div>
    </div>
  );
}
