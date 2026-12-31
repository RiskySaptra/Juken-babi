import { ui } from "../lib/ui";
import type { EcuMapRead, EcuMapWrite, EcuTelemetry, MapField } from "../types";
import { EcuReadView } from "./EcuReadView";
import { Button } from "./ui/button";

type Props = {
  field: MapField;
  connected: boolean;
  dummyConnected: boolean;
  telemetry: EcuTelemetry;
  reading: boolean;
  writing: boolean;
  mapId: string;
  readError: string;
  data: EcuMapRead | null;
  onMapId: (value: string) => void;
  onRead: () => void;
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
            <label className={ui("map-id-control")}>
              MAP ID
              <input className={ui("map-id-input")} type="number" min="0" max="255" value={props.mapId} onChange={(event) => props.onMapId(event.target.value)} />
            </label>
            <button
              className={ui("btn btn-subtle")}
              disabled={!props.connected || props.reading || props.writing}
              onClick={props.onRead}
            >
              {props.reading ? "Reading ECU…" : "Read again"}
            </button>
          </div>
          {props.readError && <div className={ui("connect-error")}>{props.readError}</div>}
          <EcuReadView
            key={`${props.data.core}-${props.data.map_crc}`}
            data={props.data}
            initialField={props.field}
            simulated={props.dummyConnected}
            telemetry={props.telemetry}
            writing={props.writing}
            onWrite={props.onWrite}
          />
        </>
      ) : (
        <section className={ui("panel ecu-map-empty")}>
          <div>
            <div className={ui("eyebrow")}>ECU TABLES</div>
            <h2 className={ui("panel-title")}>{props.connected ? "Read map data from ECU" : "Connect to an ECU"}</h2>
            <p className={ui("feature-description")}>
              {props.connected
                ? "Choose a map ID and read the ECU. Its base fuel, correction, injector, and ignition tables will appear here."
                : "Connect an ECU first. After a map read, the ECU tables will appear here."}
            </p>
          </div>
          <div className={ui("ecu-map-empty-actions")}>
            <label className={ui("read-label")}>
              MAP ID
              <input className={ui("small-input")} type="number" min="0" max="255" value={props.mapId} onChange={(event) => props.onMapId(event.target.value)} />
            </label>
            <Button disabled={!props.connected || props.reading || props.writing} onClick={props.onRead}>
              {props.reading ? "Reading ECU…" : "Read ECU maps"}
            </Button>
          </div>
          {props.readError && <div className={ui("connect-error")} role="alert">{props.readError}</div>}
        </section>
      )}
    </>
  );
}
