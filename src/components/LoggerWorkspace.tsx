import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Pause, Play, RotateCcw, Upload } from "lucide-react";
import { ui } from "../lib/ui";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

type LogPoint = { time: number; rpm: number; throttle: number };
type LogSession = {
  id: string;
  name: string;
  duration: number;
  size: string;
  source: "sample" | "csv";
  points: LogPoint[];
  skippedRows?: number;
};

const STORAGE_KEY = "juken.logger.csv-sessions.v1";
const sampleSessions: LogSession[] = [
  makeSample("ride", "Ride_sample_01.csv", 154, 72),
  makeSample("bench", "Bench_idle_demo.csv", 48, 42),
];

function makeSample(id: string, name: string, duration: number, count: number): LogSession {
  const points = Array.from({ length: count }, (_, index) => {
    const progress = index / (count - 1);
    return {
      time: progress * duration,
      rpm: Math.round(1450 + 2100 * progress + 650 * Math.sin(index * 0.55) + 180 * Math.sin(index * 1.7)),
      throttle: Math.round(Math.max(2, Math.min(92, 24 + progress * 28 + 20 * Math.sin(index * 0.4)))),
    };
  });
  return { id, name, duration, size: "Demo", source: "sample", points };
}

function loadSavedSessions(): LogSession[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is LogSession =>
      item && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.duration === "number" && typeof item.size === "string" &&
      item.source === "csv" && Array.isArray(item.points) && item.points.length >= 2 &&
      item.points.every((point: LogPoint) => Number.isFinite(point.time) && Number.isFinite(point.rpm) && Number.isFinite(point.throttle)),
    );
  } catch {
    return [];
  }
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  if (quoted) throw new Error("The CSV has an unterminated quoted field.");
  return rows;
}

