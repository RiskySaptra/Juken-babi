import { ui } from "../lib/ui";
import { useRef, useState } from "react";
import { Activity, BatteryCharging, Gauge, Thermometer } from "lucide-react";
import { demoRpm, demoTps, makeDemoMap } from "../data/demoMap";
import type { EcuMapRead, EcuMapWrite, MapField } from "../types";
import { EcuReadView } from "./EcuReadView";
import { MetricCard } from "./MetricCard";
import { Button } from "./ui/button";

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
  writing: boolean;
  mapId: string;
  readError: string;
  data: EcuMapRead | null;
  logs: string[];
  onMapId: (value: string) => void;
  onRead: () => void;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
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
    `hsl(${Math.max(24, 225 - value * 2.02)} 78% ${Math.max(29, 43 - value * 0.1)}%)`;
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
      {props.data ? (
        <>
          <div className={ui("read-current-bar")}>
            <div>
              <div className={ui("eyebrow")}>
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
              className={ui("btn btn-subtle")}
              disabled={!props.connected || props.reading || props.writing}
              onClick={props.onRead}
            >
              {props.reading ? "Reading ECU…" : "Read again"}
            </button>
          </div>
          {props.readError && (
            <div className={ui("connect-error")}>{props.readError}</div>
          )}
          <EcuReadView
            key={`${props.data.core}-${props.data.map_crc}`}
            data={props.data}
            initialField={props.field}
            writing={props.writing}
            onWrite={props.onWrite}
          />
        </>
      ) : (
        <section className={ui("work-grid")}>
          <div className={ui("panel map-panel")}>
            <div className={ui("panel-heading")}>
              <div>
                <div className={ui("eyebrow")}>
                  {props.title.toUpperCase()} TABLE{" "}
                  <span className={ui("live-tag")}>SAMPLE · LOCAL</span>
                </div>
                <h2 className={ui("panel-title")}>
                  {fieldLabels[props.field]} <small>· Preview</small>
                </h2>
              </div>
              <div className={ui("map-tools")}>
                <Button
                  variant="ghost"
                  size="icon"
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
                </Button>
                <Button variant="ghost" size="icon" title="Export sample values" onClick={exportDemo}>
                  ⇩
                </Button>
              </div>
            </div>
            <div className={ui("map-subhead")}>
              <span>
                Sample values <b className={ui("map-subhead-b")}>local edit only</b>
              </span>
              <span>
                LOAD <i>→</i>
              </span>
            </div>
            <div className={ui("map-wrap")}>
              <div className={ui("axis-y")}>
                SAMPLE RPM <span className={ui("axis-y-index")}>INDEX</span>
              </div>
              <div className={ui("table-scroll")}>
                <table className={ui("map-table")}>
                  <thead>
                    <tr>
                      <th className={ui("map-th", "map-th-head", "map-th-first")}>RPM / TPS</th>
                      {demoTps.map((column) => (
                        <th className={ui("map-th", "map-th-head")} key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {map.map((line, row) => (
                      <tr key={row}>
                        <th className={ui("map-th", "map-th-first")}>{demoRpm[row]}</th>
                        {line.map((value, column) => (
                          <td
                            key={column}
                            className={ui("map-cell", selected[0] === row && selected[1] === column && "map-cell-selected")}
                            style={{ background: cellColor(value) }}
                          >
                            <input
                              className={ui("map-input")}
                              ref={(element) => {
                                if (!cellInputs.current[row])
                                  cellInputs.current[row] = [];
                                cellInputs.current[row][column] = element;
                              }}
                              aria-label={`${fieldLabels[props.field]} sample, ${demoRpm[row]} RPM, ${demoTps[column]}% TPS`}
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
            <div className={ui("map-legend")}>
              <div className={ui("legend-title")}>SAMPLE VALUE COLOR SCALE</div>
              <div className={ui("gradient")} />
              <div className={ui("legend-values")}>
                <span>LOW</span>
                <span>MEDIUM</span>
                <span>HIGH</span>
              </div>
              <div className={ui("map-foot")}>
                <span>
                  <i className={ui("foot-dot")} /> Selected{" "}
                  <b>
                    {demoRpm[selected[0]]} RPM / {demoTps[selected[1]]}% TPS
                  </b>
                </span>
                <span>64 cells · 8 × 8</span>
              </div>
              <div className={ui("ecu-read-controls")}>
            <label className={ui("read-label")}>
                  MAP ID{" "}
                  <input className={ui("small-input")}
                    type="number"
                    min="0"
                    max="255"
                    value={props.mapId}
                    onChange={(event) => props.onMapId(event.target.value)}
                  />
                </label>
                <button
                  className={ui("btn btn-primary")}
                  disabled={!props.connected || props.reading || props.writing}
                  onClick={props.onRead}
                >
                  {props.reading
                    ? "Reading ECU…"
                    : "Read ECU map + calibration"}
                </button>
              </div>
              {!props.connected && (
                <div className={ui("read-hint")}>
                  Connect first. ECU values will appear below after a successful
                  read.
                </div>
              )}
              {props.readError && (
                <div className={ui("connect-error")}>{props.readError}</div>
              )}
            </div>
          </div>
          <aside className={ui("right-column")}>
            <section className={ui("panel selected-panel")}>
              <div className={ui("eyebrow")}>SAMPLE CELL</div>
              <div className={ui("selected-value")}>
                {map[selected[0]][selected[1]]}
                <span className={ui("selected-raw")}>raw</span>
              </div>
              <div className={ui("cell-location")}>
                {demoRpm[selected[0]]} RPM <span>·</span> {demoTps[selected[1]]}
                % TPS
              </div>
              <div className={ui("divider")} />
              <div className={ui("cell-controls")}>
                <span>Adjust sample</span>
                <div className={ui("stepper")}>
                  <button className={ui("stepper-button")}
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
                  <b className={ui("stepper-value")}>{map[selected[0]][selected[1]]}</b>
                  <button className={ui("stepper-button")}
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
              <div className={ui("cell-hint")}>
                Click a cell, type a value, or use the arrow keys to move.
              </div>
            </section>
            <section className={ui("panel log-panel")}>
              <div className={ui("log-heading")}>
                <div>
                  <div className={ui("eyebrow")}>SESSION ACTIVITY</div>
                  <h3 className={ui("log-title")}>Communication log</h3>
                </div>
                <span className={ui("log-status")}>
                  <i /> LOCAL
                </span>
              </div>
              <div className={ui("log-list")}>
                {props.logs.map((line, index) => (
                  <div key={`${line}-${index}`} className={ui("log-line")}>
                    <span className={ui("log-bullet")}>›</span>
                    {line}
                  </div>
                ))}
              </div>
              <button
                className={ui("view-log")}
                onClick={() => props.onLog("Log is up to date.")}
              >
                Add status line <span>↗</span>
              </button>
            </section>
            <div className={ui("quick-tip")}>
              <span>✳</span>
              <div>
                <b>{exported ? "Sample exported" : "Safe preview"}</b>
                <p className={ui("quick-tip-text")}>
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
