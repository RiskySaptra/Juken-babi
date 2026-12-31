import { ui } from "../lib/ui";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import type { EcuMapRead, EcuMapWrite, EcuTelemetry, MapField } from "../types";

const mapLabels: Record<MapField, string> = {
  fuel_correction: "Fuel correction",
  fuel_base: "Base fuel",
  ignition_timing: "Ignition timing",
  injection_timing: "Injector timing",
  fuel_correction_tb: "Correction TB",
};
const visibleFields: MapField[] = ["fuel_base", "fuel_correction", "injection_timing", "ignition_timing", "fuel_correction_tb"];
const draftKey = (data: EcuMapRead) => `juken-map-draft:${data.core}:${data.map_crc}`;
const loadAxis = [0, 2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 85, 90, 95, 100];
type EditSnapshot = { field: MapField; values: number[] };
const boundsFor = (target: MapField): [number, number] =>
  target === "fuel_correction" || target === "fuel_correction_tb"
    ? [-128, 127]
    : target === "fuel_base"
      ? [-32768, 32767]
      : [0, 65535];

type Props = {
  data: EcuMapRead;
  initialField: MapField;
  simulated: boolean;
  telemetry: EcuTelemetry;
  telemetryActive: boolean;
  reading: boolean;
  writing: boolean;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
};

