import { ui } from "../lib/ui";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CircleHelp,
  Fuel,
  Gauge,
  SlidersHorizontal,
  Thermometer,
  type LucideIcon,
} from "lucide-react";
import type { EcuMapRead, EcuTelemetry, NavItem } from "../types";
import { MetricCard } from "./MetricCard";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import { LoggerWorkspace } from "./LoggerWorkspace";

type Props = {
  section: "Overview" | "Calibration" | "Data logger" | "Settings";
  connected: boolean;
  dummyConnected: boolean;
  telemetry: EcuTelemetry;
  telemetryActive: boolean;
  telemetryUpdatedAt: number | null;
  telemetryError: string;
  onSaveSimulatedCalibration: (updates: Partial<EcuMapRead>) => void;
  data: EcuMapRead | null;
  readError: string;
  reading: boolean;
  writing: boolean;
  onConnect: () => void;
  onRead: () => void;
  onWriteRpmLimit: (rpmLimit: number) => Promise<void>;
  onLog: (message: string) => void;
  onNavigate: (item: NavItem) => void;
};

export function WorkspaceSection({
  section,
  connected,
  dummyConnected,
  telemetry,
  telemetryActive,
  telemetryUpdatedAt,
  telemetryError,
  onSaveSimulatedCalibration,
  data,
  readError,
  reading,
  writing,
  onConnect,
  onRead,
  onWriteRpmLimit,
  onLog,
  onNavigate,
}: Props) {
  const [calibrationDraft, setCalibrationDraft] = useState<Partial<EcuMapRead>>({});
  useEffect(() => setCalibrationDraft({}), [data?.core, data?.fuel_start, data?.warmup_axis, data?.warmup_fuel, data?.warmup_spark]);
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    "Cooling fan": true,
    "Traction control": false,
    "Auto protect": true,
  });
  useEffect(() => {
    if (!dummyConnected) setToggles({ "Cooling fan": true, "Traction control": false, "Auto protect": true });
  }, [dummyConnected]);
  const telemetryChange = telemetryActive
    ? dummyConnected ? "SIMULATED" : "LIVE ECU"
    : connected ? "WAITING FOR ECU" : "CONNECT TO VIEW";

  if (section === "Overview")
    return (
      <>
        <section className={ui("metric-grid")} aria-label="Engine telemetry">
          <MetricCard
            label="Engine speed"
            value={telemetryActive ? Math.round(telemetry.rpm).toLocaleString() : "N/A"}
            unit="RPM"
            change={telemetryChange}
            icon={Gauge}
          />
          <MetricCard
            label="Throttle position"
            value={telemetryActive ? telemetry.throttle.toFixed(1) : "N/A"}
            unit="%"
            change={telemetryChange}
            icon={Activity}
          />
          <MetricCard
            label="Engine temperature"
            value={telemetryActive ? telemetry.temperature.toFixed(1) : "N/A"}
            unit="°C"
            change={telemetryChange}
            icon={Thermometer}
          />
          <MetricCard
            label="Battery voltage"
            value={telemetryActive ? telemetry.voltage.toFixed(2) : "N/A"}
            unit="V"
            change={telemetryChange}
            icon={BatteryCharging}
          />
          <MetricCard label="MAP pressure" value={telemetryActive ? telemetry.mapPressureScaled.toFixed(1) : "N/A"} unit="scaled ECU units" change={telemetryChange} icon={Activity} />
          <MetricCard label="Intake air temperature" value={telemetryActive ? telemetry.intakeAirTemperature.toFixed(1) : "N/A"} unit="Â°C" change={telemetryChange} icon={Thermometer} />
          <MetricCard label="Air/fuel ratio" value={telemetryActive ? telemetry.afrRaw.toFixed(0) : "N/A"} unit="raw ECU value" change={telemetryChange} icon={Activity} />
          <MetricCard label="Fuel pump current" value={telemetryActive ? telemetry.fuelPumpCurrentA.toFixed(3) : "N/A"} unit="A" change={telemetryChange} icon={Fuel} />
          <MetricCard label="Injector current" value={telemetryActive ? telemetry.injectorCurrentA.toFixed(3) : "N/A"} unit="A" change={telemetryChange} icon={Activity} />
        </section>
        {telemetryError && <div className={ui("connect-error")} role="status">Live telemetry: {telemetryError}</div>}
        {telemetryActive && telemetryUpdatedAt !== null && <p className={ui("feature-description")}>Last telemetry sample {Math.max(0, Math.round((Date.now() - telemetryUpdatedAt) / 1000))} seconds ago.</p>}
        <div className={ui("overview-grid")}>
          <Card className={ui("panel overview-panel")}>
            <div className={ui("panel-heading")}>
              <div>
                <div className={ui("eyebrow")}>SESSION</div>
                <h2 className={ui("panel-title")}>Connection overview</h2>
              </div>
              <Badge variant={connected ? "success" : "secondary"}>
                {connected ? dummyConnected ? "SIMULATOR CONNECTED" : "ECU CONNECTED" : "DISCONNECTED"}
              </Badge>
            </div>
            <p className={ui("feature-description")}>
              {connected
                ? dummyConnected
                  ? "The simulator is active. Telemetry is simulated, and map reads and writes stay within this session."
                  : data
                    ? `Transport is open. Map ${data.core} is loaded; ${data.crc_valid ? "its source CRC is verified" : "its source CRC needs review"}.`
                    : "Transport is open. Read a map to load ECU data into this workspace."
                : "Connect an ECU to read map data. Live telemetry is available in the simulator session."}
            </p>
            <div className={ui("overview-actions")}>
              {!connected ? (
                <Button onClick={onConnect}>Set up connection</Button>
              ) : (
                <>
                  <Button disabled={reading} onClick={onRead}>{reading ? "Reading ECU..." : data ? "Read map again" : "Read ECU map"}</Button>
                  <Button variant="secondary" onClick={onConnect}>Connection settings</Button>
                </>
              )}
            </div>
            {readError && <div className={ui("connect-error")} role="alert">{readError}</div>}
            {connected && (
              <div className={ui("status-checks")}>
                <div className={ui("status-row")}><i className={ui("status-dot")} /> Session mode <b className={ui("status-value")}>{dummyConnected ? "Simulator" : "Hardware"}</b></div>
                <div className={ui("status-row")}><i className={ui("status-dot", !data && "status-pending")} /> Map data <b className={ui("status-value")}>{data ? `Map ${data.core} loaded` : "Not read"}</b></div>
                <div className={ui("status-row")}><i className={ui("status-dot", data && !data.crc_valid && "status-pending")} /> Source CRC <b className={ui("status-value")}>{data ? data.crc_valid ? "Verified" : "Unverified" : "Waiting for map read"}</b></div>
              </div>
            )}
          </Card>
          <Card className={ui("panel overview-panel")}>
            <div>
              <div className={ui("eyebrow")}>WORKSPACES</div>
              <h2 className={ui("panel-title")}>Choose a workspace</h2>
            </div>
            <div className={ui("shortcut-list")}>
              <Shortcut
                title="ECU maps"
                detail="Base fuel, correction, injector and ignition"
                icon={Fuel}
                onClick={() => onNavigate("ECU maps")}
              />
              <Shortcut
                title="Calibration"
                detail="Start fuel and warm-up arrays"
                icon={SlidersHorizontal}
                onClick={() => onNavigate("Calibration")}
              />
              <Shortcut
                title="Data logger"
                detail="Import and review engine logs"
                icon={Gauge}
                onClick={() => onNavigate("Data logger")}
              />
            </div>
          </Card>
        </div>
      </>
    );

  if (section === "Calibration")
    return (
      <div className={ui("calibration-layout")}>
      <section className={ui("panel calibration-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>{dummyConnected ? "SIMULATED ECU CALIBRATION" : "CALIBRATION · READ ONLY"}</div>
            <h2 className={ui("panel-title")}>Start and warm-up calibration</h2>
          </div>
          <Badge variant={data?.crc_valid ? "success" : data ? "destructive" : "secondary"}>
            {data
              ? data.crc_valid
                ? "CRC VERIFIED"
                : "UNVERIFIED"
              : "READ REQUIRED"}
          </Badge>
        </div>
        <p className={ui("feature-description")}>
          Read current calibration arrays from the selected map ID. Values stay
          raw until model-specific units are confirmed.
        </p>
        {data ? (
          <>
            <div className={ui("calibration-summary")}>
              <CalibrationSummary label="Map ID" value={String(data.core)} />
              <CalibrationSummary label="Calibration CRC" value={`0x${data.current_calibration_crc.toString(16).toUpperCase().padStart(4, "0")}`} />
              <CalibrationSummary label="Map CRC" value={`0x${data.map_crc.toString(16).toUpperCase().padStart(4, "0")}`} />
              <CalibrationSummary label="Verification" value={data.crc_valid ? "Verified" : "Check failed"} />
            </div>
            <div className={ui("calibration-section-label")}>
              <div>
                <h3>Calibration arrays</h3>
                <p>Raw values are shown by ECU index. Warm-up fuel and spark points align with the same index in the warm-up axis.</p>
              </div>
                  <span><CheckCircle2 aria-hidden="true" /> {dummyConnected ? "Simulator session" : "ECU read only"}</span>
            </div>
            <div className={ui("warmup-read-grid")}>
              {(["fuel_start", "warmup_axis", "warmup_fuel", "warmup_spark"] as const).map((key) => (
                <CalibrationValues
                  key={key}
                  label={{ fuel_start: "Start fuel", warmup_axis: "Warm-up axis", warmup_fuel: "Warm-up fuel", warmup_spark: "Warm-up spark" }[key]}
                  values={calibrationDraft[key] ?? data[key]}
                  editable={dummyConnected}
                  onChange={(values) => setCalibrationDraft((current) => ({ ...current, [key]: values }))}
                />
              ))}
            </div>
            {dummyConnected && Object.keys(calibrationDraft).length > 0 && (
              <div className={ui("settings-actions")}>
                <span>Changes apply to this simulated ECU session.</span>
                <Button size="sm" onClick={() => { onSaveSimulatedCalibration(calibrationDraft); setCalibrationDraft({}); }}>Write calibration</Button>
              </div>
            )}
          </>
        ) : (
          <div className={ui("empty-read")}>
            <CircleHelp className={ui("empty-read-icon")} aria-hidden="true" />
            <b className={ui("shortcut-title")}>No calibration data yet</b>
            <small className={ui("shortcut-detail")}>Open a transport, then read the selected map ID to load its calibration arrays.</small>
            <Button disabled={reading} onClick={connected ? onRead : onConnect}>
              {reading ? "Reading ECU…" : connected ? "Read ECU calibration" : "Connect to ECU first"}
            </Button>
          </div>
        )}
        {readError && <div className={ui("connect-error")}>{readError}</div>}
        {!dummyConnected && <div className={ui("local-warning")}>Calibration edits are unavailable for hardware connections in this build.</div>}
      </section>
      <TpsCalibrationPanel />
      </div>
    );

  if (section === "Data logger") return <LoggerWorkspace onLog={onLog} />;
  return (
    <div className={ui("settings-layout")}>
      <Card className={ui("panel settings-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>LOCAL UI PREVIEW</div>
            <h2 className={ui("panel-title")}>Settings preview switches</h2>
          </div>
          <Badge variant={dummyConnected ? "success" : "secondary"}>{dummyConnected ? "Simulated" : "Not sent to ECU"}</Badge>
        </div>
        <p className={ui("feature-description")}>
          "These switches only change this page’s local preview. They do not send settings to the ECU or change the simulator session."
        </p>
        <div className={ui("settings-group-label")}>Sample configuration</div>
        {Object.entries(toggles).map(([name, enabled]) => (
          <div className={ui("setting-row")} key={name}>
            <div className={ui("setting-copy")}>
              <b className={ui("setting-title")}>{name}</b>
              <small className={ui("setting-detail")}>
                {name === "Cooling fan"
                    ? "Temperature based fan control preview"
                    : name === "Traction control"
                      ? "Traction support preview"
                      : "Protective behavior preview"}
              </small>
            </div>
            <button
              className={ui("toggle", enabled && "toggle-on")}
              role="switch"
              aria-checked={enabled}
              aria-label={`Preview ${name}`}
              onClick={() => setToggles((current) => ({ ...current, [name]: !current[name] }))}
            >
              <i className={ui("toggle-knob", enabled && "toggle-knob-on")} />
            </button>
            <span className={ui(enabled ? "setting-on" : "setting-off")}>
              {enabled ? "ON" : "OFF"}
            </span>
          </div>
        ))}
        <div className={ui("settings-actions")}>
          <span>Changes stay in this page preview.</span>
          <Button variant="outline" size="sm" onClick={() => setToggles({
            "Cooling fan": true,
            "Traction control": false,
            "Auto protect": true,
          })}>
            Reset preview
          </Button>
        </div>
      </Card>

      <RpmLimitPanel
        connected={connected}
        dummyConnected={dummyConnected}
        data={data}
        reading={reading}
        writing={writing}
        onRead={onRead}
        onWrite={onWriteRpmLimit}
      />

      <div className={ui("settings-side")}>
        <Card className={ui("panel settings-panel")}>
            <div className={ui("eyebrow")}>EXAMPLE DEFAULTS</div>
            <h2 className={ui("panel-title")}>Transport setup</h2>
          <p className={ui("feature-description")}>
            Example values only. Open connection setup to view and change the active transport settings.
          </p>
          <div className={ui("profile-list")}>
            <div className={ui("profile-item")}><span>Bluetooth</span><b className={ui("profile-value")}>Paired Windows COM port</b></div>
            <div className={ui("profile-item")}><span>USB serial</span><b className={ui("profile-value")}>57600 baud · 8N1</b></div>
            <div className={ui("profile-item")}><span>Wi-Fi / TCP</span><b className={ui("profile-value")}>192.168.2.6 : 80</b></div>
          </div>
          <Button variant="secondary" onClick={onConnect}>Open connection setup</Button>
        </Card>

        <Card className={ui("panel settings-panel")}>
          <div className={ui("eyebrow")}>DATA AND SAFETY</div>
          <h2 className={ui("panel-title")}>Session status</h2>
          <div className={ui("settings-status-list")}>
            <div><span>Transport</span><Badge variant={connected ? "success" : "secondary"}>{connected ? "Open" : "Disconnected"}</Badge></div>
            <div><span>Latest ECU read</span><b>{data ? (data.crc_valid ? "CRC verified" : "Unverified") : "Not read"}</b></div>
            <div><span>RPM limit write</span><Badge variant={dummyConnected ? "success" : "secondary"}>{dummyConnected ? "Simulated" : data?.crc_valid ? "CRC verified" : "Read required"}</Badge></div>
          </div>
          <p className={ui("settings-note")}>{dummyConnected ? "Map, calibration, and settings changes are simulated and reset when the session ends." : "Map reads are displayed as returned. Sample map edits and preview switches remain local."}</p>
        </Card>
      </div>
    </div>
  );
}

function RpmLimitPanel({
  connected,
  dummyConnected,
  data,
  reading,
  writing,
  onRead,
  onWrite,
}: {
  connected: boolean;
  dummyConnected: boolean;
  data: EcuMapRead | null;
  reading: boolean;
  writing: boolean;
  onRead: () => void;
  onWrite: (rpmLimit: number) => Promise<void>;
}) {
  const [value, setValue] = useState(data ? String(data.rpm_limit) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!confirmOpen) {
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
      return;
    }
    dialogRef.current?.querySelector<HTMLElement>("[data-dialog-cancel]")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        setConfirmOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
      if (!buttons?.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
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
  }, [confirmOpen, saving]);
  useEffect(() => {
    setValue(data ? String(data.rpm_limit) : "");
    setError("");
  }, [data?.core, data?.rpm_limit]);

  const save = async () => {
    const rpmLimit = Number(value);
    if (!Number.isInteger(rpmLimit) || rpmLimit < 1000 || rpmLimit > 16000) {
      setError("Enter a whole number from 1,000 to 16,000 RPM.");
      return;
    }
    if (!data?.crc_valid) {
      setError("Read a CRC-verified ECU map before changing the RPM limit.");
      return;
    }
    setError("");
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmOpen(true);
  };

  const confirmSave = async () => {
    const rpmLimit = Number(value);
    if (!Number.isInteger(rpmLimit) || rpmLimit < 1000 || rpmLimit > 16000 || !data?.crc_valid || reading || writing) return;
    setConfirmOpen(false);
    setSaving(true);
    try {
      await onWrite(rpmLimit);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={ui("panel settings-panel")}>
      <div className={ui("panel-heading")}>
        <div>
          <div className={ui("eyebrow")}>ECU CALIBRATION</div>
          <h2 className={ui("panel-title")}>RPM limit</h2>
        </div>
        <Badge variant={data?.crc_valid ? "success" : "secondary"}>
          {data?.crc_valid ? `MAP ${data.core} · CRC VERIFIED` : "READ REQUIRED"}
        </Badge>
      </div>
      <p className={ui("feature-description")}>
        Writes the legacy calibration RPM limit and verifies the ECU calibration and map CRCs.
      </p>
      <div className={ui("tps-calibration-fields")}>
        <label className={ui("tps-calibration-field")}>
          RPM limit
          <input
            type="number"
            min="1000"
            max="16000"
            step="1"
            value={value}
            disabled={!data || reading || writing || saving}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className={ui("tps-calibration-field")}>
          Verified current value
          <b>{data?.crc_valid ? `${data.rpm_limit.toLocaleString()} RPM` : "No verified read"}</b>
        </div>
      </div>
      {error && <div className={ui("connect-error")} role="alert">{error}</div>}
      <div className={ui("settings-actions")}>
        <span>{data?.crc_valid ? "Requires a fresh verified read after reconnecting." : "Connect and read the ECU before writing."}</span>
        {!data && connected && <Button variant="secondary" size="sm" disabled={reading || writing} onClick={onRead}>Read ECU calibration</Button>}
        <Button
          size="sm"
          disabled={!connected || !data?.crc_valid || reading || writing || saving || value === String(data?.rpm_limit ?? "")}
          onClick={() => void save()}
        >
          {writing || saving ? "Writing and verifying…" : "Write RPM limit"}
        </Button>
      </div>
      {confirmOpen && (
        <div className={ui("confirm-backdrop")} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setConfirmOpen(false); }}>
          <section ref={dialogRef} className={ui("confirm-dialog")} role="alertdialog" aria-modal="true" aria-labelledby="rpm-write-title" aria-describedby="rpm-write-description">
            <div className={ui("eyebrow")}>{dummyConnected ? "SIMULATED ECU WRITE" : "ECU CALIBRATION WRITE"}</div>
            <h2 id="rpm-write-title" className={ui("confirm-title")}>Write {Number(value).toLocaleString()} RPM limit?</h2>
            <p id="rpm-write-description" className={ui("confirm-description")}>
              Map {data?.core} calibration will be updated and its CRC checked. Continue only if the correct ECU and map are connected.
            </p>
            <div className={ui("confirm-actions")}>
              <Button data-dialog-cancel variant="secondary" disabled={saving} onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button disabled={saving || reading || writing} onClick={() => void confirmSave()}>{saving || writing ? "Writing and verifying…" : "Write RPM limit"}</Button>
            </div>
          </section>
        </div>
      )}
    </Card>
  );
}

type TpsCalibrationDraft = { closed: string; open: string };
const tpsCalibrationStorageKey = "juken-ecu-studio.tps-calibration.v1";

function readTpsCalibration(): TpsCalibrationDraft | null {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(tpsCalibrationStorageKey) ?? "null");
    if (!stored || typeof stored !== "object") return null;
    const values = stored as Record<string, unknown>;
    if (typeof values.closed !== "number" || !Number.isFinite(values.closed) || typeof values.open !== "number" || !Number.isFinite(values.open)) return null;
    return { closed: String(values.closed), open: String(values.open) };
  } catch {
    return null;
  }
}

