import { ui } from "../lib/ui";
import { useEffect, useState } from "react";
import type { EcuMapRead, EcuMapWrite, EcuTelemetry, MapField } from "../types";

const mapLabels: Record<MapField, string> = {
  fuel_correction: "Fuel correction",
  fuel_base: "Base fuel",
  ignition_timing: "Ignition timing",
  injection_timing: "Injector timing",
  fuel_correction_tb: "Correction TB",
};
const visibleFields: MapField[] = ["fuel_base", "fuel_correction", "injection_timing", "ignition_timing"];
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
  writing: boolean;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
};

export function EcuReadView({ data, initialField, simulated, telemetry, writing, onWrite }: Props) {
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
  const [edited, setEdited] = useState(false);
  const [undoStack, setUndoStack] = useState<EditSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditSnapshot[]>([]);
  const [fileError, setFileError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [fileInput, setFileInput] = useState<HTMLInputElement | null>(null);
  const values = drafts[field];
  const selectedFieldLabel = mapLabels[field];
  const selectedValue = values[selected[0] * data.columns + selected[1]] ?? 0;
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const averageValue = values.reduce((total, value) => total + value, 0) / Math.max(values.length, 1);
  const bounds = boundsFor(field);
  const liveColumn = Math.max(0, Math.min(data.columns - 1, Math.round((telemetry.rpm - 1500) / 250)));
  const liveRow = loadAxis.slice(0, data.rows).reduce((nearest, load, index, axis) =>
    Math.abs(load - telemetry.throttle) < Math.abs(axis[nearest] - telemetry.throttle) ? index : nearest, 0);
  const updateCell = (targetField: MapField, row: number, column: number, value: number) => {
    if (!data.crc_valid || writing) return;
    const targetValues = drafts[targetField];
    const targetBounds = boundsFor(targetField);
    const bounded = Math.max(
      targetBounds[0],
      Math.min(targetBounds[1], Number.isFinite(value) ? Math.trunc(value) : 0),
    );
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
    const confirmed = window.confirm(
      simulated
        ? `Write all map tables for map ${data.core} to the simulated ECU session?`
        : `Write the complete map ${data.core} to the connected ECU?\n\nThis sends all five map tables using the legacy map transfer and verifies the ECU CRC afterward. Keep the engine off and power stable. Continue only if this ECU and map ID are correct.`,
    );
    if (!confirmed) return;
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
        Select a table to inspect or edit its raw values. Rows show load and columns show RPM; engineering units still need validation for this ECU model.
      </p>
      <div className={ui("map-summary-grid")}>
        <div className={ui("map-summary-card")}><span>TABLE SIZE</span><b>{data.rows} × {data.columns}</b><small>{values.length.toLocaleString()} raw values</small></div>
        <div className={ui("map-summary-card")}><span>RAW RANGE</span><b>{minValue} – {maxValue}</b><small>Minimum to maximum</small></div>
        <div className={ui("map-summary-card")}><span>AVERAGE</span><b>{averageValue.toFixed(1)}</b><small>Across {selectedFieldLabel.toLowerCase()}</small></div>
        <div className={ui("map-summary-card")}><span>EDIT STATUS</span><b>{edited ? "Draft changed" : "Matches read"}</b><small>{data.crc_valid ? "CRC verified" : "Editing locked"}</small></div>
      </div>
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
      {fileError && <div className={ui("connect-error")}>{fileError}</div>}
      {writeError && <div className={ui("connect-error")} role="alert">{writeError}</div>}
      <section className={ui("legacy-map-panel")}>
              <div className={ui("legacy-map-heading")}>
                <span>{mapLabels[field].toUpperCase()} · MAP {data.core}</span>
                {simulated ? <span className={ui("live-cell-status")}><i className={ui("live-cell-dot")} /> LIVE POSITION · {Math.round(telemetry.rpm)} RPM · {Math.round(telemetry.throttle)}% TPS</span> : <span>{data.crc_valid ? "CRC OK" : "CRC ERROR"}</span>}
              </div>
              <div className={ui("legacy-map-scroll")}>
                <table className={ui("legacy-map-table")}>
                  <thead><tr><th>LOAD</th>{Array.from({ length: data.columns }, (_, column) => <th key={column}>{1500 + column * 250}</th>)}</tr></thead>
                  <tbody>{Array.from({ length: data.rows }, (_, row) => <tr key={row}>
                    <th>{loadAxis[row] ?? `${row * 5}%`}{typeof loadAxis[row] === "number" ? "%" : ""}</th>
                    {Array.from({ length: data.columns }, (_, column) => {
                      const liveCell = simulated && row === liveRow && column === liveColumn;
                      const selectedCell = selected[0] === row && selected[1] === column;
                      return <td key={column} className={ui("ecu-map-cell", liveCell && "ecu-map-cell-live", selectedCell && "ecu-map-cell-selected")}>
                      <input aria-label={`${mapLabels[field]}, ${loadAxis[row] ?? row * 5}% load at ${1500 + column * 250} RPM${liveCell ? ", current simulated telemetry position" : ""}`} type="number" step="1" min={bounds[0]} max={bounds[1]} readOnly={!data.crc_valid || writing} value={values[row * data.columns + column] ?? 0} onFocus={() => setSelected([row, column])} onChange={(event) => updateCell(field, row, column, Number(event.target.value))} />
                    </td>;})}
                  </tr>)}</tbody>
                </table>
              </div>
      </section>
      <div className={ui("read-selected-row")}>
        <div>
          <div className={ui("eyebrow")}>SELECTED CELL · {selectedFieldLabel.toUpperCase()}</div>
          <b className={ui("read-selected-title")}>
            {loadAxis[selected[0]] ?? selected[0] * 5}% load · {1500 + selected[1] * 250} RPM
          </b>
        </div>
        <div className={ui("stepper")}>
          <button
            aria-label="Decrease local raw value"
            disabled={!data.crc_valid || writing}
            onClick={() =>
              updateCell(field, selected[0], selected[1], selectedValue - 1)
            }
          >
            −
          </button>
          <b>{selectedValue}</b>
          <button
            aria-label="Increase local raw value"
            disabled={!data.crc_valid || writing}
            onClick={() =>
              updateCell(field, selected[0], selected[1], selectedValue + 1)
            }
          >
            +
          </button>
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
    </section>
  );
}
