import { useMemo, useState } from "react";
import { Activity, Download, RotateCcw } from "lucide-react";
import { ui } from "../lib/ui";
import type { EcuMapRead } from "../types";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

type Sample = {
  id: number;
  rpm: number;
  throttle: number;
  targetAfr: number;
  measuredAfr: number;
  correction: number;
  rpmCell: number;
  loadCell: number;
};

type Props = {
  connected: boolean;
  data: EcuMapRead | null;
  reading: boolean;
  onConnect: () => void;
  onRead: () => void;
  onLog: (message: string) => void;
};

const fieldClass = ui("live-map-input");
const rpmLabel = (cell: number) => 1000 + cell * 250;
const loadLabel = (cell: number) => (cell === 0 ? 2 : cell * 5);

export function LiveMappingPage({ connected, data, reading, onConnect, onRead, onLog }: Props) {
  const [active, setActive] = useState(false);
  const [rpm, setRpm] = useState("3000");
  const [throttle, setThrottle] = useState("20");
  const [targetAfr, setTargetAfr] = useState("13.0");
  const [measuredAfr, setMeasuredAfr] = useState("13.5");
  const [samples, setSamples] = useState<Sample[]>([]);
  const [error, setError] = useState("");
  const ready = connected && data?.crc_valid === true;

  const cells = useMemo(() => {
    const grouped = new Map<string, Sample[]>();
    for (const sample of samples) {
      const key = `${sample.loadCell}:${sample.rpmCell}`;
      grouped.set(key, [...(grouped.get(key) ?? []), sample]);
    }
    return [...grouped.entries()].map(([key, values]) => {
      const [load, speed] = key.split(":").map(Number);
      return {
        load,
        speed,
        count: values.length,
        correction: values.reduce((sum, item) => sum + item.correction, 0) / values.length,
      };
    }).sort((a, b) => a.load - b.load || a.speed - b.speed);
  }, [samples]);

  const recordSample = () => {
    setError("");
    const rpmValue = Number(rpm);
    const throttleValue = Number(throttle);
    const targetValue = Number(targetAfr);
    const measuredValue = Number(measuredAfr);
    if (!active) {
      setError("Start a mapping session before recording a sample.");
      return;
    }
    if (!ready) {
      setError("Connect and read a CRC-verified ECU map before recording samples.");
      return;
    }
    if (!Number.isFinite(rpmValue) || rpmValue < 1000 || rpmValue > 16000 || !Number.isFinite(throttleValue) || throttleValue < 0 || throttleValue > 100 || !Number.isFinite(targetValue) || targetValue < 8 || targetValue > 25 || !Number.isFinite(measuredValue) || measuredValue < 8 || measuredValue > 25) {
      setError("Enter RPM from 1,000 to 16,000, throttle from 0 to 100%, and AFR values from 8.0 to 25.0.");
      return;
    }
    const rpmCell = Math.max(0, Math.min(60, Math.round((rpmValue - 1000) / 250)));
    const loadCell = Math.max(0, Math.min(18, Math.round(throttleValue / 5)));
    const correction = (measuredValue / targetValue - 1) * 100;
    const sample: Sample = {
      id: Date.now(), rpm: rpmValue, throttle: throttleValue,
      targetAfr: targetValue, measuredAfr: measuredValue,
      correction, rpmCell, loadCell,
    };
    setSamples((current) => [...current, sample]);
    onLog(`Live mapping sample recorded at ${rpmValue} RPM / ${throttleValue}% throttle (${correction >= 0 ? "+" : ""}${correction.toFixed(1)}% fuel estimate).`);
  };

  const exportReport = () => {
    const rows = [
      "Load bin (%),RPM bin,Samples,Average fuel correction (%)",
      ...cells.map((cell) => `${loadLabel(cell.load)},${rpmLabel(cell.speed)},${cell.count},${cell.correction.toFixed(2)}`),
    ];
    const url = URL.createObjectURL(new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `juken-live-mapping-${data?.core ?? "session"}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onLog(`Exported live mapping report with ${samples.length} samples in ${cells.length} bins.`);
  };

  const startOrStop = () => {
    if (!ready) return;
    setActive((current) => !current);
    setError("");
    onLog(active ? "Live mapping session paused." : `Live mapping session started from verified map ${data.core}.`);
  };

  const clearSession = () => {
    setActive(false);
    setSamples([]);
    setError("");
    onLog("Live mapping session cleared.");
  };

  return (
    <div className={ui("live-map-layout")}>
      <Card className={ui("panel live-map-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>GUIDED TUNING WORKFLOW</div>
            <h2 className={ui("panel-title")}>Live mapping session</h2>
          </div>
          <Badge variant={active ? "success" : ready ? "secondary" : "destructive"}>
            {active ? "SESSION ACTIVE" : ready ? "READY" : "READ REQUIRED"}
          </Badge>
        </div>
        <p className={ui("feature-description")}>
          Record steady-state RPM, throttle, and wideband AFR observations. The app groups them into the reference pattern bins and calculates a fuel correction estimate for review.
        </p>
        <div className={ui("live-map-steps")}>
          <div className={ui("live-map-step", ready && "live-map-step-done")}><b>1</b><span><strong>Verify source</strong><small>{ready ? `Map ${data?.core} · CRC verified` : "Connect and read a map"}</small></span></div>
          <div className={ui("live-map-step", samples.length > 0 && "live-map-step-done")}><b>2</b><span><strong>Capture observations</strong><small>Hold a stable RPM and throttle region</small></span></div>
          <div className={ui("live-map-step", cells.length > 0 && "live-map-step-done")}><b>3</b><span><strong>Review correction bins</strong><small>Export the report for review</small></span></div>
        </div>

        {!ready && (
          <div className={ui("live-map-prerequisite")}>
            <span>{connected ? "Read a map and verify its CRC before starting a session." : "Connect to the ECU, then read a map before starting a session."}</span>
            <Button size="sm" disabled={reading} onClick={connected ? onRead : onConnect}>
              {reading ? "Reading ECU…" : connected ? "Read ECU map" : "Connect ECU"}
            </Button>
          </div>
        )}

        <div className={ui("live-map-actions")}>
          <Button disabled={!ready} onClick={startOrStop}>
            <Activity aria-hidden="true" /> {active ? "Pause session" : "Start session"}
          </Button>
          <Button variant="outline" disabled={samples.length === 0} onClick={exportReport}>
            <Download aria-hidden="true" /> Export correction CSV
          </Button>
          <Button variant="ghost" disabled={samples.length === 0} onClick={clearSession}>
            <RotateCcw aria-hidden="true" /> Clear session
          </Button>
        </div>
        <div className={ui("live-map-manual-note")}>
          RPM, throttle, and AFR are entered from your live instruments. ECU telemetry streaming and map writes are not enabled in this build. The correction is an estimate and is never applied automatically.
        </div>
      </Card>

      <Card className={ui("panel live-map-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>OBSERVATION</div>
            <h2 className={ui("panel-title")}>Capture a steady cell</h2>
          </div>
          <Badge variant={active ? "success" : "secondary"}>{active ? "RECORDING" : "PAUSED"}</Badge>
        </div>
        <div className={ui("live-map-form")}>
          <label>Engine speed (RPM)<input className={fieldClass} type="number" min="1000" max="16000" step="50" value={rpm} onChange={(event) => setRpm(event.target.value)} /></label>
          <label>Throttle (%)<input className={fieldClass} type="number" min="0" max="100" step="0.5" value={throttle} onChange={(event) => setThrottle(event.target.value)} /></label>
          <label>Target AFR<input className={fieldClass} type="number" min="8" max="25" step="0.1" value={targetAfr} onChange={(event) => setTargetAfr(event.target.value)} /></label>
          <label>Measured AFR<input className={fieldClass} type="number" min="8" max="25" step="0.1" value={measuredAfr} onChange={(event) => setMeasuredAfr(event.target.value)} /></label>
        </div>
        <div className={ui("live-map-correction")}>
          <span>Fuel estimate from current reading</span>
          <b>{Number(targetAfr) > 0 && Number.isFinite(Number(measuredAfr)) ? `${((Number(measuredAfr) / Number(targetAfr) - 1) * 100) >= 0 ? "+" : ""}${((Number(measuredAfr) / Number(targetAfr) - 1) * 100).toFixed(1)}%` : "—"}</b>
        </div>
        {error && <div className={ui("connect-error")} role="alert">{error}</div>}
        <div className={ui("live-map-actions")}>
          <Button disabled={!active || !ready} onClick={recordSample}>Record sample</Button>
          <span className={ui("live-map-sample-count")}>{samples.length} samples · {cells.length} occupied bins</span>
        </div>
        <div className={ui("live-map-formula")}>
          <b>Correction estimate</b>
          <span>(measured AFR ÷ target AFR − 1) × 100. Positive values indicate the measured mixture is leaner than target.</span>
        </div>
      </Card>

      <Card className={ui("panel live-map-panel live-map-review")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>REVIEW BEFORE USE</div>
            <h2 className={ui("panel-title")}>Correction bins</h2>
          </div>
          <Badge variant="secondary">{cells.length} bins</Badge>
        </div>
        {cells.length === 0 ? (
          <div className={ui("empty-read")}><b className={ui("shortcut-title")}>No observations yet</b><small className={ui("shortcut-detail")}>Start a session and record stable readings to build a correction report.</small></div>
        ) : (
          <div className={ui("live-map-table-wrap")}>
            <table className={ui("live-map-table")}>
              <thead><tr><th>Throttle bin</th><th>RPM bin</th><th>Samples</th><th>Mean fuel estimate</th></tr></thead>
              <tbody>{cells.map((cell) => <tr key={`${cell.load}:${cell.speed}`}><td>{loadLabel(cell.load)}%</td><td>{rpmLabel(cell.speed).toLocaleString()}</td><td>{cell.count}</td><td className={ui(cell.correction > 0 ? "live-map-lean" : cell.correction < 0 ? "live-map-rich" : "")}>{cell.correction >= 0 ? "+" : ""}{cell.correction.toFixed(1)}%</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