function TpsCalibrationPanel() {
  const [draft, setDraft] = useState<TpsCalibrationDraft>(() => readTpsCalibration() ?? { closed: "", open: "" });
  const [saved, setSaved] = useState(() => readTpsCalibration() !== null);
  const [currentRaw, setCurrentRaw] = useState("");
  const [storageError, setStorageError] = useState("");
  const closed = Number(draft.closed);
  const open = Number(draft.open);
  const current = Number(currentRaw);
  const endpointsValid = draft.closed.trim() !== "" && draft.open.trim() !== "" && Number.isFinite(closed) && Number.isFinite(open) && closed !== open;
  const currentValid = currentRaw.trim() !== "" && Number.isFinite(current);
  const position = endpointsValid && currentValid ? Math.max(0, Math.min(100, ((current - closed) / (open - closed)) * 100)) : null;

  const save = () => {
    if (!endpointsValid) return;
    try {
      window.localStorage.setItem(tpsCalibrationStorageKey, JSON.stringify({ closed, open }));
      setSaved(true);
      setStorageError("");
    } catch {
      setStorageError("Could not save this setup in local storage.");
    }
  };

  const reset = () => {
    try {
      window.localStorage.removeItem(tpsCalibrationStorageKey);
    } catch {
      setStorageError("Could not clear the saved setup from local storage.");
      return;
    }
    setDraft({ closed: "", open: "" });
    setCurrentRaw("");
    setSaved(false);
    setStorageError("");
  };

  return (
    <section className={ui("panel calibration-panel tps-calibration-panel")}>
      <div className={ui("panel-heading")}>
        <div>
          <div className={ui("eyebrow")}>THROTTLE POSITION SENSOR</div>
          <h2 className={ui("panel-title")}>TPS calibration</h2>
        </div>
        <Badge variant={saved ? "success" : "secondary"}>{saved ? "SAVED LOCALLY" : endpointsValid ? "UNSAVED" : "SET ENDPOINTS"}</Badge>
      </div>
      <p className={ui("feature-description")}>
        Capture closed and fully open raw readings from the ECU to set TPS endpoints automatically. ECU raw TPS readings are not available in this protocol yet.
      </p>
      <div className={ui("tps-capture-row")}>
        <div><b>Automatic endpoint capture</b><small>Requires raw TPS readings from the connected ECU.</small></div>
        <Button size="sm" variant="secondary" disabled title="Raw TPS readings are not available from the current ECU protocol">Capture closed throttle</Button>
        <Button size="sm" variant="secondary" disabled title="Raw TPS readings are not available from the current ECU protocol">Capture fully open</Button>
      </div>
      <div className={ui("tps-calibration-fields")}>
        <label className={ui("tps-calibration-field")}>
          Closed throttle raw
          <input type="number" step="any" value={draft.closed} onChange={(event) => { setDraft((value) => ({ ...value, closed: event.target.value })); setSaved(false); }} />
        </label>
        <label className={ui("tps-calibration-field")}>
          Fully open raw
          <input type="number" step="any" value={draft.open} onChange={(event) => { setDraft((value) => ({ ...value, open: event.target.value })); setSaved(false); }} />
        </label>
        <label className={ui("tps-calibration-field")}>
          Current raw reading
          <input type="number" step="any" value={currentRaw} onChange={(event) => setCurrentRaw(event.target.value)} />
        </label>
      </div>
      <div className={ui("tps-position-preview")}>
        <div><span>CALCULATED THROTTLE POSITION</span><b>{position === null ? "Enter valid endpoints and a current reading" : `${position.toFixed(1)}%`}</b></div>
        {position !== null && <div className={ui("tps-position-track")}><i style={{ width: `${position}%` }} /></div>}
      </div>
      {!endpointsValid && draft.closed.trim() !== "" && draft.open.trim() !== "" && <p className={ui("tps-calibration-error")} role="alert">Closed and fully open readings must be different numeric values.</p>}
      {storageError && <p className={ui("tps-calibration-error")} role="alert">{storageError}</p>}
      <div className={ui("tps-calibration-actions")}>
        <span>Local profile only; this setup does not read or write TPS calibration to the ECU.</span>
        <div>
          <Button size="sm" disabled={!endpointsValid || saved} onClick={save}>Save local setup</Button>
          <Button size="sm" variant="secondary" disabled={!draft.closed && !draft.open && !currentRaw && !saved} onClick={reset}>Clear</Button>
        </div>
      </div>
    </section>
  );
}

