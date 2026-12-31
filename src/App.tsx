import { ui } from "./lib/ui";
import { useEffect, useState, type ReactNode } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  Activity,
  Calculator,
  Fuel,
  Gauge,
  Settings2,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { FuelUsagePage } from "./components/FuelUsagePage";
import { MapWorkspace } from "./components/MapWorkspace";
import { WorkspaceSection } from "./components/WorkspaceSection";
import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import type {
  BluetoothDeviceInfo,
  EcuMapRead,
  EcuMapWrite,
  EcuMapWriteResult,
  EcuRpmLimitWriteResult,
  EcuTelemetry,
  MapField,
  NavItem,
  PortInfo,
} from "./types";
import "./App.css";

const navigation: Array<{ label: NavItem; icon: LucideIcon }> = [
  { label: "Overview", icon: Gauge },
  { label: "ECU maps", icon: Fuel },
  { label: "Calibration", icon: SlidersHorizontal },
  { label: "Fuel calculator", icon: Calculator },
  { label: "Data logger", icon: Activity },
  { label: "Settings", icon: Settings2 },
];

const mapNavigation = navigation.slice(1, 2);
const toolNavigation = navigation.slice(2, 5);

const mapFields: Partial<Record<NavItem, MapField>> = {
  "ECU maps": "fuel_correction",
};

