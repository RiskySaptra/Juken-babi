import { ui } from "../lib/ui";
import { Activity, ArrowDownToLine, Cable, Check, Clock3, Cpu, Fuel, Gauge, Zap } from "lucide-react";
import type { EcuMapRead, EcuMapWrite, EcuTelemetry, MapField } from "../types";
import { EcuReadView } from "./EcuReadView";
import { Button } from "./ui/button";

type Props = {
  field: MapField;
  connected: boolean;
  dummyConnected: boolean;
  telemetry: EcuTelemetry;
  telemetryActive: boolean;
  reading: boolean;
  writing: boolean;
  mapId: string;
  readError: string;
  data: EcuMapRead | null;
  onMapId: (value: string) => void;
  onRead: () => void;
  onConnect: () => void;
  onWrite: (draft: EcuMapWrite) => Promise<void>;
};

export function MapWorkspace(props: Props) {
  return (
    <>
      {props.data ? (
        <>
          <div className={ui("read-current-bar")}>
            <div className={ui("read-current-summary")}>
              <div className={ui("eyebrow")}>CURRENT ECU READ · MAP ID {props.data.core}</div>
              <b className={ui("read-current-label")}>{props.data.crc_valid ? "Source CRC verified" : "Source data unverified"}</b>
            </div>
            {props.reading && <div className={ui("read-progress")} role="status"><span className={ui("button-spinner")} /> Reading map {props.mapId}; the current snapshot stays available.</div>}
            <label className={ui("map-id-control")}>
              MAP ID
              <input className={ui("map-id-input")} type="number" min="1" max="2" disabled={props.reading || props.writing} value={props.mapId} onChange={(event) => props.onMapId(event.target.value)} />
            </label>
            <button
              className={ui("btn btn-subtle")}
              disabled={!props.connected || props.reading || props.writing}
              onClick={props.onRead}
            >
              {props.reading ? "Reading ECU…" : "Read again"}
            </button>
          </div>
          {props.readError && <div className={ui("connect-error")} role="alert">{props.readError}</div>}
          <EcuReadView
            key={`${props.data.core}-${props.data.map_crc}`}
            data={props.data}
            initialField={props.field}
            simulated={props.dummyConnected}
            telemetry={props.telemetry}
            telemetryActive={props.telemetryActive}
            reading={props.reading}
            writing={props.writing}
            onWrite={props.onWrite}
          />
        </>
      ) : (
        <section className={ui("ecu-map-empty")}>
          <div className={ui("empty-map-hero")}>
            <div className={ui("empty-map-copy")}>
              <div className={ui("empty-map-kicker")}><Cpu aria-hidden="true" /> MAP WORKSPACE <span>·</span> 21 × 61 TABLES</div>
              <h2 className={ui("empty-map-title")}>{props.connected ? "Your ECU maps, ready to inspect." : "Connect your ECU to get started."}</h2>
              <p className={ui("empty-map-description")}>{props.connected
                ? "Read a map to bring its fuel and timing tables into the editor. Your source CRC is checked before editing is enabled."
                : "Connect over USB, Bluetooth, or TCP. Once online, read a map to inspect its fuel and timing tables."}</p>
              <div className={ui("empty-map-points")}>
                <span><Check aria-hidden="true" /> CRC-checked source</span>
                <span><Check aria-hidden="true" /> Five editable tables</span>
                <span><Check aria-hidden="true" /> Local draft before write</span>
              </div>
            </div>
            <div className={ui("empty-map-preview")} aria-label="Tables available after reading a map">
              <div className={ui("empty-preview-head")}><span>TABLES IN THIS MAP</span><span>5 FIELDS</span></div>
              <div className={ui("empty-preview-table")}><i className={ui("preview-icon preview-fuel")}><Fuel /></i><span><b>Base fuel</b><small>Primary fuel map</small></span><span className={ui("preview-grid fuel-grid")} aria-hidden="true" /></div>
              <div className={ui("empty-preview-table")}><i className={ui("preview-icon preview-correction")}><Activity /></i><span><b>Fuel correction</b><small>Fuel trim map</small></span><span className={ui("preview-grid correction-grid")} aria-hidden="true" /></div>
              <div className={ui("empty-preview-table")}><i className={ui("preview-icon preview-injector")}><Clock3 /></i><span><b>Injector timing</b><small>Injection phase map</small></span><span className={ui("preview-grid injector-grid")} aria-hidden="true" /></div>
              <div className={ui("empty-preview-table")}><i className={ui("preview-icon preview-ignition")}><Zap /></i><span><b>Ignition timing</b><small>Spark advance map</small></span><span className={ui("preview-grid ignition-grid")} aria-hidden="true" /></div>
              <div className={ui("empty-preview-foot")}><Gauge aria-hidden="true" /> LOAD × RPM <span>Live position appears here when connected</span></div>
            </div>
          </div>
          <div className={ui("empty-map-actionbar")}>
            <div className={ui("empty-action-copy")}>
              <span className={ui("empty-connection-state", props.connected && "empty-connection-online")}><i /> {props.connected ? props.dummyConnected ? "SIMULATOR CONNECTED" : "ECU CONNECTED" : "DISCONNECTED"}</span>
              <b className={ui("empty-action-title")}>{props.connected ? "Choose a map ID to read" : "Connect before reading a map"}</b>
            </div>
            <div className={ui("empty-map-controls")}>
              <label className={ui("empty-map-id")}>
                <span>MAP ID</span>
                <input type="number" min="1" max="2" value={props.mapId} disabled={props.reading || props.writing} onChange={(event) => props.onMapId(event.target.value)} />
              </label>
              <Button className={ui("empty-map-cta")} disabled={props.reading || props.writing} onClick={props.connected ? props.onRead : props.onConnect}>
                {props.reading ? <><span className={ui("button-spinner")} /> Reading ECU</> : props.connected ? <><ArrowDownToLine aria-hidden="true" /> Read ECU maps</> : <>Connect ECU <Cable aria-hidden="true" /></>}
              </Button>
            </div>
          </div>
          {props.readError && <div className={ui("connect-error")} role="alert">{props.readError}</div>}
        </section>
      )}
    </>
  );
}
