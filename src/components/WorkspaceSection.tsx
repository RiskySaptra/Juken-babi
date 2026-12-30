import { useState } from "react";
import type { EcuMapRead, NavItem } from "../types";
import { MetricCard } from "./MetricCard";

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
  const [playing, setPlaying] = useState(false);
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    "Rev limiter": true,
    "Cooling fan": true,
    "Traction control": false,
    "Auto protect": true,
  });

  if (section === "Overview")
    return (
      <>
        <section className="metric-grid">
          <MetricCard
            label="ENGINE SPEED"
            value="2,840"
            unit="RPM"
            change="SAMPLE ONLY"
            icon="↗"
          />
          <MetricCard
            label="THROTTLE POSITION"
            value="32.4"
            unit="%"
            change="SAMPLE ONLY"
            icon="◉"
          />
          <MetricCard
            label="ENGINE TEMPERATURE"
            value="78"
            unit="°C"
            change="SAMPLE ONLY"
            icon="⌁"
          />
          <MetricCard
            label="BATTERY VOLTAGE"
            value="13.8"
            unit="V"
            change="SAMPLE ONLY"
            icon="ϟ"
          />
        </section>
        <div className="overview-grid">
          <section className="panel overview-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">SESSION</div>
                <h2>Connection overview</h2>
              </div>
              <span className={`overview-state ${connected ? "ok" : ""}`}>
                {connected ? "LINK OPEN" : "OFFLINE"}
              </span>
            </div>
            <p>
              {connected
                ? "Transport is open. Use Read ECU from a map page to request data."
                : "Connect through a USB serial adapter, paired Bluetooth COM port, or ECU Wi-Fi TCP adapter."}
            </p>
            <button className="btn primary" onClick={onConnect}>
              {connected ? "Connection settings" : "Set up connection"}
            </button>
          </section>
          <section className="panel overview-panel">
            <div className="eyebrow">MAP WORKSPACES</div>
            <div className="shortcut-list">
              <Shortcut
                title="Fuel map"
                detail="Fuel correction and base fuel"
                onClick={() => onNavigate("Fuel map")}
              />
              <Shortcut
                title="Ignition map"
                detail="Spark timing table"
                onClick={() => onNavigate("Ignition map")}
              />
              <Shortcut
                title="Injector map"
                detail="Injection timing table"
                onClick={() => onNavigate("Injector map")}
              />
              <Shortcut
                title="Calibration"
                detail="Start fuel and warm-up arrays"
                onClick={() => onNavigate("Calibration")}
              />
            </div>
          </section>
          <section className="panel overview-panel">
            <div className="eyebrow">SESSION STATUS</div>
            <div className="status-checks">
              <div>
                <i /> Transport link <b>{connected ? "Open" : "Offline"}</b>
              </div>
              <div>
                <i className={data?.crc_valid ? "" : "pending"} /> ECU map read{" "}
                <b>
                  {data
                    ? data.crc_valid
                      ? "CRC verified"
                      : "Unverified"
                    : "Not read"}
                </b>
              </div>
              <div>
                <i className="pending" /> ECU writes <b>Disabled</b>
              </div>
            </div>
          </section>
        </div>
      </>
    );

  if (section === "Calibration")
    return (
      <section className="panel calibration-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">CALIBRATION · READ ONLY</div>
            <h2>Start and warm-up calibration</h2>
          </div>
          <span
            className={`crc-badge ${data?.crc_valid ? "valid" : "invalid"}`}
          >
            {data
              ? data.crc_valid
                ? "CRC VERIFIED"
                : "UNVERIFIED"
              : "NO ECU READ"}
          </span>
        </div>
        <p className="feature-description">
          Read current calibration arrays from the selected map ID. Values stay
          raw until model-specific units are confirmed.
        </p>
        {data ? (
          <div className="warmup-read-grid">
            <CalibrationValues label="START FUEL" values={data.fuel_start} />
            <CalibrationValues label="WARM-UP AXIS" values={data.warmup_axis} />
            <CalibrationValues label="WARM-UP FUEL" values={data.warmup_fuel} />
            <CalibrationValues
              label="WARM-UP SPARK"
              values={data.warmup_spark}
            />
          </div>
        ) : (
          <div className="empty-read">
            <span>⌁</span>
            <b>Calibration has not been read</b>
            <small>
              Connect to the ECU, then request calibration and map data.
            </small>
            <button
              className="btn primary"
              disabled={!connected || reading}
              onClick={onRead}
            >
              {reading ? "Reading ECU…" : "Read ECU calibration"}
            </button>
          </div>
        )}
        {readError && <div className="connect-error">{readError}</div>}
        <div className="local-warning">
          Calibration edits and ECU writes are not available. This screen only
          displays read results.
        </div>
      </section>
    );

  if (section === "Data logger")
    return (
      <div className="logger-layout">
        <section className="panel logger-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">RECORDED SESSIONS</div>
              <h2>Data logger</h2>
            </div>
            <span className="live-tag">DEMO SESSION</span>
          </div>
          <p className="feature-description">
            Review the playback layout. Logger download and file parsing are not
            implemented yet.
          </p>
          <LoggerRow
            name="Ride_sample_01.jlg"
            detail="Sample · 00:02:34 · 2.4 MB"
            onClick={() => onLog("Sample logger entry selected.")}
          />
          <LoggerRow
            name="Bench_idle_demo.jlg"
            detail="Sample · 00:00:48 · 0.8 MB"
            onClick={() => onLog("Sample logger entry selected.")}
          />
          <div className="local-warning">
            No logger files were downloaded from the ECU.
          </div>
        </section>
        <section className="panel playback-panel">
          <div className="eyebrow">PLAYBACK PREVIEW</div>
          <h2>Ride_sample_01</h2>
          <div className="chart-placeholder">
            <svg viewBox="0 0 520 130" preserveAspectRatio="none">
              <path
                className="chart-gridline"
                d="M0 25H520M0 65H520M0 105H520"
              />
              <path
                className="chart-line green"
                d="M0 95 C30 80 38 88 66 60 S105 82 131 54 164 35 192 57 218 87 245 45 283 61 306 38 350 55 371 31 405 69 431 49 467 63 492 25 520 41"
              />
              <path
                className="chart-line blue"
                d="M0 105 C28 101 36 96 68 99 S104 90 130 92 172 83 198 87 235 72 260 77 304 67 327 73 363 54 390 63 420 49 448 57 491 43 520 50"
              />
            </svg>
          </div>
          <div className="chart-legend">
            <span>
              <i /> RPM
            </span>
            <span>
              <i /> TPS
            </span>
            <span>00:01:12 / 00:02:34</span>
          </div>
          <div className="playback-controls">
            <button onClick={() => setPlaying(!playing)}>
              {playing ? "Ⅱ Pause" : "▶ Play"}
            </button>
            <input
              aria-label="Playback position"
              type="range"
              min="0"
              max="100"
              defaultValue="45"
            />
            <span>1×</span>
          </div>
        </section>
      </div>
    );

  return (
    <div className="settings-layout">
      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">ECU CONTROLS</div>
            <h2>Settings and controls</h2>
          </div>
          <span className="readonly-badge">LOCAL PREVIEW</span>
        </div>
        <p className="feature-description">
          Toggle sample preferences to preview the screen. Changes stay in this
          UI and are never sent to hardware.
        </p>
        {Object.entries(toggles).map(([name, enabled]) => (
          <div className="setting-row" key={name}>
            <div>
              <b>{name}</b>
              <small>
                {name === "Rev limiter"
                  ? "Engine speed protection setting"
                  : name === "Cooling fan"
                    ? "Temperature based fan control"
                    : name === "Traction control"
                      ? "Traction support setting"
                      : "Protective ECU behavior"}
              </small>
            </div>
            <button
              className={`toggle ${enabled ? "on" : ""}`}
              aria-label={`Toggle ${name}`}
              onClick={() =>
                setToggles((current) => ({
                  ...current,
                  [name]: !current[name],
                }))
              }
            >
              <i />
            </button>
            <span className={enabled ? "setting-on" : "setting-off"}>
              {enabled ? "ON" : "OFF"}
            </span>
          </div>
        ))}
        <div className="local-warning">
          Saving settings to an ECU is disabled.
        </div>
      </section>
      <section className="panel settings-panel">
        <div className="eyebrow">CONNECTION PROFILE</div>
        <h2>Transport setup</h2>
        <p className="feature-description">
          Serial 57600 baud · 8N1 by default. Bluetooth uses the paired COM
          port.
        </p>
        <div className="profile-item">
          <span>Legacy Wi-Fi default</span>
          <b>192.168.2.6 : 80</b>
        </div>
        <button className="btn subtle" onClick={onConnect}>
          Open connection setup
        </button>
      </section>
    </div>
  );
}

function Shortcut({
  title,
  detail,
  onClick,
}: {
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick}>
      <span>▦</span>
      <div>
        <b>{title}</b>
        <small>{detail}</small>
      </div>
      <i>↗</i>
    </button>
  );
}

function LoggerRow({
  name,
  detail,
  onClick,
}: {
  name: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <div className="logger-row">
      <div className="file-icon">▤</div>
      <div className="logger-info">
        <b>{name}</b>
        <small>{detail}</small>
      </div>
      <span className="sample-tag">SAMPLE</span>
      <button className="small-action" onClick={onClick}>
        Open
      </button>
    </div>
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
    <div>
      <div className="eyebrow">{label} · RAW</div>
      <div className="warmup-values">
        {values.map((value, index) => (
          <span key={index}>
            <small>{index + 1}</small>
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