function App() {
  const [section, setSection] = useState<NavItem>("ECU maps");
  const [connected, setConnected] = useState(false);
  const [dummyConnected, setDummyConnected] = useState(false);
  const [telemetry, setTelemetry] = useState<EcuTelemetry>({
    core: 1,
    rpm: 2840,
    throttle: 32.4,
    temperature: 78,
    voltage: 13.8,
    afrRaw: 0,
    mapPressureScaled: 52,
    intakeAirTemperature: 0,
    fuelPumpCurrentA: 0,
    injectorCurrentA: 0,
  });
  const [telemetryActive, setTelemetryActive] = useState(false);
  const [telemetryUpdatedAt, setTelemetryUpdatedAt] = useState<number | null>(null);
  const [telemetryError, setTelemetryError] = useState("");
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
  const [, setLogs] = useState([
    "Ready. Demo workspace loaded.",
    "No ECU transport is active.",
  ]);

  useEffect(() => {
    if (!dummyConnected) {
      setTelemetryActive(false);
      setTelemetryUpdatedAt(null);
      return;
    }
    setTelemetryActive(true);
    setTelemetryUpdatedAt(Date.now());
    const timer = window.setInterval(() => {
      setTelemetry((current) => ({
        ...current,
        rpm: Math.max(850, Math.min(5200, current.rpm + Math.round((Math.random() - 0.5) * 360))),
        throttle: Math.max(0, Math.min(72, current.throttle + (Math.random() - 0.5) * 4.8)),
        temperature: Math.max(72, Math.min(96, current.temperature + (Math.random() - 0.48) * 0.5)),
        mapPressureScaled: Math.max(25, Math.min(105, current.mapPressureScaled + (Math.random() - 0.5) * 1.5)),
        intakeAirTemperature: Math.max(22, Math.min(55, current.intakeAirTemperature + (Math.random() - 0.5) * 0.2)),
        voltage: Math.max(13.1, Math.min(14.4, current.voltage + (Math.random() - 0.5) * 0.08)),
        afrRaw: Math.max(100, Math.min(180, current.afrRaw + (Math.random() - 0.5) * 1.2)),
        fuelPumpCurrentA: Math.max(0.5, Math.min(2.5, current.fuelPumpCurrentA + (Math.random() - 0.5) * 0.04)),
        injectorCurrentA: Math.max(0.3, Math.min(3.0, current.injectorCurrentA + (Math.random() - 0.5) * 0.05)),
      }));
      setTelemetryUpdatedAt(Date.now());
    }, 1200);
    return () => window.clearInterval(timer);
  }, [dummyConnected]);

  const addLog = (message: string) =>
    setLogs((items) =>
      [
        `${new Date().toLocaleTimeString([], { hour12: false })}  ${message}`,
        ...items,
      ].slice(0, 8),
    );

  useEffect(() => {
    if (!connected || dummyConnected || !isTauri()) {
      if (!dummyConnected) {
        setTelemetryActive(false);
        setTelemetryUpdatedAt(null);
      }
      return;
    }
    let active = true;
    let inFlight = false;
    setTelemetryActive(false);
    setTelemetryError("");
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const sample = await invoke<EcuTelemetry>("read_live_telemetry");
        if (!active) return;
        setTelemetry(sample);
        setTelemetryActive(true);
        setTelemetryUpdatedAt(Date.now());
        setTelemetryError("");
      } catch (error) {
        if (!active) return;
        setTelemetryActive(false);
        setTelemetryUpdatedAt(null);
        setTelemetryError(String(error));
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [connected, dummyConnected]);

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
            ? "Select the Bluetooth serial port first."
            : "Select the USB serial port first.",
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

  const connectDummy = () => {
    setConnected(true);
    setDummyConnected(true);
    setEcuData(null);
    setShowConnect(false);
    addLog("Connected to Dummy ECU (development simulation).");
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
      addLog(`Bluetooth scan finished: ${found.length} device or serial port entries found.`);
      if (found.length === 0)
        setBluetoothScanError(
          "No Bluetooth ECU adapters or RFCOMM serial ports found. Pair and connect the adapter in your system Bluetooth settings, then scan again.",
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
      if (isTauri() && !dummyConnected) await invoke("disconnect");
      setConnected(false);
      setDummyConnected(false);
      setEcuData(null);
      addLog("Transport disconnected; previous ECU data cleared.");
    } catch (error) {
      addLog(`Disconnect failed: ${String(error)}`);
    }
  };

  const readEcu = async () => {
    if (isWriting) return;
    if (!connected || (!isTauri() && !dummyConnected)) {
      setReadError("Connect to an ECU before reading a map.");
      return;
    }
    const id = Number(mapId);
    if (!Number.isInteger(id) || id < 1 || id > 2) {
      setReadError("Map ID must be 1 or 2, matching the legacy Juken app.");
      return;
    }
    setIsReading(true);
    setReadError("");
    addLog(`Starting read-only map and calibration request for map ID ${id}.`);
    try {
      const demo = Array.from({ length: 21 * 61 }, (_, index) => {
        const row = Math.floor(index / 61);
        const column = index % 61;
        return Math.max(0, Math.round(12 + row * 0.8 + column * 0.45 + (id - 1)));
      });
      const result = dummyConnected
        ? {
            core: id,
            rows: 21,
            columns: 61,
            fuel_base: [...demo],
            injection_timing: demo.map((value) => Math.max(0, value - 8)),
            ignition_timing: demo.map((value) => Math.min(60, value + 2)),
            fuel_correction: [...demo],
            fuel_correction_tb: demo.map((value) => Math.max(0, value - 3)),
            fuel_start: demo.slice(0, 8),
            warmup_fuel: demo.slice(0, 8),
            warmup_spark: demo.slice(0, 8).map((value) => Math.min(60, value + 8)),
            warmup_axis: [0, 10, 20, 30, 40, 50, 60, 70],
            rpm_limit: 12000,
            current_calibration_crc: 0xd00d,
            map_crc: 0xec01,
            crc_valid: true,
          }
        : await invoke<EcuMapRead>("read_ecu_map", { core: id });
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
    if (!connected || (!isTauri() && !dummyConnected)) throw new Error("Connect to the ECU before writing.");
    if (!ecuData?.crc_valid || ecuData.core !== draft.core || ecuData.map_crc !== draft.sourceMapCrc)
      throw new Error("The verified source map changed. Read the target map again before writing.");
    if (isReading || isWriting) throw new Error("Wait for the current ECU operation to finish.");

    setIsWriting(true);
    setReadError("");
    addLog(`Writing map ${draft.core}; the ECU checksum will be verified before success is reported.`);
    try {
      const result = dummyConnected
        ? { core: draft.core, calibrationCrc: 0xd00d, mapCrc: 0xec02, verified: true }
        : await invoke<EcuMapWriteResult>("write_ecu_map", { draft });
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

  const writeEcuRpmLimit = async (rpmLimit: number) => {
    if (!connected || (!isTauri() && !dummyConnected)) throw new Error("Connect to the ECU before writing.");
    if (!ecuData?.crc_valid) throw new Error("Read and verify the ECU calibration before changing its RPM limit.");
    if (!Number.isInteger(rpmLimit) || rpmLimit < 1000 || rpmLimit > 16000)
      throw new Error("RPM limit must be a whole number from 1,000 to 16,000 RPM.");
    if (isReading || isWriting) throw new Error("Wait for the current ECU operation to finish.");

    setIsWriting(true);
    setReadError("");
    addLog(`Writing ECU RPM limit ${rpmLimit} RPM for map ${ecuData.core}.`);
    try {
      const result = dummyConnected
        ? { core: ecuData.core, calibrationCrc: (ecuData.current_calibration_crc + 1) & 0xffff, mapCrc: ecuData.map_crc, rpmLimit, verified: true }
        : await invoke<EcuRpmLimitWriteResult>("write_ecu_rpm_limit", {
            draft: {
              core: ecuData.core,
              sourceCalibrationCrc: ecuData.current_calibration_crc,
              rpm_limit: rpmLimit,
            },
          });
      if (!result.verified || result.core !== ecuData.core || result.rpmLimit !== rpmLimit)
        throw new Error("The ECU did not confirm the RPM limit and calibration CRC.");
      setEcuData((current) => current && ({
        ...current,
        rpm_limit: result.rpmLimit,
        current_calibration_crc: result.calibrationCrc,
        map_crc: result.mapCrc,
      }));
      addLog(`ECU RPM limit set to ${rpmLimit} RPM and calibration CRC verified.`);
    } catch (error) {
      const message = String(error);
      setReadError(message);
      addLog(`RPM limit write failed or could not be verified: ${message}`);
      throw new Error(message);
    } finally {
      setIsWriting(false);
    }
  };

  const saveSimulatedCalibration = (updates: Partial<EcuMapRead>) => {
    if (!dummyConnected) return;
    setEcuData((current) => current && ({
      ...current,
      ...updates,
      current_calibration_crc: (current.current_calibration_crc + 1) & 0xffff,
      map_crc: (current.map_crc + 1) & 0xffff,
      crc_valid: true,
    }));
    addLog("Simulated ECU calibration updated and CRC verified.");
  };

  const field = mapFields[section];
  const pageDescription: Record<NavItem, string> = {
    Overview: "Connection status and quick access to your ECU tables.",
    "ECU maps": "Read and edit all five packed ECU map tables.",
    Calibration: "Review ECU start and warm-up arrays, and set up a local TPS position preview.",
    "Fuel calculator": "Estimate injector duty cycle and instantaneous fuel rate.",
    "Data logger": "Import and review local engine speed and throttle logs.",
    Settings: "Connection profile and ECU control workspace.",
  };
  const connectionLabel = !connected ? "Disconnected" : dummyConnected ? "Simulator connected" : "ECU connected";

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
                status={item.label === "ECU maps" && ecuData ? ecuData.crc_valid ? "CRC OK" : "Check CRC" : undefined}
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
          <SidebarItem item={navigation[5]} active={section} onSelect={setSection} />
          <div className={ui("sidebar-divider")} />
          <button className={ui("ecu-card")} disabled={isReading || isWriting} onClick={connected ? disconnect : openConnect}>
            <span className={ui("ecu-icon-wrap")}>
              <Activity className={ui("ecu-icon")} aria-hidden="true" />
            </span>
            <div className={ui("ecu-card-copy")}>
              <b className={ui("ecu-card-title")}>{connected ? dummyConnected ? "Simulator connected" : "ECU connected" : "ECU connection"}</b>
              <small className={ui("ecu-card-detail")}>
                {connected
                  ? ecuData
                  ? ecuData.crc_valid
                      ? "MAP CRC VERIFIED"
                      : "MAP CRC UNVERIFIED"
                  : dummyConnected ? "Simulator · ready to read" : "Connected · ready to read"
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
              {connectionLabel}
            </Badge>
            <Button
              variant="secondary"
              className="h-9 px-3 text-xs"
              disabled={isWriting || isReading}
              onClick={connected ? disconnect : openConnect}
            >
              {connected ? "Disconnect" : "Connect ECU"}
              <span>↗</span>
            </Button>
            <span className={ui("avatar")} aria-hidden="true">
              RK
            </span>
          </div>
        </header>
        <div className={ui("content", section === "ECU maps" && "ecu-maps-content")}>
          <div className={ui("page-heading")}>
            <div>
              <div className={ui("eyebrow")}>
                ECU WORKBENCH <span>•</span>{" "}
                {connectionLabel.toUpperCase()}
              </div>
                <h1 className={ui("page-title")}>{section}</h1>
                <p className={ui("page-description")}>{pageDescription[section]}</p>
            </div>
          </div>
          {!dummyConnected && section === "ECU maps" && <div className={ui("notice")}>
            <span className={ui("notice-icon")}>i</span>
            <div className={ui("notice-content")}>
              <b className={ui("notice-title")}>CRC-verified map write path</b>
              <span className={ui("notice-copy")}>
                Map and RPM limit writes require a verified read and CRC confirmation. Other settings shown as previews stay local.
              </span>
            </div>
          </div>}
          {field ? (
            <MapWorkspace
              field={field}
              connected={connected}
              dummyConnected={dummyConnected}
              telemetry={telemetry}
              telemetryActive={telemetryActive}
              reading={isReading}
              writing={isWriting}
              mapId={mapId}
              readError={readError}
              data={ecuData}
              onMapId={setMapId}
              onRead={readEcu}
              onConnect={openConnect}
              onWrite={writeEcuMap}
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
              dummyConnected={dummyConnected}
              telemetry={telemetry}
              telemetryActive={telemetryActive}
              telemetryUpdatedAt={telemetryUpdatedAt}
              telemetryError={telemetryError}
              onSaveSimulatedCalibration={saveSimulatedCalibration}
              data={ecuData}
              readError={readError}
              reading={isReading}
              writing={isWriting}
              onConnect={openConnect}
              onRead={readEcu}
              onWriteRpmLimit={writeEcuRpmLimit}
              onLog={addLog}
              onNavigate={setSection}
            />
          )}
          <footer className={ui("bottom-status")}>
            <span className={ui("bottom-status-main")}>
              <i className={ui("connection-dot", connected && "ecu-online")} /> {isReading ? "READING ECU" : isWriting ? "WRITING ECU" : telemetryError ? "TELEMETRY ISSUE" : "READY"}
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
              ECU WRITES <b>MAP + RPM LIMIT</b>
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
        devMode={import.meta.env.DEV}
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
        onConnectDummy={connectDummy}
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
