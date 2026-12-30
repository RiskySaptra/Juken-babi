import { useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { MapWorkspace } from "./components/MapWorkspace";
import { WorkspaceSection } from "./components/WorkspaceSection";
import type { EcuMapRead, MapField, NavItem, PortInfo } from "./types";
import "./App.css";

const navigation: Array<{ label: NavItem; icon: string }> = [
  { label: "Overview", icon: "◫" },
  { label: "Fuel map", icon: "▦" },
  { label: "Ignition map", icon: "⌁" },
  { label: "Injector map", icon: "◉" },
  { label: "Calibration", icon: "⏱" },
  { label: "Data logger", icon: "◷" },
  { label: "Settings", icon: "⚙" },
];

const mapFields: Partial<Record<NavItem, MapField>> = {
  "Fuel map": "fuel_correction",
  "Ignition map": "ignition_timing",
  "Injector map": "injection_timing",
};

function App() {
  const [section, setSection] = useState<NavItem>("Fuel map");
  const [connected, setConnected] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [transport, setTransport] = useState<"serial" | "tcp">("serial");
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [selectedPort, setSelectedPort] = useState("");
  const [baudRate, setBaudRate] = useState("57600");
  const [host, setHost] = useState("192.168.2.6");
  const [tcpPort, setTcpPort] = useState("80");
  const [connectError, setConnectError] = useState("");
  const [mapId, setMapId] = useState("1");
  const [isReading, setIsReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [ecuData, setEcuData] = useState<EcuMapRead | null>(null);
  const [logs, setLogs] = useState([
    "Ready. Demo workspace loaded.",
    "No ECU transport is active.",
  ]);

  const addLog = (message: string) =>
    setLogs((items) =>
      [
        `${new Date().toLocaleTimeString([], { hour12: false })}  ${message}`,
        ...items,
      ].slice(0, 8),
    );

  const openConnect = async () => {
    setConnectError("");
    setShowConnect(true);
    if (isTauri()) {
      try {
        const found = await invoke<PortInfo[]>("list_serial_ports");
        setPorts(found);
        if (selectedPort && !found.some((item) => item.name === selectedPort))
          setSelectedPort("");
      } catch (error) {
        setConnectError(String(error));
      }
    }
  };

  const connect = async () => {
    setConnectError("");
    try {
      if (!isTauri())
        throw new Error(
          "Hardware links are available in the Tauri desktop app. The browser preview stays in demo mode.",
        );
      if (transport === "serial" && !selectedPort)
        throw new Error("Select the Bluetooth or USB serial COM port first.");
      if (
        transport === "tcp" &&
        (!Number.isInteger(Number(tcpPort)) ||
          Number(tcpPort) < 1 ||
          Number(tcpPort) > 65535)
      )
        throw new Error("TCP port must be a whole number from 1 to 65535.");
      const message =
        transport === "serial"
          ? await invoke<string>("connect_serial", {
              port: selectedPort,
              baudRate: Number(baudRate),
            })
          : await invoke<string>("connect_tcp", {
              host,
              port: Number(tcpPort),
            });
      setConnected(true);
      setEcuData(null);
      setShowConnect(false);
      addLog(message);
    } catch (error) {
      setConnectError(String(error));
      addLog(`Connection failed: ${String(error)}`);
    }
  };

  const disconnect = async () => {
    try {
      if (isTauri()) await invoke("disconnect");
      setConnected(false);
      setEcuData(null);
      addLog("Transport disconnected; previous ECU data cleared.");
    } catch (error) {
      addLog(`Disconnect failed: ${String(error)}`);
    }
  };

  const readEcu = async () => {
    if (!connected || !isTauri()) {
      setReadError("Open a transport in the Tauri desktop app first.");
      return;
    }
    const id = Number(mapId);
    if (!Number.isInteger(id) || id < 0 || id > 255) {
      setReadError("Map ID must be a whole number from 0 to 255.");
      return;
    }
    setIsReading(true);
    setReadError("");
    setEcuData(null);
    addLog(`Starting read-only map and calibration request for map ID ${id}.`);
    try {
      const result = await invoke<EcuMapRead>("read_ecu_map", { core: id });
      setEcuData(result);
      addLog(
        result.crc_valid
          ? "ECU map/calibration received; CRC checks passed."
          : "ECU data received, but CRC did not match. Data is marked unverified.",
      );
    } catch (error) {
      setReadError(String(error));
      addLog(`ECU read failed: ${String(error)}`);
    } finally {
      setIsReading(false);
    }
  };

  const field = mapFields[section];
  const pageDescription: Record<NavItem, string> = {
    Overview: "Connection status and quick access to your ECU tables.",
    "Fuel map": "Read and inspect fuel correction or base fuel tables.",
    "Ignition map": "Inspect ignition timing values from the same ECU read.",
    "Injector map": "Inspect injection timing values from the same ECU read.",
    Calibration: "Inspect start fuel and warm-up calibration arrays.",
    "Data logger": "Logger download and playback workspace.",
    Settings: "Connection profile and ECU control workspace.",
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">J</div>
          <div>
            <b>JUKEN</b>
            <small>ECU STUDIO</small>
          </div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav aria-label="Main workspace">
          {navigation.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${section === item.label ? "active" : ""}`}
              onClick={() => setSection(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.label === "Fuel map" && ecuData && (
                <span className="nav-dot" />
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="ecu-card">
            <span className={`ecu-dot ${connected ? "ecu-dot-online" : ""}`} />
            <div>
              <b>{connected ? "Transport open" : "No ECU connected"}</b>
              <small>
                {connected
                  ? ecuData
                    ? ecuData.crc_valid
                      ? "ECU READ VERIFIED"
                      : "ECU READ UNVERIFIED"
                    : "READY TO READ"
                  : "Connect to get started"}
              </small>
            </div>
          </div>
          <div className="side-footer">
            Juken ECU Studio <span>Prototype 0.2</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="crumb">
            WORKSPACE <span>/</span> <b>{section.toUpperCase()}</b>
          </div>
          <div className="top-actions">
            <span className={`connection-pill ${connected ? "online" : ""}`}>
              <i /> {connected ? "Transport open" : "Disconnected"}
            </span>
            <button
              className="connect-btn"
              onClick={connected ? disconnect : openConnect}
            >
              {connected ? "Disconnect" : "Connect ECU"}
              <span>↗</span>
            </button>
            <button className="avatar" aria-label="User profile">
              RK
            </button>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                ECU WORKBENCH <span>•</span>{" "}
                {connected ? "TRANSPORT OPEN" : "LOCAL DEMO"}
              </div>
              <h1>{section}</h1>
              <p>{pageDescription[section]}</p>
            </div>
          </div>
          <div className="notice">
            <span className="notice-icon">i</span>
            <div>
              <b>Read-only ECU path</b>
              <span>
                Sample preview cells stay local. ECU reads are shown raw with
                CRC status; writes are disabled.
              </span>
            </div>
          </div>
          {field ? (
            <MapWorkspace
              title={section}
              field={field}
              connected={connected}
              reading={isReading}
              mapId={mapId}
              readError={readError}
              data={ecuData}
              logs={logs}
              onMapId={setMapId}
              onRead={readEcu}
              onLog={addLog}
            />
          ) : (
            <WorkspaceSection
              section={
                section as
                  "Overview" | "Calibration" | "Data logger" | "Settings"
              }
              connected={connected}
              data={ecuData}
              readError={readError}
              reading={isReading}
              onConnect={openConnect}
              onRead={readEcu}
              onLog={addLog}
              onNavigate={setSection}
            />
          )}
          <footer className="bottom-status">
            <span>
              <i /> SYSTEM READY
            </span>
            <span>
              ECU READ{" "}
              <b>
                {ecuData
                  ? ecuData.crc_valid
                    ? "CRC VERIFIED"
                    : "UNVERIFIED"
                  : "NOT READ"}
              </b>
            </span>
            <span>
              WRITES <b>DISABLED</b>
            </span>
            <span className="bottom-right">
              JUKEN ECU STUDIO <b>v0.2.0</b>
            </span>
          </footer>
        </div>
      </main>

      <ConnectionDialog
        open={showConnect}
        transport={transport}
        ports={ports}
        port={selectedPort}
        baudRate={baudRate}
        host={host}
        tcpPort={tcpPort}
        error={connectError}
        desktop={isTauri()}
        onTransport={setTransport}
        onPort={setSelectedPort}
        onBaudRate={setBaudRate}
        onHost={setHost}
        onTcpPort={setTcpPort}
        onRefresh={openConnect}
        onClose={() => setShowConnect(false)}
        onConnect={connect}
      />
    </div>
  );
}

export default App;
