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
  writing: boolean;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
};

export function EcuReadView({ data, initialField, simulated, telemetry, telemetryActive, writing, onWrite }: Props) {
  const [field, setField] = useState<MapField>(initialField);
  useEffect(() => setField(initialField), [initialField]);
  const [drafts, setDrafts] = useState<Record<MapField, number[]>>(() => ({
    fuel_correction: [...data.fuel_correction],
    fuel_base: [...data.fuel_base],
    ignition_timing: [...data.ignition_timing],
    injection_timing: [...data.injection_timing],
    fuel_correction_tb: [...data.fuel_correction_tb],
  }));
  const [selected, setSelected] = useState<[number, number]>([10, 30]);
  const [inspectorValue, setInspectorValue] = useState("0");
  const [heatmapEnabled, setHeatmapEnabled] = useState(true);
  const [edited, setEdited] = useState(false);
  const [undoStack, setUndoStack] = useState<EditSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditSnapshot[]>([]);
  const [fileError, setFileError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [confirmWriteOpen, setConfirmWriteOpen] = useState(false);
  const [fileInput, setFileInput] = useState<HTMLInputElement | null>(null);
  const confirmDialogRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!confirmWriteOpen) return;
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
  const selectedFieldLabel = mapLabels[field];
  const selectedValue = values[selected[0] * data.columns + selected[1]] ?? 0;
  useEffect(() => setInspectorValue(String(selectedValue)), [selectedValue, field, selected]);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const averageValue = values.reduce((total, value) => total + value, 0) / Math.max(values.length, 1);
  const modifiedCount = values.reduce((count, value, index) => count + Number(value !== data[field][index]), 0);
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
    if (!data.crc_valid || writing) return;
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
    setEdited(true);
  };
  const undo = () => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous || writing) return;
    setRedoStack((stack) => [...stack, { field: previous.field, values: [...drafts[previous.field]] }]);
    setUndoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [previous.field]: previous.values }));
    setField(previous.field);
    setEdited(true);
  };
  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next || writing) return;
    setUndoStack((stack) => [...stack, { field: next.field, values: [...drafts[next.field]] }]);
    setRedoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [next.field]: next.values }));
    setField(next.field);
    setEdited(true);
  };
  const importDraft = async (file?: File) => {
    if (!file) return;
    setFileError("");
    try {
      const payload: unknown = JSON.parse(await file.text());
      if (!payload || typeof payload !== "object") throw new Error("File is not a JSON object.");
      const draft = payload as Record<string, unknown>;
      if (draft.format !== "juken-ecu-studio-local-draft" || draft.sourceMapId !== data.core || draft.sourceMapCrc !== data.map_crc || draft.mapField !== field || draft.rows !== data.rows || draft.columns !== data.columns || draft.sourceCrcVerified !== data.crc_valid) {
        throw new Error("This draft does not match the selected ECU map, field, dimensions, or CRC status.");
      }
      if (!Array.isArray(draft.rawValues) || draft.rawValues.length !== data.rows * data.columns || !draft.rawValues.every((value) => typeof value === "number" && Number.isInteger(value) && value >= bounds[0] && value <= bounds[1])) {
        throw new Error("Draft values are invalid or outside this field's supported range.");
      }
      if (!data.crc_valid) throw new Error("Draft editing requires a verified source CRC.");
      setUndoStack((stack) => [...stack, { field, values: [...values] }]);
      setRedoStack([]);
      setDrafts((current) => ({ ...current, [field]: draft.rawValues as number[] }));
      setEdited(true);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : String(error));
    } finally {
      if (fileInput) fileInput.value = "";
    }
  };
  const exportDraft = () => {
    const payload = {
      format: "juken-ecu-studio-local-draft",
      sourceMapId: data.core,
      sourceMapCrc: data.map_crc,
      sourceCrcVerified: data.crc_valid,
      mapField: field,
      rows: data.rows,
      columns: data.columns,
      rawValues: values,
      writesToEcu: false,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `juken-map-${data.core}-${field}-draft.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const saveToEcu = async () => {
    if (!data.crc_valid || !edited || writing) return;
    setConfirmWriteOpen(true);
  };
  const confirmWrite = async () => {
    if (!data.crc_valid || !edited || writing) return;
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
      setEdited(false);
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
        <div className={ui("map-summary-card", modifiedCount > 0 && "map-summary-card-changed")}><span>EDIT STATUS</span><b>{modifiedCount ? `Modified (${modifiedCount})` : "Matches read"}</b><small>{data.crc_valid ? edited ? "Pending write" : "CRC verified" : "Editing locked"}</small></div>
      </div>
      <div className={ui("map-workspace-bar")}>
      <div className={ui("map-field-tabs")} role="tablist" aria-label="ECU map tables">
        {visibleFields.map((mapField) => <button key={mapField} role="tab" aria-selected={field === mapField} className={ui("map-field-tab", field === mapField && "map-field-tab-active")} onClick={() => setField(mapField)}>{mapLabels[mapField]}<small>{drafts[mapField].length} cells</small></button>)}
      </div>
      <div className={ui("draft-toolbar")}>
        <span className={ui("draft-state", edited ? "draft-changed" : "draft-clean")}>
          {edited ? "LOCAL DRAFT HAS CHANGES" : "ECU MAP SNAPSHOT"}
        </span>
        <input
          ref={setFileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => void importDraft(event.target.files?.[0])}
        />
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing || undoStack.length === 0} onClick={undo}>Undo</button>
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing || redoStack.length === 0} onClick={redo}>Redo</button>
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing} onClick={() => fileInput?.click()}>Import JSON</button>
        <button
          className={ui("btn btn-subtle")}
          disabled={!edited || writing}
          onClick={() => {
            setDrafts({
              fuel_correction: [...data.fuel_correction],
              fuel_base: [...data.fuel_base],
              ignition_timing: [...data.ignition_timing],
              injection_timing: [...data.injection_timing],
              fuel_correction_tb: [...data.fuel_correction_tb],
            });
            setUndoStack([]);
            setRedoStack([]);
            setEdited(false);
          }}
        >
          Discard edits
        </button>
        <button className={ui("btn btn-subtle")} onClick={exportDraft}>
          Export JSON
        </button>
        <button
          className={ui("btn btn-primary")}
          disabled={!data.crc_valid || !edited || writing}
          onClick={() => void saveToEcu()}
        >
          {writing ? "Writing map…" : "Write map to ECU"}
        </button>
      </div>
      </div>
      {fileError && <div className={ui("connect-error")}>{fileError}</div>}
      {writeError && <div className={ui("connect-error")} role="alert">{writeError}</div>}
      <section className={ui("legacy-map-panel")}>
              <div className={ui("legacy-map-heading")}>
                <span className={ui("matrix-heading-title")}>{mapLabels[field].toUpperCase()} <i>·</i> MAP {data.core}</span>
                <span className={ui("matrix-legend")}><i className={ui("legend-live")} /> Live <i className={ui("legend-selected")} /> Selected <span>Arrow keys navigate · select a cell to edit</span></span>
                <div className={ui("matrix-heading-actions")}>
                  <button className={ui("heatmap-toggle", heatmapEnabled && "heatmap-toggle-active")} type="button" aria-pressed={heatmapEnabled} onClick={() => setHeatmapEnabled((enabled) => !enabled)}><i /> Heatmap</button>
                  {telemetryActive ? <span className={ui("live-cell-status")}><i className={ui("live-cell-dot")} /> {simulated ? "SIMULATED" : "LIVE ECU"} POSITION · {Math.round(telemetry.rpm)} RPM · {Math.round(telemetry.throttle)}% TPS</span> : <span className={ui("matrix-crc-status")}>{data.crc_valid ? "CRC OK" : "CRC ERROR"}</span>}
                </div>
              </div>
              <div className={ui("legacy-map-scroll")}>
                <table className={ui("legacy-map-table")}>
                  <thead><tr><th>LOAD</th>{Array.from({ length: data.columns }, (_, column) => <th key={column}>{1000 + column * 250}</th>)}</tr></thead>
                  <tbody>{Array.from({ length: data.rows }, (_, row) => <tr key={row}>
                    <th>{loadAxis[row] ?? `${row * 5}%`}{typeof loadAxis[row] === "number" ? "%" : ""}</th>
                    {Array.from({ length: data.columns }, (_, column) => {
                      const liveCell = telemetryActive && row === liveRow && column === liveColumn;
                      const selectedCell = selected[0] === row && selected[1] === column;
                      const value = values[row * data.columns + column] ?? 0;
                      const original = data[field][row * data.columns + column];
                      return <td key={column} style={heatmapEnabled ? { backgroundColor: heatmapColor(value) } : undefined} className={ui("ecu-map-cell", liveCell && "ecu-map-cell-live", selectedCell && "ecu-map-cell-selected", value !== original && "ecu-map-cell-modified")}>
                      <input data-map-cell={`${row}-${column}`} aria-label={`${mapLabels[field]}, ${loadAxis[row] ?? row * 5}% load at ${1000 + column * 250} RPM${liveCell ? ", current live telemetry position" : ""}`} type="number" step="1" min={bounds[0]} max={bounds[1]} readOnly={!data.crc_valid || writing} value={value} onFocus={() => setSelected([row, column])} onChange={(event) => updateCell(field, row, column, Number(event.target.value))} onKeyDown={(event) => {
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
          {[-5, -1].map((step) => <button key={step} disabled={!data.crc_valid || writing} onClick={() => updateCell(field, selected[0], selected[1], selectedValue + step)}>{step}</button>)}
          <input aria-label="Selected raw value" type="number" min={bounds[0]} max={bounds[1]} value={inspectorValue} disabled={!data.crc_valid || writing} onChange={(event) => setInspectorValue(event.target.value)} onBlur={() => {
            const nextValue = Number(inspectorValue);
            if (inspectorValue.trim() && Number.isFinite(nextValue)) updateCell(field, selected[0], selected[1], nextValue);
            else setInspectorValue(String(selectedValue));
          }} onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setInspectorValue(String(selectedValue));
          }} />
          {[1, 5].map((step) => <button key={step} disabled={!data.crc_valid || writing} onClick={() => updateCell(field, selected[0], selected[1], selectedValue + step)}>+{step}</button>)}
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
          <section ref={confirmDialogRef} className={ui("confirm-dialog")} role="alertdialog" aria-modal="true" aria-labelledby="map-write-title" aria-describedby="map-write-description">
            <div className={ui("eyebrow")}>{simulated ? "SIMULATED ECU WRITE" : "ECU MAP WRITE"}</div>
            <h2 id="map-write-title" className={ui("confirm-title")}>Write map {data.core}?</h2>
            <p id="map-write-description" className={ui("confirm-description")}>
              {simulated
                ? "All five map tables will be sent to the simulated ECU session."
                : "This sends all five map tables and verifies the ECU CRC afterward. Keep the engine off and power stable. Continue only if this ECU and map ID are correct."}
            </p>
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
