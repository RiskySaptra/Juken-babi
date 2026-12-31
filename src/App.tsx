import { ui } from "./lib/ui";
import { useState, type ReactNode } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  Activity,
  Calculator,
  Droplets,
  Fuel,
  Gauge,
  Settings2,
  SlidersHorizontal,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { FuelUsagePage } from "./components/FuelUsagePage";
import { MapWorkspace } from "./components/MapWorkspace";
import { LiveMappingPage } from "./components/LiveMappingPage";
import { WorkspaceSection } from "./components/WorkspaceSection";
import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import type {
  BluetoothDeviceInfo,
  EcuMapRead,
  EcuMapWrite,
  EcuMapWriteResult,
  MapField,
  NavItem,
  PortInfo,
} from "./types";
import "./App.css";

const navigation: Array<{ label: NavItem; icon: LucideIcon }> = [
  { label: "Overview", icon: Gauge },
  { label: "Fuel map", icon: Fuel },
  { label: "Ignition map", icon: Zap },
  { label: "Injector map", icon: Droplets },
  { label: "Live mapping", icon: Waves },
  { label: "Calibration", icon: SlidersHorizontal },
  { label: "Fuel calculator", icon: Calculator },
  { label: "Data logger", icon: Activity },
  { label: "Settings", icon: Settings2 },
];

const mapNavigation = navigation.slice(1, 4);
const toolNavigation = navigation.slice(4, 8);

const mapFields: Partial<Record<NavItem, MapField>> = {
  "Fuel map": "fuel_correction",
  "Ignition map": "ignition_timing",
  "Injector map": "injection_timing",
};