function parseTime(value: string): number | null {
  const numeric = Number(value);
  if (value.trim() !== "" && Number.isFinite(numeric)) return numeric;
  const clock = value.match(/^(\d{1,3}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
  if (clock) {
    const [first, second, third] = clock.slice(1);
    return third === undefined
      ? Number(first) * 60 + Number(second)
      : Number(first) * 3600 + Number(second) * 60 + Number(third);
  }
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp / 1000;
}

function parseLoggerCsv(text: string): { points: LogPoint[]; skippedRows: number } {
  const rows = parseCsvRows(text);
  if (rows.length < 3) throw new Error("Add a CSV header and at least two data rows.");
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const headers = rows[0].map(normalize);
  const rpmIndex = headers.findIndex((header) => ["rpm", "enginespeed", "enginerpm"].includes(header));
  const throttleIndex = headers.findIndex((header) => ["throttle", "tps", "throttleposition"].includes(header));
  const timeIndex = headers.findIndex((header) => ["time", "seconds", "elapsed", "elapsedtime", "timestamp"].includes(header));
  if (rpmIndex < 0 || throttleIndex < 0)
    throw new Error("CSV needs RPM and Throttle columns. Time is optional; accepted headers include RPM, Engine Speed, TPS, and Elapsed Time.");
  if (rows.length > 10002) throw new Error("CSV is over the 10,000-row import limit.");

  const parsed = rows.slice(1).map((row, index) => {
    const rpmCell = row[rpmIndex]?.replace(/,/g, "").trim() ?? "";
    const throttleCell = row[throttleIndex]?.replace("%", "").trim() ?? "";
    const rpm = rpmCell === "" ? Number.NaN : Number(rpmCell);
    const throttle = throttleCell === "" ? Number.NaN : Number(throttleCell);
    const time = timeIndex < 0 ? index : parseTime(row[timeIndex] ?? "");
    return { time, rpm, throttle };
  }).filter((point): point is { time: number; rpm: number; throttle: number } =>
    point.time !== null && Number.isFinite(point.rpm) && point.rpm >= 0 &&
    Number.isFinite(point.throttle) && point.throttle >= 0 && point.throttle <= 100,
  );
  if (parsed.length < 2) throw new Error("Could not find two valid rows. Check time, RPM, and 0–100% throttle values.");
  const origin = parsed[0].time;
  const points = parsed.map((point) => ({ ...point, time: point.time - origin }));
  if (points.some((point, index) => index > 0 && point.time < points[index - 1].time))
    throw new Error("Time values must move forward through the file.");
  return { points, skippedRows: rows.length - 1 - points.length };
}

const formatTime = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safeSeconds / 60).toString().padStart(2, "0")}:${(safeSeconds % 60).toString().padStart(2, "0")}`;
};

const formatSize = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export function LoggerWorkspace({ onLog }: { onLog: (message: string) => void }) {
  const [savedSessions, setSavedSessions] = useState<LogSession[]>(loadSavedSessions);
  const [activeId, setActiveId] = useState(sampleSessions[0].id);
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const sessions = useMemo(() => [...sampleSessions, ...savedSessions], [savedSessions]);
  const active = sessions.find((session) => session.id === activeId) ?? sampleSessions[0];
  const elapsed = active.duration * position / 100;
  const currentPoint = active.points.reduce((closest, point) =>
    Math.abs(point.time - elapsed) < Math.abs(closest.time - elapsed) ? point : closest,
  active.points[0] ?? { time: 0, rpm: 0, throttle: 0 });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSessions));
    } catch {
      setError("This browser could not save imported sessions. They remain available until you leave the logger.");
    }
  }, [savedSessions]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setPosition((current) => {
        const next = Math.min(100, current + (100 * 0.25 * speed) / Math.max(1, active.duration));
        if (next >= 100) setPlaying(false);
        return next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, speed, active.duration]);

  const importFile = async (file?: File) => {
    if (!file) return;
    setError("");
    setPlaying(false);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("CSV files must be 8 MB or smaller.");
      const { points, skippedRows } = parseLoggerCsv(await file.text());
      const duration = Math.max(1, points[points.length - 1].time);
      const session: LogSession = {
        id: `csv-${crypto.randomUUID()}`,
        name: file.name,
        duration,
        size: formatSize(file.size),
        source: "csv",
        points,
        skippedRows,
      };
      setSavedSessions((current) => [session, ...current]);
      setActiveId(session.id);
      setPosition(0);
      onLog(`Imported ${file.name}: ${points.length} valid logger samples${skippedRows ? `; skipped ${skippedRows} invalid rows` : ""}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const exportSession = () => {
    if (active.source !== "csv") return;
    const escapeCsv = (value: string | number) => {
      const text = String(value);
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = [
      "Time (s),RPM,Throttle (%)",
      ...active.points.map((point) => [point.time.toFixed(3), point.rpm, point.throttle].map(escapeCsv).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${active.name.replace(/\.csv$/i, "")}-export.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onLog(`Exported ${active.name} as CSV.`);
  };

  const deleteSession = () => {
    if (active.source !== "csv") return;
    if (!window.confirm(`Remove the saved log “${active.name}” from this device?`)) return;
    setPlaying(false);
    setSavedSessions((current) => current.filter((session) => session.id !== active.id));
    setActiveId(sampleSessions[0].id);
    setPosition(0);
    onLog(`Removed imported logger session ${active.name}.`);
  };

  const rpmValues = active.points.map((point) => point.rpm);
  const rpmMin = Math.min(...rpmValues);
  const rpmMax = Math.max(...rpmValues);
  const rpmRange = Math.max(100, rpmMax - rpmMin);
  const graphPath = (key: "rpm" | "throttle") => active.points.map((point, index) => {
    const x = active.points.length < 2 ? 0 : (point.time / active.duration) * 520;
    const value = key === "rpm"
      ? 115 - ((point.rpm - rpmMin) / rpmRange) * 100
      : 115 - (point.throttle / 100) * 100;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${value.toFixed(1)}`;
  }).join(" ");

  return (
    <div className={ui("logger-layout")}>
      <Card className={ui("panel logger-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>SESSION LIBRARY</div>
            <h2 className={ui("panel-title")}>Recorded sessions</h2>
          </div>
          <Badge variant="secondary">{sessions.length} sessions</Badge>
        </div>
        <p className={ui("feature-description")}>
          Import a CSV containing time, engine speed, and throttle data for local playback.
        </p>
        <input
          ref={fileRef}
          className="hidden"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            void importFile(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
        />
        <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
          <Upload aria-hidden="true" /> Import CSV log
        </Button>
        <div className={ui("logger-library-summary")}>
          <div><span>Sessions</span><b>{sessions.length}</b></div>
          <div><span>Combined time</span><b>{formatTime(sessions.reduce((total, session) => total + session.duration, 0))}</b></div>
          <div><span>Imported</span><b>{savedSessions.length}</b></div>
        </div>
        {error && <p className={ui("logger-error")} role="alert">{error}</p>}
        {active.source === "csv" && (active.skippedRows ?? 0) > 0 && <p className={ui("logger-help")} role="status">Skipped {active.skippedRows} invalid data rows during import.</p>}
        <div className={ui("logger-list-heading")}>
          <span>Local sessions</span>
          <span>FILE · LENGTH · SIZE</span>
        </div>
        <div className={ui("logger-session-list")}>
          {sessions.map((session) => (
            <button
              type="button"
              key={session.id}
              className={ui("logger-row", active.id === session.id && "logger-row-active")}
              aria-pressed={active.id === session.id}
              onClick={() => {
                setActiveId(session.id);
                setPosition(0);
                setPlaying(false);
                onLog(`Selected logger session ${session.name}.`);
              }}
            >
              <FileText className={ui("file-icon")} aria-hidden="true" />
              <span className={ui("logger-info")}>
                <b className={ui("logger-name")}>{session.name}</b>
                <small className={ui("logger-detail")}>
                  {session.source === "csv" ? "Imported CSV" : "Sample preview"} · {formatTime(session.duration)} · {session.size}
                </small>
              </span>
              <span className={ui("sample-tag")}>{session.source === "csv" ? "CSV" : "DEMO"}</span>
            </button>
          ))}
        </div>
        <p className={ui("logger-help")}>
          CSV headers: Time or Elapsed Time (optional), RPM or Engine Speed, and Throttle or TPS. Imported logs are saved on this device.
        </p>
      </Card>

      <Card className={ui("panel playback-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>LOGGER PLAYBACK</div>
            <h2 className={ui("playback-title")}>{active.name.replace(/\.csv$/i, "")}</h2>
          </div>
          <Badge variant={active.source === "csv" ? "success" : "secondary"}>
            {active.source === "csv" ? "IMPORTED" : "DEMO"}
          </Badge>
        </div>
        <div className={ui("playback-meta")}>
          <span><FileText aria-hidden="true" /> {active.points.length.toLocaleString()} samples</span>
          <span>{formatTime(active.duration)} duration · {active.size}</span>
        </div>
        <div className={ui("logger-chart")}>
          <svg viewBox="0 0 520 130" preserveAspectRatio="none" aria-label={`RPM from ${rpmMin} to ${rpmMax}; throttle from 0 to 100 percent; ${formatTime(active.duration)} duration`} role="img">
            <path className={ui("chart-gridline")} d="M0 15H520M0 65H520M0 115H520" />
            <path className={ui("chart-line-green")} d={graphPath("rpm")} />
            <path className={ui("chart-line-blue")} d={graphPath("throttle")} />
            <path className={ui("chart-playhead")} d={`M${position * 5.2} 8V122`} />
          </svg>
        </div>
        <div className={ui("chart-axis-labels")} aria-hidden="true">
          <span>RPM {rpmMin.toLocaleString()}–{rpmMax.toLocaleString()}</span>
          <span>Throttle 0–100%</span>
          <span>Time 00:00–{formatTime(active.duration)}</span>
        </div>
        <div className={ui("chart-legend")}>
          <span><i className={ui("legend-dot")} /> Engine speed (RPM)</span>
          <span><i className={ui("legend-dot", "legend-dot-red")} /> Throttle (%)</span>
        </div>
        <div className={ui("logger-live-values")}>
          <div><span>ENGINE SPEED</span><b>{Math.round(currentPoint?.rpm ?? 0).toLocaleString()} <small>RPM</small></b></div>
          <div><span>THROTTLE</span><b>{(currentPoint?.throttle ?? 0).toFixed(1)} <small>%</small></b></div>
        </div>
        <div className={ui("playback-time-row")}>
          <span>{formatTime(elapsed)}</span>
          <span>{formatTime(active.duration)}</span>
        </div>
        <input
          className={ui("range-input")}
          aria-label="Playback position"
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={position}
          onChange={(event) => {
            setPosition(Number(event.target.value));
            setPlaying(false);
          }}
        />
        <div className={ui("playback-controls")}>
          {active.source === "csv" && (
            <>
              <Button variant="outline" size="sm" onClick={exportSession}>Export CSV</Button>
              <Button variant="outline" size="sm" onClick={deleteSession}>Remove saved log</Button>
            </>
          )}
          <Button variant="secondary" size="sm" onClick={() => { setPosition(0); setPlaying(false); }}>
            <RotateCcw aria-hidden="true" /> Restart
          </Button>
          <Button size="sm" onClick={() => {
            if (position >= 100) setPosition(0);
            setPlaying((current) => !current);
          }}>
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSpeed((current) => current === 0.5 ? 1 : current === 1 ? 2 : 0.5)}>
            {speed}× speed
          </Button>
        </div>
      </Card>
    </div>
  );
}
