import { useRef, useState } from "react";
import { demoRpm, demoTps, makeDemoMap } from "../data/demoMap";
import type { EcuMapRead, MapField } from "../types";
import { EcuReadView } from "./EcuReadView";
import { MetricCard } from "./MetricCard";

const fieldLabels: Record<MapField, string> = {
  fuel_correction: "Fuel correction",
  fuel_base: "Base fuel",
  ignition_timing: "Ignition timing",
  injection_timing: "Injector timing",
  fuel_correction_tb: "Fuel correction TB",
};
const demoOffsets: Record<MapField, number> = {
  fuel_correction: 0,
  fuel_base: 8,
  ignition_timing: 4,
  injection_timing: 12,
  fuel_correction_tb: -4,
};

type Props = {
  title: string;
  field: MapField;
  connected: boolean;
  reading: boolean;
  mapId: string;
  readError: string;
  data: EcuMapRead | null;
  logs: string[];
  onMapId: (value: string) => void;
  onRead: () => void;
  onLog: (message: string) => void;
};

export function MapWorkspace(props: Props) {
  const [maps, setMaps] = useState<Record<MapField, number[][]>>(() => ({
    fuel_correction: makeDemoMap(demoOffsets.fuel_correction),
    fuel_base: makeDemoMap(demoOffsets.fuel_base),
    ignition_timing: makeDemoMap(demoOffsets.ignition_timing),
    injection_timing: makeDemoMap(demoOffsets.injection_timing),
    fuel_correction_tb: makeDemoMap(demoOffsets.fuel_correction_tb),
  }));
  const map = maps[props.field];
  const [selected, setSelected] = useState<[number, number]>([4, 4]);
  const [exported, setExported] = useState(false);
  const cellInputs = useRef<Array<Array<HTMLInputElement | null>>>([]);
  const update = (row: number, column: number, value: number) => {
    const next = map.map((items) => [...items]);
    next[row][column] = Math.max(
      0,
      Math.min(99, Number.isFinite(value) ? value : 0),
    );
    setMaps((current) => ({ ...current, [props.field]: next }));
    setExported(false);
  };
  const cellColor = (value: number) =>
    `hsl(${Math.max(8, 196 - value * 2.55)} 72% ${Math.max(35, 91 - value * 0.65)}%)`;
  const exportDemo = () => {
    const payload = {
      format: "juken-ecu-studio-demo-map",
      version: 1,
      table: props.field,
      unit: "raw demo values",
      rows: demoRpm.map(Number),
      columns: demoTps.map(Number),
      values: map,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `juken-${props.field}-demo.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setExported(true);
    props.onLog(
      "Sample table exported as JSON; this is not a legacy ECU map file.",
    );
  };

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
      {props.data ? (
        <>
          <div className="read-current-bar">
            <div>
              <div className="eyebrow">
                CURRENT ECU READ · MAP ID {props.data.core}
              </div>
              <b>
                {props.data.crc_valid
                  ? "Source CRC verified"
                  : "Source data unverified"}
              </b>
            </div>
            <label>
              MAP ID{" "}
              <input
                type="number"
                min="0"
                max="255"
                value={props.mapId}
                onChange={(event) => props.onMapId(event.target.value)}
              />
            </label>
            <button
              className="btn subtle"
              disabled={!props.connected || props.reading}
              onClick={props.onRead}
            >
              {props.reading ? "Reading ECU…" : "Read again"}
            </button>
          </div>
          {props.readError && (
            <div className="connect-error">{props.readError}</div>
          )}
          <EcuReadView
            key={props.data.core}
            data={props.data}
            initialField={props.field}
          />
        </>
      ) : (
        <section className="work-grid">
          <div className="panel map-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">
                  {props.title.toUpperCase()} TABLE{" "}
                  <span className="live-tag">SAMPLE · LOCAL</span>
                </div>
                <h2>
                  {fieldLabels[props.field]} <small>· Preview</small>
                </h2>
              </div>
              <div className="map-tools">
                <button
                  title="Reset sample table"
                  onClick={() => {
                    setMaps((current) => ({
                      ...current,
                      [props.field]: makeDemoMap(demoOffsets[props.field]),
                    }));
                    setExported(false);
                  }}
                >
                  ↺
                </button>
                <button title="Export sample values" onClick={exportDemo}>
                  ⇩
                </button>
              </div>
            </div>
            <div className="map-subhead">
              <span>
                Sample values <b>local edit only</b>
              </span>
              <span>
                LOAD <i>→</i>
              </span>
            </div>
            <div className="map-wrap">
              <div className="axis-y">
                SAMPLE RPM <span>INDEX</span>
              </div>
              <div className="table-scroll">
                <table className="map-table">
                  <thead>
                    <tr>
                      <th>RPM / TPS</th>
                      {demoTps.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {map.map((line, row) => (
                      <tr key={row}>
                        <th>{demoRpm[row]}</th>
                        {line.map((value, column) => (
                          <td
                            key={column}
                            className={
                              selected[0] === row && selected[1] === column
                                ? "selected"
                                : ""
                            }
                            style={{ background: cellColor(value) }}
                          >
                            <input
                              ref={(element) => {
                                if (!cellInputs.current[row])
                                  cellInputs.current[row] = [];
                                cellInputs.current[row][column] = element;
                              }}
                              aria-label={`${fieldLabels[props.field]} sample, row ${row + 1}, column ${column + 1}`}
                              type="number"
                              min="0"
                              max="99"
                              value={value}
                              onFocus={() => setSelected([row, column])}
                              onChange={(event) =>
                                update(row, column, Number(event.target.value))
                              }
                              onKeyDown={(event) => {
                                if (event.key.startsWith("Arrow")) {
                                  event.preventDefault();
                                  const [r, c] = selected;
                                  const nextRow = Math.max(
                                    0,
                                    Math.min(
                                      7,
                                      r +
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
                                      7,
                                      c +
                                        (event.key === "ArrowRight"
                                          ? 1
                                          : event.key === "ArrowLeft"
                                            ? -1
                                            : 0),
                                    ),
                                  );
                                  setSelected([nextRow, nextColumn]);
                                  cellInputs.current[nextRow]?.[
                                    nextColumn
                                  ]?.focus();
                                }
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="map-legend">
              <div className="legend-title">SAMPLE VALUE COLOR SCALE</div>
              <div className="gradient" />
              <div className="legend-values">
                <span>LOW</span>
                <span>MEDIUM</span>
                <span>HIGH</span>
              </div>
              <div className="map-foot">
                <span>
                  <i className="foot-dot" /> Selected{" "}
                  <b>
                    {demoRpm[selected[0]]} RPM / {demoTps[selected[1]]}% TPS
                  </b>
                </span>
                <span>64 cells · 8 × 8</span>
              </div>
              <div className="ecu-read-controls">
                <label>
                  MAP ID{" "}
                  <input
                    type="number"
                    min="0"
                    max="255"
                    value={props.mapId}
                    onChange={(event) => props.onMapId(event.target.value)}
                  />
                </label>
                <button
                  className="btn primary"
                  disabled={!props.connected || props.reading}
                  onClick={props.onRead}
                >
                  {props.reading
                    ? "Reading ECU…"
                    : "Read ECU map + calibration"}
                </button>
              </div>
              {!props.connected && (
                <div className="read-hint">
                  Connect first. ECU values will appear below after a successful
                  read.
                </div>
              )}
              {props.readError && (
                <div className="connect-error">{props.readError}</div>
              )}
            </div>
          </div>
          <aside className="right-column">
            <section className="panel selected-panel">
              <div className="eyebrow">SAMPLE CELL</div>
              <div className="selected-value">
                {map[selected[0]][selected[1]]}
                <span>raw</span>
              </div>
              <div className="cell-location">
                {demoRpm[selected[0]]} RPM <span>·</span> {demoTps[selected[1]]}
                % TPS
              </div>
              <div className="divider" />
              <div className="cell-controls">
                <span>Adjust sample</span>
                <div className="stepper">
                  <button
                    onClick={() =>
                      update(
                        selected[0],
                        selected[1],
                        map[selected[0]][selected[1]] - 1,
                      )
                    }
                    aria-label="Decrease cell"
                  >
                    −
                  </button>
                  <b>{map[selected[0]][selected[1]]}</b>
                  <button
                    onClick={() =>
                      update(
                        selected[0],
                        selected[1],
                        map[selected[0]][selected[1]] + 1,
                      )
                    }
                    aria-label="Increase cell"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="cell-hint">
                Click a cell, type a value, or use the arrow keys to move.
              </div>
            </section>
            <section className="panel log-panel">
              <div className="log-heading">
                <div>
                  <div className="eyebrow">SESSION ACTIVITY</div>
                  <h3>Communication log</h3>
                </div>
                <span className="log-status">
                  <i /> LOCAL
                </span>
              </div>
              <div className="log-list">
                {props.logs.map((line, index) => (
                  <div key={`${line}-${index}`} className="log-line">
                    <span className="log-bullet">›</span>
                    {line}
                  </div>
                ))}
              </div>
              <button
                className="view-log"
                onClick={() => props.onLog("Log is up to date.")}
              >
                Add status line <span>↗</span>
              </button>
            </section>
            <div className="quick-tip">
              <span>✳</span>
              <div>
                <b>{exported ? "Sample exported" : "Safe preview"}</b>
                <p>
                  Edits here stay local. Reading the ECU shows its raw values
                  below; this screen does not write to it.
                </p>
              </div>
            </div>
          </aside>
        </section>
      )}
    </>
  );
}