function App() {
  const [section, setSection] = useState<NavItem>("Fuel map");
  const [connected, setConnected] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [transport, setTransport] = useState<"serial" | "bluetooth" | "tcp">(
    "bluetooth",
  );
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [selectedPort, setSelectedPort] = useState("");
  const [bluetoothDevices, setBluetoothDevices] = useState<
    BluetoothDeviceInfo[]
  >([]);
  const [selectedBluetoothAddress, setSelectedBluetoothAddress] = useState("");
  const [scanningBluetooth, setScanningBluetooth] = useState(false);
  const [bluetoothScanError, setBluetoothScanError] = useState("");
  const [baudRate, setBaudRate] = useState("57600");
  const [host, setHost] = useState("192.168.2.6");
  const [tcpPort, setTcpPort] = useState("80");
  const [connectError, setConnectError] = useState("");
  const [mapId, setMapId] = useState("1");
  const [isReading, setIsReading] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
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
      if (transport !== "tcp" && !selectedPort)
        throw new Error(
          transport === "bluetooth"
            ? "Select the outgoing Bluetooth COM port first."
            : "Select the USB serial COM port first.",
        );
      if (transport === "bluetooth" && !selectedBluetoothAddress)
        throw new Error("Scan and select the Bluetooth ECU adapter first.");
      if (
        transport === "tcp" &&
        (!Number.isInteger(Number(tcpPort)) ||
          Number(tcpPort) < 1 ||
          Number(tcpPort) > 65535)
      )
        throw new Error("TCP port must be a whole number from 1 to 65535.");
      const message =
        transport !== "tcp"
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

  const scanBluetooth = async () => {
    if (!isTauri()) {
      setBluetoothScanError(
        "Bluetooth scanning is available in the Tauri desktop app.",
      );
      return;
    }
    setScanningBluetooth(true);
    setBluetoothScanError("");
    setSelectedBluetoothAddress("");
    try {
      const found = await invoke<BluetoothDeviceInfo[]>("scan_bluetooth");
      setBluetoothDevices(found);
      addLog(`Bluetooth scan finished: ${found.length} classic devices found.`);
      if (found.length === 0)
        setBluetoothScanError(
          "No classic Bluetooth devices found. Put the ECU adapter in pairing mode and scan again.",
        );
    } catch (error) {
      setBluetoothScanError(String(error));
      addLog(`Bluetooth scan failed: ${String(error)}`);
    } finally {
      setScanningBluetooth(false);
    }
  };

  const selectBluetoothDevice = (address: string) => {
    setSelectedBluetoothAddress(address);
    const device = bluetoothDevices.find((item) => item.address === address);
    setSelectedPort(device?.com_ports.length === 1 ? device.com_ports[0] : "");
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
    if (isWriting) return;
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

  const writeEcuMap = async (draft: EcuMapWrite) => {
    if (!connected || !isTauri()) throw new Error("Connect to the ECU in the desktop app before writing.");
    if (!ecuData?.crc_valid || ecuData.core !== draft.core || ecuData.map_crc !== draft.sourceMapCrc)
      throw new Error("The verified source map changed. Read the target map again before writing.");
    if (isReading || isWriting) throw new Error("Wait for the current ECU operation to finish.");

    setIsWriting(true);
    setReadError("");
    addLog(`Writing map ${draft.core}; the ECU checksum will be verified before success is reported.`);
    try {
      const result = await invoke<EcuMapWriteResult>("write_ecu_map", { draft });
      if (!result.verified || result.core !== draft.core)
        throw new Error("The ECU did not confirm the written map and checksum.");
      setEcuData((current) => current && ({
        ...current,
        fuel_base: draft.fuel_base,
        injection_timing: draft.injection_timing,
        ignition_timing: draft.ignition_timing,
        fuel_correction: draft.fuel_correction,
        fuel_correction_tb: draft.fuel_correction_tb,
        current_calibration_crc: result.calibrationCrc,
        map_crc: result.mapCrc,
        crc_valid: true,
      }));
      addLog(`Map ${draft.core} write completed and ECU CRC verified.`);
    } catch (error) {
      const message = String(error);
      addLog(`Map write failed or could not be verified: ${message}`);
      throw new Error(message);
    } finally {
      setIsWriting(false);
    }
  };

  const field = mapFields[section];
  const pageDescription: Record<NavItem, string> = {
    Overview: "Connection status and quick access to your ECU tables.",
    "Fuel map": "Read and inspect fuel correction or base fuel tables.",
    "Ignition map": "Inspect ignition timing values from the same ECU read.",
    "Injector map": "Inspect injection timing values from the same ECU read.",
    "Live mapping": "Record wideband observations and build reviewable fuel correction bins.",
    Calibration: "Inspect start fuel and warm-up calibration arrays.",
    "Fuel calculator": "Estimate injector duty cycle and instantaneous fuel rate.",
    "Data logger": "Import and review local engine speed and throttle logs.",
    Settings: "Connection profile and ECU control workspace.",
  };

  return (
    <div className={ui("app-shell")}>
      <aside className={ui("sidebar")}>
        <div className={ui("brand-wrap")}>
          <div className={ui("brand-mark")}>J</div>
          <div className={ui("brand-copy")}>
            <b>JUKEN Babi</b>
            <p>ECU STUDIO</p>
          </div>
        </div>
        <nav className={ui("sidebar-nav")} aria-label="Main workspace">
          <SidebarGroup label="Workspace">
            <SidebarItem item={navigation[0]} active={section} onSelect={setSection} />
          </SidebarGroup>
          <SidebarGroup label="ECU maps">
            {mapNavigation.map((item) => (
              <SidebarItem
                key={item.label}
                item={item}
                active={section}
                onSelect={setSection}
                status={item.label === "Fuel map" && ecuData ? "Read" : undefined}
              />
            ))}
          </SidebarGroup>
          <SidebarGroup label="Tools">
            {toolNavigation.map((item) => (
              <SidebarItem key={item.label} item={item} active={section} onSelect={setSection} />
            ))}
          </SidebarGroup>
        </nav>
        <div className={ui("sidebar-bottom")}>
          <SidebarItem item={navigation[8]} active={section} onSelect={setSection} />
          <div className={ui("sidebar-divider")} />
          <button className={ui("ecu-card")} disabled={isReading || isWriting} onClick={connected ? disconnect : openConnect}>
            <span className={ui("ecu-icon-wrap")}>
              <Activity className={ui("ecu-icon")} aria-hidden="true" />
            </span>
            <div className={ui("ecu-card-copy")}>
              <b className={ui("ecu-card-title")}>{connected ? "ECU connected" : "ECU connection"}</b>
              <small className={ui("ecu-card-detail")}>
                {connected
                  ? ecuData
                    ? ecuData.crc_valid
                      ? "ECU READ VERIFIED"
                      : "ECU READ UNVERIFIED"
                    : "READY TO READ"
                  : "No device connected"}
              </small>
            </div>
            <span className={ui("ecu-status", connected && "ecu-status-online")}>
              {connected ? "Online" : "Offline"}
            </span>
          </button>
          <div className={ui("side-footer")}>
            <span>Juken ECU Studio</span>
            <span className={ui("side-version")}>v0.2</span>
          </div>
        </div>
      </aside>

      <main className={ui("main-area")}>
        <header className={ui("topbar")}>
          <div className={ui("crumb")}>
            WORKSPACE <span className={ui("crumb-sep")}>/</span> <b className={ui("crumb-current")}>{section.toUpperCase()}</b>
          </div>
          <div className={ui("top-actions")}>
            <Badge variant={connected ? "success" : "secondary"} className="max-[570px]:hidden">
              <i className={ui("connection-dot", connected && "ecu-online")} />
              {connected ? "Transport open" : "Disconnected"}
            </Badge>
            <Button
              variant="secondary"
              className="h-8 px-[11px] text-[10px]"
              disabled={isWriting || isReading}
              onClick={connected ? disconnect : openConnect}
            >
              {connected ? "Disconnect" : "Connect ECU"}
              <span>↗</span>
            </Button>
            <button className={ui("avatar")} aria-label="User profile">
              RK
            </button>
          </div>
        </header>
        <div className={ui("content")}>
          <div className={ui("page-heading")}>
            <div>
              <div className={ui("eyebrow")}>
                ECU WORKBENCH <span>•</span>{" "}
                {connected ? "TRANSPORT OPEN" : "LOCAL DEMO"}
              </div>
                <h1 className={ui("page-title")}>{section}</h1>
                <p className={ui("page-description")}>{pageDescription[section]}</p>
            </div>
          </div>
          <div className={ui("notice")}>
            <span className={ui("notice-icon")}>i</span>
            <div className={ui("notice-content")}>
              <b className={ui("notice-title")}>CRC-verified map write path</b>
              <span className={ui("notice-copy")}>
                ECU map writes require a verified read and CRC confirmation.
                Calibration and settings writes remain unavailable.
              </span>
            </div>
          </div>
          {section === "Live mapping" ? (
            <LiveMappingPage connected={connected} data={ecuData} reading={isReading} onConnect={openConnect} onRead={readEcu} onLog={addLog} />
          ) : field ? (
            <MapWorkspace
              title={section}
              field={field}
              connected={connected}
              reading={isReading}
              writing={isWriting}
              mapId={mapId}
              readError={readError}
              data={ecuData}
              logs={logs}
              onMapId={setMapId}
              onRead={readEcu}
              onWrite={writeEcuMap}
              onLog={addLog}
            />
          ) : section === "Fuel calculator" ? (
            <FuelUsagePage />
          ) : (
            <WorkspaceSection
              section={
                section as
                  | "Overview"
                  | "Calibration"
                  | "Data logger"
                  | "Settings"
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
          <footer className={ui("bottom-status")}>
            <span className={ui("bottom-status-main")}>
              <i className={ui("connection-dot", connected && "ecu-online")} /> SYSTEM READY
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
              ECU WRITES <b>MAP ONLY</b>
            </span>
            <span className={ui("bottom-right")}>
              JUKEN ECU STUDIO <b className={ui("bottom-version")}>v0.2.0</b>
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
        bluetoothDevices={bluetoothDevices}
        selectedBluetoothAddress={selectedBluetoothAddress}
        scanningBluetooth={scanningBluetooth}
        bluetoothScanError={bluetoothScanError}
        onBluetoothDevice={selectBluetoothDevice}
        onScanBluetooth={scanBluetooth}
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

function SidebarGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className={ui("sidebar-group")} aria-label={label}>
      <h2 className={ui("sidebar-group-label")}>{label}</h2>
      <div className={ui("sidebar-group-items")}>{children}</div>
    </section>
  );
}

function SidebarItem({
  item,
  active,
  onSelect,
  status,
}: {
  item: (typeof navigation)[number];
  active: NavItem;
  onSelect: (item: NavItem) => void;
  status?: string;
}) {
  const selected = active === item.label;
  return (
    <button
      type="button"
      className={ui("nav-item", selected && "nav-active")}
      onClick={() => onSelect(item.label)}
      aria-current={selected ? "page" : undefined}
      title={item.label}
    >
      <item.icon className={ui("nav-icon", selected && "nav-icon-active")} aria-hidden="true" />
      <span className={ui("nav-text")}>{item.label}</span>
      {status && <span className={ui("nav-status")}>{status}</span>}
    </button>
  );
}

export default App;