function Shortcut({
  title,
  detail,
  icon: Icon,
  onClick,
}: {
  title: string;
  detail: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button className={ui("shortcut")} onClick={onClick}>
      <span className={ui("shortcut-icon")}><Icon aria-hidden="true" /></span>
      <div className={ui("shortcut-copy")}>
        <b className={ui("shortcut-title")}>{title}</b>
        <small className={ui("shortcut-detail")}>{detail}</small>
      </div>
      <ArrowRight className={ui("shortcut-arrow")} aria-hidden="true" />
    </button>
  );
}

function CalibrationValues({
  label,
  values,
  editable,
  onChange,
}: {
  label: string;
  values: number[];
  editable: boolean;
  onChange: (values: number[]) => void;
}) {
  return (
    <section className={ui("calibration-array")}>
      <div className={ui("calibration-array-heading")}>
        <div>
          <h4>{label}</h4>
          <small>{values.length} points - 1-based ECU order</small>
        </div>
        <span className={ui("calibration-array-mode", editable && "calibration-array-mode-editable")}>
          {editable ? "SIMULATOR EDIT" : "READ ONLY"}
        </span>
      </div>
      <div className={ui("warmup-values")}>
        {values.map((value, index) => (
          <div className={ui("warmup-value")} key={index}>
            <small className={ui("warmup-index")}>POINT {String(index + 1).padStart(2, "0")}</small>
            {editable
              ? <input aria-label={`${label}, point ${index + 1}`} className={ui("warmup-input")} type="number" step="1" value={value} onChange={(event) => onChange(values.map((item, itemIndex) => itemIndex === index ? Number(event.target.value) : item))} />
              : <b className={ui("warmup-raw-value")}>{value}</b>}
          </div>
        ))}
      </div>
    </section>
  );
}

function CalibrationSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className={ui("calibration-summary-item")}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
