import { ui } from "../lib/ui";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CircleHelp,
  Droplets,
  Fuel,
  Gauge,
  SlidersHorizontal,
  Thermometer,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { EcuMapRead, NavItem } from "../types";
import { MetricCard } from "./MetricCard";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import { LoggerWorkspace } from "./LoggerWorkspace";

type Props = {
  section: "Overview" | "Calibration" | "Data logger" | "Settings";
  connected: boolean;
  data: EcuMapRead | null;
  readError: string;
  reading: boolean;
  onConnect: () => void;
  onRead: () => void;
  onLog: (message: string) => void;
  onNavigate: (item: NavItem) => void;
};

export function WorkspaceSection({
  section,
  connected,
  data,
  readError,
  reading,
  onConnect,
  onRead,
  onLog,
  onNavigate,
}: Props) {
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    "Rev limiter": true,
    "Cooling fan": true,
    "Traction control": false,
    "Auto protect": true,
  });

  if (section === "Overview")
    return (
      <>
        <section className={ui("metric-grid")}>
          <MetricCard
            label="Engine speed"
            value="2,840"
            unit="RPM"
            change="DEMO DATA"
            icon={Gauge}
          />
          <MetricCard
            label="Throttle position"
            value="32.4"
            unit="%"
            change="DEMO DATA"
            icon={Activity}
          />
          <MetricCard
            label="Engine temperature"
            value="78"
            unit="°C"
            change="DEMO DATA"
            icon={Thermometer}
          />
          <MetricCard
            label="Battery voltage"
            value="13.8"
            unit="V"
            change="DEMO DATA"
            icon={BatteryCharging}
          />
        </section>
        <div className={ui("overview-grid")}>
          <Card className={ui("panel overview-panel")}>
            <div className={ui("panel-heading")}>
              <div>
                <div className={ui("eyebrow")}>SESSION</div>
                <h2 className={ui("panel-title")}>Connection overview</h2>
              </div>
              <Badge variant={connected ? "success" : "secondary"}>
                {connected ? "Connected" : "Offline"}
              </Badge>
            </div>
            <p className={ui("feature-description")}>
              {connected
                ? "Transport is open. Use Read ECU from a map page to request data."
                : "Connect through a USB serial adapter, paired Bluetooth COM port, or ECU Wi-Fi TCP adapter."}
            </p>
            <Button
              variant={connected ? "secondary" : "default"}
              onClick={onConnect}
            >
              {connected ? "Connection settings" : "Set up connection"}
            </Button>
          </Card>
          <Card className={ui("panel overview-panel")}>
            <div>
              <div className={ui("eyebrow")}>MAP WORKSPACES</div>
              <h2 className={ui("panel-title")}>Jump back in</h2>
            </div>
            <div className={ui("shortcut-list")}>
              <Shortcut
                title="Fuel map"
                detail="Fuel correction and base fuel"
                icon={Fuel}
                onClick={() => onNavigate("Fuel map")}
              />
              <Shortcut
                title="Ignition map"
                detail="Spark timing table"
                icon={Zap}
                onClick={() => onNavigate("Ignition map")}
              />
              <Shortcut
                title="Injector map"
                detail="Injection timing table"
                icon={Droplets}
                onClick={() => onNavigate("Injector map")}
              />
              <Shortcut
                title="Calibration"
                detail="Start fuel and warm-up arrays"
                icon={SlidersHorizontal}
                onClick={() => onNavigate("Calibration")}
              />
            </div>
          </Card>
          <Card className={ui("panel overview-panel")}>
            <div className={ui("eyebrow")}>SESSION STATUS</div>
            <div className={ui("status-checks")}>
              <div className={ui("status-row")}>
                <i className={ui("status-dot")} /> Transport link <b className={ui("status-value")}>{connected ? "Open" : "Offline"}</b>
              </div>
              <div className={ui("status-row")}>
                <i className={ui("status-dot", !data?.crc_valid && "status-pending")} /> ECU map read{" "}
                <b className={ui("status-value")}>
                  {data
                    ? data.crc_valid
                      ? "CRC verified"
                      : "Unverified"
                    : "Not read"}
                </b>
              </div>
              <div className={ui("status-row")}>
                <i className={ui("status-dot", "status-pending")} /> Map writes <b className={ui("status-value")}>CRC checked</b>
              </div>
            </div>
          </Card>
        </div>
      </>
    );

  if (section === "Calibration")
    return (
      <section className={ui("panel calibration-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>CALIBRATION · READ ONLY</div>
            <h2 className={ui("panel-title")}>Start and warm-up calibration</h2>
          </div>
          <Badge variant={data?.crc_valid ? "success" : data ? "destructive" : "secondary"}>
            {data
              ? data.crc_valid
                ? "CRC VERIFIED"
                : "UNVERIFIED"
              : "NO ECU READ"}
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
                <p>Values are shown in ECU order, starting at index 1.</p>
              </div>
              <span><CheckCircle2 aria-hidden="true" /> Read only</span>
            </div>
            <div className={ui("warmup-read-grid")}>
              <CalibrationValues label="Start fuel" values={data.fuel_start} />
              <CalibrationValues label="Warm-up axis" values={data.warmup_axis} />
              <CalibrationValues label="Warm-up fuel" values={data.warmup_fuel} />
              <CalibrationValues label="Warm-up spark" values={data.warmup_spark} />
            </div>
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
        <div className={ui("local-warning")}>
          Calibration edits and settings writes are not available. This screen
          only displays calibration read results.
        </div>
      </section>
    );

  if (section === "Data logger") return <LoggerWorkspace onLog={onLog} />;
  return (
    <div className={ui("settings-layout")}>
      <Card className={ui("panel settings-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>LOCAL PREVIEW</div>
            <h2 className={ui("panel-title")}>ECU behavior controls</h2>
          </div>
          <Badge variant="secondary">Not sent to ECU</Badge>
        </div>
        <p className={ui("feature-description")}>
          These switches show a local settings layout only. They do not change the connected ECU.
        </p>
        <div className={ui("settings-group-label")}>Sample configuration</div>
        {Object.entries(toggles).map(([name, enabled]) => (
          <div className={ui("setting-row")} key={name}>
            <div className={ui("setting-copy")}>
              <b className={ui("setting-title")}>{name}</b>
              <small className={ui("setting-detail")}>
                {name === "Rev limiter"
                  ? "Engine speed protection preview"
                  : name === "Cooling fan"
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
          <span>Changes are temporary and stay in this preview.</span>
          <Button variant="outline" size="sm" onClick={() => setToggles({
            "Rev limiter": true,
            "Cooling fan": true,
            "Traction control": false,
            "Auto protect": true,
          })}>
            Reset preview
          </Button>
        </div>
      </Card>

      <div className={ui("settings-side")}>
        <Card className={ui("panel settings-panel")}>
          <div className={ui("eyebrow")}>CONNECTION PROFILE</div>
          <h2 className={ui("panel-title")}>Transport setup</h2>
          <p className={ui("feature-description")}>
            Review connection defaults or open the connection dialog to choose a link.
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
            <div><span>Settings writes</span><Badge variant="secondary">Disabled</Badge></div>
          </div>
          <p className={ui("settings-note")}>Map reads are displayed as returned. Sample map edits and preview switches remain local.</p>
        </Card>
      </div>
    </div>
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
}: {
  label: string;
  values: number[];
}) {
  return (
    <section className={ui("calibration-array")}>
      <div className={ui("calibration-array-heading")}>
        <h4>{label}</h4>
        <span>RAW</span>
      </div>
      <div className={ui("warmup-values")}>
        {values.map((value, index) => (
          <span className={ui("warmup-value")} key={index}>
            <small className={ui("warmup-index")}>{index + 1}</small>
            {value}
          </span>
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