export function EcuReadView({ data, initialField, simulated, telemetry, telemetryActive, reading, writing, onWrite }: Props) {
  const [field, setField] = useState<MapField>(initialField);
  useEffect(() => setField(initialField), [initialField]);
  const [drafts, setDrafts] = useState<Record<MapField, number[]>>(() => {
    const snapshot = {
      fuel_correction: [...data.fuel_correction], fuel_base: [...data.fuel_base],
      ignition_timing: [...data.ignition_timing], injection_timing: [...data.injection_timing],
      fuel_correction_tb: [...data.fuel_correction_tb],
    };
    try {
      const saved = localStorage.getItem(draftKey(data));
      if (!saved) return snapshot;
      const parsed = JSON.parse(saved) as Partial<Record<MapField, unknown>>;
      for (const key of visibleFields) {
        const [min, max] = boundsFor(key);
        const values = parsed[key];
        if (!Array.isArray(values) || values.length !== data.rows * data.columns || !values.every((value) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max)) return snapshot;
      }
      return parsed as Record<MapField, number[]>;
    } catch { return snapshot; }
  });
  const [selected, setSelected] = useState<[number, number]>([10, 30]);
  const [inspectorValue, setInspectorValue] = useState("0");
  const [heatmapEnabled, setHeatmapEnabled] = useState(true);
  const [undoStack, setUndoStack] = useState<EditSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditSnapshot[]>([]);
  const [fileError, setFileError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [confirmWriteOpen, setConfirmWriteOpen] = useState(false);
  const [fileInput, setFileInput] = useState<HTMLInputElement | null>(null);
  const confirmDialogRef = useRef<HTMLElement | null>(null);
  const confirmReturnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!confirmWriteOpen) {
      confirmReturnFocusRef.current?.focus();
      confirmReturnFocusRef.current = null;
      return;
    }
    confirmDialogRef.current?.querySelector<HTMLElement>("[data-dialog-cancel]")?.focus();
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !writing) {
        setConfirmWriteOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = confirmDialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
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
    document.addEventListener("keydown", handleDialogKeys);
    return () => document.removeEventListener("keydown", handleDialogKeys);
  }, [confirmWriteOpen, writing]);
  const values = drafts[field];
  const modifiedByField = Object.fromEntries(visibleFields.map((key) => [key,
    drafts[key].reduce((count, value, index) => count + Number(value !== data[key][index]), 0),
  ])) as Record<MapField, number>;
  const modifiedTotal = visibleFields.reduce((total, key) => total + modifiedByField[key], 0);
  const edited = modifiedTotal > 0;
  useEffect(() => {
    if (!edited) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [edited]);
  useEffect(() => {
    try {
      if (edited) localStorage.setItem(draftKey(data), JSON.stringify(drafts));
      else localStorage.removeItem(draftKey(data));
    } catch { /* Browser storage can be unavailable or full. */ }
  }, [data, drafts, edited]);
  const selectedFieldLabel = mapLabels[field];
  const selectedValue = values[selected[0] * data.columns + selected[1]] ?? 0;
  useEffect(() => setInspectorValue(String(selectedValue)), [selectedValue, field, selected]);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const averageValue = values.reduce((total, value) => total + value, 0) / Math.max(values.length, 1);
  const heatmapColor = (value: number) => {
    const ratio = maxValue === minValue ? 0.5 : (value - minValue) / (maxValue - minValue);
    const from = ratio < 0.5 ? [15, 23, 42] : [13, 148, 136];
    const to = ratio < 0.5 ? [13, 148, 136] : [180, 83, 9];
    const amount = ratio < 0.5 ? ratio * 2 : (ratio - 0.5) * 2;
    const color = from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
    return `rgba(${color[0]}, ${color[1]}, ${color[2]}, .38)`;
  };
  const bounds = boundsFor(field);
  const liveColumn = Math.max(0, Math.min(data.columns - 1, Math.round((telemetry.rpm - 1000) / 250)));
  const liveRow = telemetry.throttle < 1
    ? 0
    : Math.min(data.rows - 1, Math.max(1, Math.floor(telemetry.throttle / 5) + 1));
  const updateCell = (targetField: MapField, row: number, column: number, value: number) => {
    if (!data.crc_valid || reading || writing) return;
    const targetValues = drafts[targetField];
    const targetBounds = boundsFor(targetField);
    const bounded = Math.max(
      targetBounds[0],
      Math.min(targetBounds[1], Number.isFinite(value) ? Math.trunc(value) : 0),
    );
    if (bounded === targetValues[row * data.columns + column]) return;
    setUndoStack((stack) => [...stack.slice(-49), { field: targetField, values: [...targetValues] }]);
    setRedoStack([]);
    const next = [...targetValues];
    next[row * data.columns + column] = bounded;
    setDrafts((current) => ({ ...current, [targetField]: next }));
    setField(targetField);
    setSelected([row, column]);
  };
  const undo = () => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous || reading || writing) return;
    setRedoStack((stack) => [...stack, { field: previous.field, values: [...drafts[previous.field]] }]);
    setUndoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [previous.field]: previous.values }));
    setField(previous.field);
  };
  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next || reading || writing) return;
    setUndoStack((stack) => [...stack, { field: next.field, values: [...drafts[next.field]] }]);
    setRedoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [next.field]: next.values }));
    setField(next.field);
  };
  const importDraft = async (file?: File) => {
    if (!file) return;
    setFileError("");
    try {
      const payload: unknown = JSON.parse(await file.text());
      if (!payload || typeof payload !== "object") throw new Error("File is not a JSON object.");
      const draft = payload as Record<string, unknown>;
      if (draft.format !== "juken-ecu-studio-local-draft" || draft.sourceMapId !== data.core || draft.sourceMapCrc !== data.map_crc || draft.rows !== data.rows || draft.columns !== data.columns || draft.sourceCrcVerified !== data.crc_valid) throw new Error("This draft does not match the selected ECU map, dimensions, or CRC status.");
      if (!data.crc_valid) throw new Error("Draft editing requires a verified source CRC.");
      const incoming = draft.rawTables && typeof draft.rawTables === "object" ? draft.rawTables as Record<string, unknown> : { [String(draft.mapField)]: draft.rawValues };
      const next = { ...drafts };
      const changedFields: MapField[] = [];
      for (const [name, raw] of Object.entries(incoming)) {
        if (!visibleFields.includes(name as MapField)) throw new Error(`Unknown map table: ${name}`);
        const target = name as MapField;
        const [min, max] = boundsFor(target);
        if (!Array.isArray(raw) || raw.length !== data.rows * data.columns || !raw.every((value) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max)) throw new Error(`${mapLabels[target]} values are invalid or outside the supported range.`);
        changedFields.push(target);
        next[target] = raw as number[];
      }
      if (changedFields.length === 0) throw new Error("Draft contains no map tables.");
      setUndoStack((stack) => [...stack, ...changedFields.map((target) => ({ field: target, values: [...drafts[target]] }))]);
      setRedoStack([]);
      setDrafts(next);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : String(error));
    } finally {
      if (fileInput) fileInput.value = "";
    }
  };
  const exportDraft = (fullMap = false) => {
    const payload = {
      format: "juken-ecu-studio-local-draft",
      sourceMapId: data.core,
      sourceMapCrc: data.map_crc,
      sourceCrcVerified: data.crc_valid,
      rows: data.rows,
      columns: data.columns,
      ...(fullMap ? { rawTables: drafts } : { mapField: field, rawValues: values }),
      writesToEcu: false,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fullMap ? `juken-map-${data.core}-full-draft.json` : `juken-map-${data.core}-${field}-draft.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const saveToEcu = async () => {
    if (!data.crc_valid || !edited || reading || writing) return;
    confirmReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmWriteOpen(true);
  };
  const confirmWrite = async () => {
    if (!data.crc_valid || !edited || reading || writing) return;
    setConfirmWriteOpen(false);
    setWriteError("");
    try {
      await onWrite({
        core: data.core,
        sourceMapCrc: data.map_crc,
        fuel_base: drafts.fuel_base,
        injection_timing: drafts.injection_timing,
        ignition_timing: drafts.ignition_timing,
        fuel_correction: drafts.fuel_correction,
        fuel_correction_tb: drafts.fuel_correction_tb,
      });
      setUndoStack([]);
      setRedoStack([]);
    } catch (error) {
      setWriteError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <section className={ui("panel ecu-result-panel")}>
      <div className={ui("panel-heading")}>
        <div>
          <div className={ui("eyebrow")}>READ FROM ECU · MAP ID {data.core}</div>
          <h2 className={ui("panel-title")}>ECU map and calibration</h2>
        </div>
        <span className={ui("crc-badge", data.crc_valid ? "crc-valid" : "crc-invalid")}>
          {data.crc_valid ? "SOURCE CRC VERIFIED" : "SOURCE CRC MISMATCH"}
        </span>
      </div>
      <p className={ui("feature-description")}>
        Read and edit all five packed map tables together. Rows show load and columns show RPM; values are displayed in raw ECU units.
      </p>
      <div className={ui("map-summary-grid")}>
        <div className={ui("map-summary-card")}><span>TABLE SIZE</span><b>{data.rows} × {data.columns}</b><small>{values.length.toLocaleString()} raw values</small></div>
        <div className={ui("map-summary-card")}><span>RAW RANGE</span><b>{minValue} – {maxValue}</b><small>Minimum to maximum</small></div>
        <div className={ui("map-summary-card")}><span>AVERAGE</span><b>{averageValue.toFixed(1)}</b><small>Across {selectedFieldLabel.toLowerCase()}</small></div>
        <div className={ui("map-summary-card", edited && "map-summary-card-changed")}><span>EDIT STATUS</span><b>{edited ? `Modified (${modifiedTotal})` : "Matches read"}</b><small>{data.crc_valid ? edited ? "Pending write across map" : "CRC verified" : "Editing locked"}</small></div>
      </div>
      <div className={ui("map-workspace-bar")}>
      <div className={ui("map-field-tabs")} role="tablist" aria-label="ECU map tables" aria-orientation="horizontal">
        {visibleFields.map((mapField, index) => <button key={mapField} id={`map-tab-${mapField}`} role="tab" aria-controls="map-table-panel" aria-selected={field === mapField} tabIndex={field === mapField ? 0 : -1} className={ui("map-field-tab", field === mapField && "map-field-tab-active")} onClick={() => setField(mapField)} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? visibleFields.length - 1 : (index + (event.key === "ArrowRight" ? 1 : visibleFields.length - 1)) % visibleFields.length;
          setField(visibleFields[nextIndex]);
          document.getElementById(`map-tab-${visibleFields[nextIndex]}`)?.focus();
        }}>{mapLabels[mapField]}{modifiedByField[mapField] > 0 && <small>{modifiedByField[mapField]} changed</small>}</button>)}
      </div>
      <div className={ui("draft-toolbar")}>
        <span className={ui("draft-state", edited ? "draft-changed" : "draft-clean")}>
          {edited ? `${modifiedTotal} unsaved cells` : "ECU snapshot · no pending edits"}
        </span>
        <input
          ref={setFileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => void importDraft(event.target.files?.[0])}
        />
        <details className={ui("draft-menu")}>
          <summary className={ui("btn btn-subtle")}>Draft tools</summary>
          <div className={ui("draft-menu-panel")}>
            <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || reading || writing || undoStack.length === 0} onClick={undo}>Undo last edit</button>
            <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || reading || writing || redoStack.length === 0} onClick={redo}>Redo edit</button>
            <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || reading || writing} onClick={(event) => { fileInput?.click(); event.currentTarget.closest("details")?.removeAttribute("open"); }}>Import draft JSON</button>
            <button className={ui("btn btn-subtle")} onClick={(event) => { exportDraft(); event.currentTarget.closest("details")?.removeAttribute("open"); }}>Export selected table</button>
            <button className={ui("btn btn-subtle")} onClick={(event) => { exportDraft(true); event.currentTarget.closest("details")?.removeAttribute("open"); }}>Export full draft</button>
            <button className={ui("btn btn-danger-subtle")} disabled={!edited || reading || writing} onClick={() => {
              if (!window.confirm(`Discard ${modifiedTotal} unsaved cell changes across the map?`)) return;
              setDrafts({
                fuel_correction: [...data.fuel_correction], fuel_base: [...data.fuel_base],
                ignition_timing: [...data.ignition_timing], injection_timing: [...data.injection_timing],
                fuel_correction_tb: [...data.fuel_correction_tb],
              });
              setUndoStack([]);
              setRedoStack([]);
            }}>Discard all edits</button>
          </div>
        </details>
        <button
          className={ui("btn btn-primary")}
          disabled={!data.crc_valid || !edited || reading || writing}
          onClick={() => void saveToEcu()}
        >
          {reading ? "Reading ECU…" : writing ? "Writing map…" : "Write map to ECU"}
        </button>
      </div>
      </div>
      {fileError && <div className={ui("connect-error")}>{fileError}</div>}
      {writeError && <div className={ui("connect-error")} role="alert">{writeError}</div>}
      <section className={ui("legacy-map-panel")} id="map-table-panel" role="tabpanel" aria-labelledby={`map-tab-${field}`} tabIndex={-1}>
              <div className={ui("legacy-map-heading")}>
                <span className={ui("matrix-heading-title")}>{mapLabels[field].toUpperCase()} <i>·</i> MAP {data.core}</span>
                <span className={ui("matrix-legend")}>{telemetryActive && <><i className={ui("legend-live")} /> Estimated position</>}<i className={ui("legend-selected")} /> Selected <span>Use arrow keys to move; scroll to explore the table.</span></span>
                <div className={ui("matrix-heading-actions")}>
                  <button className={ui("heatmap-toggle", heatmapEnabled && "heatmap-toggle-active")} type="button" aria-pressed={heatmapEnabled} onClick={() => setHeatmapEnabled((enabled) => !enabled)}><i /> Heatmap</button>
                  {telemetryActive ? <span className={ui("live-cell-status")}><i className={ui("live-cell-dot")} /> {simulated ? "SIMULATED ESTIMATE" : "ESTIMATED LIVE POSITION"} · {Math.round(telemetry.rpm)} RPM · {Math.round(telemetry.throttle)}% TPS</span> : <span className={ui("matrix-crc-status")}>{data.crc_valid ? "CRC OK" : "CRC ERROR"}</span>}
                </div>
              </div>
              <div className={ui("legacy-map-scroll")} role="region" aria-label={`${mapLabels[field]} table, ${data.rows} load rows by ${data.columns} RPM columns. Scroll horizontally and vertically.`} tabIndex={0}>
                <table className={ui("legacy-map-table")}>
                  <thead><tr><th scope="col">LOAD</th>{Array.from({ length: data.columns }, (_, column) => <th scope="col" key={column}>{1000 + column * 250}</th>)}</tr></thead>
                  <tbody>{Array.from({ length: data.rows }, (_, row) => <tr key={row}>
                    <th scope="row">{loadAxis[row] ?? `${row * 5}%`}{typeof loadAxis[row] === "number" ? "%" : ""}</th>
                    {Array.from({ length: data.columns }, (_, column) => {
                      const liveCell = telemetryActive && row === liveRow && column === liveColumn;
                      const selectedCell = selected[0] === row && selected[1] === column;
                      const value = values[row * data.columns + column] ?? 0;
                      const original = data[field][row * data.columns + column];
                      return <td key={column} style={heatmapEnabled ? { backgroundColor: heatmapColor(value) } : undefined} className={ui("ecu-map-cell", liveCell && "ecu-map-cell-live", selectedCell && "ecu-map-cell-selected", value !== original && "ecu-map-cell-modified")}>
                      <input data-map-cell={`${row}-${column}`} aria-label={`${mapLabels[field]}, ${loadAxis[row] ?? row * 5}% load at ${1000 + column * 250} RPM${liveCell ? ", estimated current live telemetry position" : ""}`} type="number" step="1" min={bounds[0]} max={bounds[1]} readOnly={!data.crc_valid || reading || writing} value={value} onFocus={() => setSelected([row, column])} onChange={(event) => updateCell(field, row, column, Number(event.target.value))} onKeyDown={(event) => {
                        const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
                        const move = moves[event.key];
                        if (!move) return;
                        event.preventDefault();
                        const nextRow = Math.max(0, Math.min(data.rows - 1, row + move[0]));
                        const nextColumn = Math.max(0, Math.min(data.columns - 1, column + move[1]));
                        document.querySelector<HTMLInputElement>(`[data-map-cell="${nextRow}-${nextColumn}"]`)?.focus();
                      }} />
                    </td>;})}
                  </tr>)}</tbody>
                </table>
              </div>
      </section>
      <div className={ui("read-selected-row")}>
        <div className={ui("selected-cell-copy")}>
          <div className={ui("selected-cell-title")}>SELECTED CELL · {selectedFieldLabel.toUpperCase()}</div>
          <div className={ui("selected-cell-meta")}>
            <span>LOAD <b>{loadAxis[selected[0]] ?? selected[0] * 5}%</b></span>
            <span>RPM <b>{1000 + selected[1] * 250}</b></span>
            <span>DELTA <b className={selectedValue - data[field][selected[0] * data.columns + selected[1]] ? "selected-delta-changed" : ""}>{selectedValue - data[field][selected[0] * data.columns + selected[1]] > 0 ? "+" : ""}{selectedValue - data[field][selected[0] * data.columns + selected[1]]}</b></span>
          </div>
        </div>
        <div className={ui("inspector-controls")}>
          {[-5, -1].map((step) => <button key={step} disabled={!data.crc_valid || reading || writing} onClick={() => updateCell(field, selected[0], selected[1], selectedValue + step)}>{step}</button>)}
          <input aria-label="Selected raw value" type="number" min={bounds[0]} max={bounds[1]} value={inspectorValue} disabled={!data.crc_valid || reading || writing} onChange={(event) => setInspectorValue(event.target.value)} onBlur={() => {
            const nextValue = Number(inspectorValue);
            if (inspectorValue.trim() && Number.isFinite(nextValue)) updateCell(field, selected[0], selected[1], nextValue);
            else setInspectorValue(String(selectedValue));
          }} onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setInspectorValue(String(selectedValue));
          }} />
          {[1, 5].map((step) => <button key={step} disabled={!data.crc_valid || reading || writing} onClick={() => updateCell(field, selected[0], selected[1], selectedValue + step)}>+{step}</button>)}
        </div>
        <span className={ui("read-selected-note")}>
          {data.crc_valid
            ? simulated ? "Writes apply to the simulated ECU session." : "Edits remain local until a verified map write."
            : "CRC must pass before local edits are enabled."}
        </span>
      </div>
      <div className={ui("crc-values")}>
        MAP CRC <b>{data.map_crc.toString(16).toUpperCase().padStart(8, "0")}</b>
        <span /> CAL CRC <b>{data.current_calibration_crc.toString(16).toUpperCase().padStart(8, "0")}</b>
      </div>
      {confirmWriteOpen && (
        <div className={ui("confirm-backdrop")} onMouseDown={(event) => { if (event.target === event.currentTarget && !writing) setConfirmWriteOpen(false); }}>
          <section ref={confirmDialogRef} className={ui("confirm-dialog")} role="alertdialog" aria-modal="true" aria-labelledby="map-write-title" aria-describedby="map-write-description map-write-summary">
            <div className={ui("eyebrow")}>{simulated ? "SIMULATED ECU WRITE" : "ECU MAP WRITE"}</div>
            <h2 id="map-write-title" className={ui("confirm-title")}>Write map {data.core}?</h2>
            <p id="map-write-description" className={ui("confirm-description")}>
              {simulated
                ? "All five map tables will be sent to the simulated ECU session."
                : "This sends all five map tables and verifies the ECU CRC afterward. Keep the engine off and power stable. Continue only if this ECU and map ID are correct."}
            </p>
            <div id="map-write-summary" className={ui("confirm-description")}>
              <strong>{modifiedTotal} changed cells</strong> across {visibleFields.filter((key) => modifiedByField[key] > 0).map((key) => `${mapLabels[key]} (${modifiedByField[key]})`).join(", ")}.
            </div>
            <div className={ui("confirm-actions")}>
              <Button data-dialog-cancel variant="secondary" disabled={writing} onClick={() => setConfirmWriteOpen(false)}>Cancel</Button>
              <Button disabled={writing} onClick={() => void confirmWrite()}>{writing ? "Writing..." : "Write map"}</Button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
