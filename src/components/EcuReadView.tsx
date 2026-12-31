import { ui } from "../lib/ui";
import { useEffect, useRef, useState } from "react";
import type { EcuMapRead, EcuMapWrite, MapField } from "../types";

const mapLabels: Record<MapField, string> = {
  fuel_correction: "Fuel correction",
  fuel_base: "Base fuel",
  ignition_timing: "Ignition timing",
  injection_timing: "Injector timing",
  fuel_correction_tb: "Correction TB",
};

type Props = {
  data: EcuMapRead;
  initialField: MapField;
  writing: boolean;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
};

export function EcuReadView({ data, initialField, writing, onWrite }: Props) {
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
  const [undoStack, setUndoStack] = useState<number[][]>([]);
  const [redoStack, setRedoStack] = useState<number[][]>([]);
  const [fileError, setFileError] = useState("");
  const [writeError, setWriteError] = useState("");
  const cellInputs = useRef<Array<Array<HTMLInputElement | null>>>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const values = drafts[field];
  const selectedValue = values[selected[0] * data.columns + selected[1]] ?? 0;
  const bounds =
    field === "fuel_correction" || field === "fuel_correction_tb"
      ? [-128, 127]
      : field === "fuel_base"
        ? [-32768, 32767]
        : [0, 65535];
  const updateCell = (row: number, column: number, value: number) => {
    if (!data.crc_valid || writing) return;
    const bounded = Math.max(
      bounds[0],
      Math.min(bounds[1], Number.isFinite(value) ? Math.trunc(value) : 0),
    );
    setUndoStack((stack) => [...stack.slice(-49), [...values]]);
    setRedoStack([]);
    const next = [...values];
    next[row * data.columns + column] = bounded;
    setDrafts((current) => ({ ...current, [field]: next }));
    setSelected([row, column]);
    setEdited(true);
  };
  const undo = () => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous || writing) return;
    setRedoStack((stack) => [...stack, [...values]]);
    setUndoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [field]: previous }));
    setEdited(true);
  };
  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next || writing) return;
    setUndoStack((stack) => [...stack, [...values]]);
    setRedoStack((stack) => stack.slice(0, -1));
    setDrafts((current) => ({ ...current, [field]: next }));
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
      setUndoStack((stack) => [...stack, [...values]]);
      setRedoStack([]);
      setDrafts((current) => ({ ...current, [field]: draft.rawValues as number[] }));
      setEdited(true);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : String(error));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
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
      `Write the complete map ${data.core} to the connected ECU?\n\nThis sends all five map tables using the legacy map transfer and verifies the ECU CRC afterward. Keep the engine off and power stable. Continue only if this ECU and map ID are correct.`,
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
        Raw values, arranged as 21 rows × 61 columns. Click a cell to make a
        local draft edit. Axis labels and engineering units need validation for
        this ECU model.
      </p>
      <div className={ui("draft-toolbar")}>
        <span className={ui("draft-state", edited ? "draft-changed" : "draft-clean")}>
          {edited ? "LOCAL DRAFT HAS CHANGES" : "ECU MAP SNAPSHOT"}
        </span>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => void importDraft(event.target.files?.[0])}
        />
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing || undoStack.length === 0} onClick={undo}>Undo</button>
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing || redoStack.length === 0} onClick={redo}>Redo</button>
        <button className={ui("btn btn-subtle")} disabled={!data.crc_valid || writing} onClick={() => fileInput.current?.click()}>Import JSON</button>
        <button
          className={ui("btn btn-subtle")}
          disabled={writing}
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
          Reset local edits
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
      <div className={ui("read-field-tabs")} role="tablist" aria-label="ECU map data">
        {(Object.keys(mapLabels) as MapField[]).map((key) => (
          <button
            role="tab"
            aria-selected={field === key}
            className={ui("read-tab", field === key && "read-tab-active")}
            disabled={writing}
            key={key}
            onClick={() => {
              setField(key);
              setUndoStack([]);
              setRedoStack([]);
              setFileError("");
            }}
          >
            {mapLabels[key]}
          </button>
        ))}
      </div>
      <div className={ui("read-map-scroll")}>
        <table className={ui("read-map-table")}>
          <thead>
            <tr>
              <th>ROW / COL</th>
              {Array.from({ length: data.columns }, (_, index) => (
                <th key={index}>{index}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: data.rows }, (_, row) => (
              <tr key={row}>
                <th>{row}</th>
                {Array.from({ length: data.columns }, (_, column) => (
                  <td
                    key={column}
                    className={ui("read-cell", selected[0] === row && selected[1] === column && "read-cell-selected")}
                  >
                    <input
                      ref={(element) => {
                        if (!cellInputs.current[row])
                          cellInputs.current[row] = [];
                        cellInputs.current[row][column] = element;
                      }}
                      aria-label={`${mapLabels[field]}, row ${row + 1}, column ${column + 1}`}
                      type="number"
                      step="1"
                      min={bounds[0]}
                      max={bounds[1]}
                      readOnly={!data.crc_valid || writing}
                      value={values[row * data.columns + column] ?? 0}
                      onFocus={() => setSelected([row, column])}
                      onChange={(event) =>
                        updateCell(row, column, Number(event.target.value))
                      }
                      onKeyDown={(event) => {
                        if (!event.key.startsWith("Arrow")) return;
                        event.preventDefault();
                        const nextRow = Math.max(
                          0,
                          Math.min(
                            data.rows - 1,
                            row +
                              (event.key === "ArrowDown"
                                ? 1
                                : event.key === "ArrowUp"
                                  ? -1
                                  : 0),
                          ),
                        );
                        const nextColumn = Math.max(
                          0,
                          Math.min(
                            data.columns - 1,
                            column +
                              (event.key === "ArrowRight"
                                ? 1
                                : event.key === "ArrowLeft"
                                  ? -1
                                  : 0),
                          ),
                        );
                        setSelected([nextRow, nextColumn]);
                        cellInputs.current[nextRow]?.[nextColumn]?.focus();
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={ui("read-selected-row")}>
        <div>
          <div className={ui("eyebrow")}>SELECTED CELL · RAW</div>
          <b className={ui("read-selected-title")}>
            Row {selected[0]} / Column {selected[1]}
          </b>
        </div>
        <div className={ui("stepper")}>
          <button
            aria-label="Decrease local raw value"
            disabled={!data.crc_valid || writing}
            onClick={() =>
              updateCell(selected[0], selected[1], selectedValue - 1)
            }
          >
            −
          </button>
          <b>{selectedValue}</b>
          <button
            aria-label="Increase local raw value"
            disabled={!data.crc_valid || writing}
            onClick={() =>
              updateCell(selected[0], selected[1], selectedValue + 1)
            }
          >
            +
          </button>
        </div>
        <span className={ui("read-selected-note")}>
          {data.crc_valid
            ? "Local draft only; no ECU write is sent."
            : "CRC must pass before local edits are enabled."}
        </span>
      </div>
      <div className={ui("warmup-read-grid")}>
        <CalibrationValues label="START FUEL · RAW" values={data.fuel_start} />
        <CalibrationValues
          label="WARM-UP AXIS · RAW"
          values={data.warmup_axis}
        />
        <CalibrationValues
          label="FUEL WARM-UP · RAW"
          values={data.warmup_fuel}
        />
        <CalibrationValues
          label="SPARK WARM-UP · RAW"
          values={data.warmup_spark}
        />
      </div>
      <div className={ui("crc-values")}>
        CAL CRC{" "}
        <b>
          {data.current_calibration_crc
            .toString(16)
            .toUpperCase()
            .padStart(8, "0")}
        </b>
        <span /> MAP CRC{" "}
        <b>{data.map_crc.toString(16).toUpperCase().padStart(8, "0")}</b>
      </div>
    </section>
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
      <div className={ui("eyebrow")}>{label}</div>
      <div className={ui("warmup-values")}>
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
