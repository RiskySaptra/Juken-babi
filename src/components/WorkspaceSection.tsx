import { ui } from "../lib/ui";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CircleHelp,
  FileText,
  Pause,
  Play,
  RotateCcw,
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

const sampleSessions = [
  { id: "ride", name: "Ride_sample_01.jlg", duration: 154, size: "2.4 MB", date: "Sample · Demo" },
  { id: "bench", name: "Bench_idle_demo.jlg", duration: 48, size: "0.8 MB", date: "Sample · Demo" },
];

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;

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
  const [playing, setPlaying] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState(sampleSessions[0].id);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    "Rev limiter": true,
    "Cooling fan": true,
    "Traction control": false,
    "Auto protect": true,
  });
  const activeSession = sampleSessions.find((session) => session.id === activeSessionId) ?? sampleSessions[0];

  useEffect(() => {
    if (!playing || section !== "Data logger") return;
    const timer = window.setInterval(() => {
      setPlaybackPosition((position) => {
        const next = Math.min(100, position + playbackSpeed);
        if (next === 100) setPlaying(false);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing, playbackSpeed, section]);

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
                <i className={ui("status-dot", "status-pending")} /> ECU writes <b className={ui("status-value")}>Disabled</b>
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
          Calibration edits and ECU writes are not available. This screen only
          displays read results.
        </div>
      </section>
    );

  if (section === "Data logger") {
    const elapsed = activeSession.duration * (playbackPosition / 100);
    const sampleTotalDuration = sampleSessions.reduce((total, session) => total + session.duration, 0);
    const nextSpeed = playbackSpeed === 0.5 ? 1 : playbackSpeed === 1 ? 2 : 0.5;

    return (
      <div className={ui("logger-layout")}>
        <Card className={ui("panel logger-panel")}>
          <div className={ui("panel-heading")}>
            <div>
              <div className={ui("eyebrow")}>SESSION LIBRARY</div>
              <h2 className={ui("panel-title")}>Recorded sessions</h2>
            </div>
            <Badge variant="secondary">2 demo files</Badge>
          </div>
          <p className={ui("feature-description")}>
            Choose a sample session to inspect the playback layout. ECU downloads and JLG file parsing are not available yet.
          </p>
          <div className={ui("logger-library-summary")}>
            <div><span>Sessions</span><b>{sampleSessions.length}</b></div>
            <div><span>Total sample time</span><b>{formatTime(sampleTotalDuration)}</b></div>
            <div><span>Source</span><b>Local demo</b></div>
          </div>
          <div className={ui("logger-list-heading")}>
            <span>Available in this preview</span>
            <span>FILE · LENGTH · SIZE</span>
          </div>
          {sampleSessions.map((session) => (
            <LoggerRow
              key={session.id}
              name={session.name}
              detail={`${session.date} · ${formatTime(session.duration)} · ${session.size}`}
              active={session.id === activeSessionId}
              onClick={() => {
                setActiveSessionId(session.id);
                setPlaybackPosition(0);
                setPlaying(false);
                onLog(`Selected demo logger session ${session.name}.`);
              }}
            />
          ))}
          <div className={ui("local-warning")}>
            These are preview entries only. No logger files have been read from the ECU.
          </div>
        </Card>

        <Card className={ui("panel playback-panel")}>
          <div className={ui("panel-heading")}>
            <div>
              <div className={ui("eyebrow")}>PLAYBACK PREVIEW</div>
              <h2 className={ui("playback-title")}>{activeSession.name.replace(".jlg", "")}</h2>
            </div>
            <Badge variant="secondary">SAMPLE</Badge>
          </div>
          <div className={ui("playback-meta")}>
            <span><FileText aria-hidden="true" /> {activeSession.size}</span>
            <span>{formatTime(activeSession.duration)} duration</span>
          </div>
          <div className={ui("chart-placeholder")}>
            <svg viewBox="0 0 520 130" preserveAspectRatio="none" aria-label="Sample RPM and throttle traces" role="img">
              <path className={ui("chart-gridline")} d="M0 25H520M0 65H520M0 105H520" />
              <path className={ui("chart-line-green")} d="M0 95 C30 80 38 88 66 60 S105 82 131 54 164 35 192 57 218 87 245 45 283 61 306 38 350 55 371 31 405 69 431 49 467 63 492 25 520 41" />
              <path className={ui("chart-line-blue")} d="M0 105 C28 101 36 96 68 99 S104 90 130 92 172 83 198 87 235 72 260 77 304 67 327 73 363 54 390 63 420 49 448 57 491 43 520 50" />
              <path className={ui("chart-playhead")} d={`M${playbackPosition * 5.2} 8V122`} />
            </svg>
          </div>
          <div className={ui("chart-legend")}>
            <span><i className={ui("legend-dot")} /> Engine speed (RPM)</span>
            <span><i className={ui("legend-dot", "legend-dot-red")} /> Throttle (%)</span>
          </div>
          <div className={ui("playback-time-row")}>
            <span>{formatTime(elapsed)}</span>
            <span>{formatTime(activeSession.duration)}</span>
          </div>
          <input
            className={ui("range-input")}
            aria-label="Playback position"
            type="range"
            min="0"
            max="100"
            step="1"
            value={playbackPosition}
            onChange={(event) => setPlaybackPosition(Number(event.target.value))}
          />
          <div className={ui("playback-controls")}>
            <Button variant="secondary" size="sm" onClick={() => setPlaybackPosition(0)}>
              <RotateCcw aria-hidden="true" /> Restart
            </Button>
            <Button size="sm" onClick={() => {
              if (playbackPosition >= 100) setPlaybackPosition(0);
              setPlaying((current) => !current);
            }}>
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              {playing ? "Pause" : "Play"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPlaybackSpeed(nextSpeed)}>
              {playbackSpeed}× speed
            </Button>
          </div>
        </Card>
      </div>
    );
  }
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
            <div><span>ECU writes</span><Badge variant="secondary">Disabled</Badge></div>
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

function LoggerRow({
  name,
  detail,
  active,
  onClick,
}: {
  name: string;
  detail: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button className={ui("logger-row", active && "logger-row-active")} onClick={onClick} aria-pressed={active}>
      <FileText className={ui("file-icon")} aria-hidden="true" />
      <div className={ui("logger-info")}>
        <b className={ui("logger-name")}>{name}</b>
        <small className={ui("logger-detail")}>{detail}</small>
      </div>
      <span className={ui("sample-tag")}>SAMPLE</span>
      <ArrowRight className={ui("logger-open-icon")} aria-hidden="true" />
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
