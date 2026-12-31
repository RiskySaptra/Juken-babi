import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ui } from "../lib/ui";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";

const defaults = {
  rpm: "6000",
  basePulse: "4.5",
  correction: "-10",
  deadTime: "0.6",
  injectorFlow: "220",
  injectorCount: "1",
  ratedPressure: "3",
  actualPressure: "3",
  eventsPerCycle: "1",
  engineCycle: "4" as "2" | "4",
};

const numericValue = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function NumberField({
  label,
  value,
  unit,
  min = 0,
  max,
  step = "any",
  onChange,
}: {
  label: string;
  value: string;
  unit: string;
  min?: number;
  max?: number;
  step?: string;
  onChange: (value: string) => void;
}) {
  const error = value.trim() === "" || !Number.isFinite(Number(value))
    ? "Enter a numeric value."
    : Number(value) < min || (max !== undefined && Number(value) > max)
      ? `Enter a value from ${min} to ${max ?? "any"}.`
      : step === "1" && !Number.isInteger(Number(value))
        ? "Enter a whole number."
        : "";
  return (
    <label className={ui("fuel-calc-field")}>
      <span>{label}</span>
      <div className={ui("fuel-input-wrap")}>
        <Input
          className={ui("fuel-input")}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.value)}
        />
        <small className={ui("fuel-unit")}>{unit}</small>
      </div>
      {error && <small className={ui("fuel-field-error")} role="status">{error}</small>}
    </label>
  );
}

export function FuelUsagePage() {
  const [values, setValues] = useState(defaults);
  const update = <K extends keyof typeof defaults>(key: K, value: (typeof defaults)[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const result = useMemo(() => {
    const rpm = Math.max(0, numericValue(values.rpm));
    const basePulse = Math.max(0, numericValue(values.basePulse));
    const correction = numericValue(values.correction);
    const correctedPulse = basePulse * Math.max(0, 1 + correction / 100);
    const effectivePulse = Math.max(0, correctedPulse - Math.max(0, numericValue(values.deadTime)));
    const events = Math.max(1, Math.min(8, Math.floor(numericValue(values.eventsPerCycle))));
    const cycleRevolutions = values.engineCycle === "4" ? 2 : 1;
    const dutyCycle = (effectivePulse * rpm * events) / (cycleRevolutions * 600);
    const rated = numericValue(values.ratedPressure);
    const actual = numericValue(values.actualPressure);
    const pressureFactor = rated > 0 ? Math.sqrt(Math.max(0, actual) / rated) : 1;
    const injectorCount = Math.max(1, Math.min(16, Math.floor(numericValue(values.injectorCount))));
    const perInjectorFlow =
      Math.max(0, numericValue(values.injectorFlow)) * pressureFactor * (dutyCycle / 100);
    const totalFlow = perInjectorFlow * injectorCount;
    return {
      correctedPulse,
      effectivePulse,
      dutyCycle,
      pressureFactor,
      perInjectorFlow,
      totalFlow,
      litersPerHour: totalFlow * 0.06,
    };
  }, [values]);

  return (
    <div className={ui("fuel-calc-layout")}>
      <Card className={ui("panel fuel-calc-panel")}>
        <div className={ui("panel-heading")}>
          <div>
            <div className={ui("eyebrow")}>OPERATING POINT</div>
            <h2 className={ui("panel-title")}>Engine and injector setup</h2>
          </div>
          <span className={ui("overview-state")}>MANUAL ESTIMATE</span>
        </div>
        <p className={ui("fuel-calc-intro")}>
          Enter a pulse width in milliseconds from a known source. Raw ECU table values are not automatically converted to pulse width.
        </p>

        <div className={ui("fuel-calc-section-title")}>Engine and pulse width</div>
        <div className={ui("fuel-calc-fields")}>
          <NumberField label="Engine speed" value={values.rpm} unit="RPM" min={100} max={30000} step="100" onChange={(value) => update("rpm", value)} />
          <NumberField label="Base pulse width" value={values.basePulse} unit="ms" onChange={(value) => update("basePulse", value)} />
          <NumberField label="Fuel correction" value={values.correction} unit="%" min={-100} max={300} onChange={(value) => update("correction", value)} />
          <NumberField label="Injector dead time" value={values.deadTime} unit="ms" onChange={(value) => update("deadTime", value)} />
        </div>

        <div className={ui("fuel-calc-section-title")}>Injector and pressure</div>
        <div className={ui("fuel-calc-fields")}>
          <NumberField label="Rated flow per injector" value={values.injectorFlow} unit="cc/min" onChange={(value) => update("injectorFlow", value)} />
          <NumberField label="Injector count" value={values.injectorCount} unit="injectors" min={1} step="1" max={16} onChange={(value) => update("injectorCount", value)} />
          <NumberField label="Rated pressure" value={values.ratedPressure} unit="bar" min={0.1} onChange={(value) => update("ratedPressure", value)} />
          <NumberField label="Actual pressure" value={values.actualPressure} unit="bar" onChange={(value) => update("actualPressure", value)} />
        </div>

        <div className={ui("fuel-calc-section-title")}>Injection pattern</div>
        <div className={ui("fuel-calc-fields")}>
          <label className={ui("fuel-calc-field")}>
            <span>Engine cycle</span>
            <select className={ui("fuel-select")} value={values.engineCycle} onChange={(event) => update("engineCycle", event.target.value as "2" | "4")}>
              <option value="4">4-stroke · 720° cycle</option>
              <option value="2">2-stroke · 360° cycle</option>
            </select>
          </label>
          <NumberField label="Injection events per cycle" value={values.eventsPerCycle} unit="events" min={1} step="1" max={8} onChange={(value) => update("eventsPerCycle", value)} />
        </div>

        <div className={ui("calc-formula")}>
          <b className={ui("calc-formula-title")}>Calculation model</b>
          <span>Corrected PW = base PW × (1 + correction ÷ 100) − dead time</span>
          <span>Duty = effective PW × RPM × events ÷ (cycle revolutions × 600)</span>
          <span>Flow = rated injector flow × pressure factor × duty × injector count</span>
        </div>
        <div className={ui("fuel-calc-actions")}>
          <span>All values are local to this estimate.</span>
          <Button variant="outline" size="sm" onClick={() => setValues(defaults)}>
            <RotateCcw aria-hidden="true" /> Reset inputs
          </Button>
        </div>
      </Card>

      <div className={ui("fuel-calc-side")}>
        <Card className={ui("panel fuel-result-panel")}>
          <div className={ui("eyebrow")}>ESTIMATED FUEL RATE</div>
          <div className={ui("fuel-result-main")}>
            <strong>{result.totalFlow.toFixed(2)}</strong>
            <span>cc/min total</span>
          </div>
          <div className={ui("fuel-result-secondary")}>
            {result.litersPerHour.toFixed(2)} <span>L/hr</span>
          </div>
          <div className={ui("duty-meter")} role="meter" aria-label="Injector duty cycle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(result.dutyCycle, 100)}>
            <div className={ui("duty-meter-fill", result.dutyCycle > 100 && "duty-meter-over")} style={{ width: `${Math.min(Math.max(result.dutyCycle, 0), 100)}%` }} />
          </div>
          <div className={ui("fuel-result-line")}>
            <span>Duty per injector</span>
            <b className={ui("fuel-result-value")}>{result.dutyCycle.toFixed(1)}%</b>
          </div>
          <div className={ui("fuel-result-breakdown")}>
            <div><span>Estimated flow per injector</span><b className={ui("fuel-result-value")}>{result.perInjectorFlow.toFixed(2)} cc/min</b></div>
            <div><span>Corrected pulse width</span><b className={ui("fuel-result-value")}>{result.correctedPulse.toFixed(2)} ms</b></div>
            <div><span>Effective pulse width</span><b className={ui("fuel-result-value")}>{result.effectivePulse.toFixed(2)} ms</b></div>
            <div><span>Pressure factor</span><b className={ui("fuel-result-value")}>{result.pressureFactor.toFixed(3)}×</b></div>
          </div>
          {result.dutyCycle > 100 && (
            <div className={ui("duty-warning")}>
              Duty is above 100%. The requested rate exceeds the model’s available injector flow.
            </div>
          )}
        </Card>

        <Card className={ui("panel fuel-calc-notes")}>
          <div className={ui("eyebrow")}>MODEL ASSUMPTIONS</div>
          <ul className={ui("fuel-calc-list")}>
            <li>Each injector uses the same pulse width, rated flow, and pressure.</li>
            <li>Fuel pressure correction uses the square root of actual pressure divided by rated pressure.</li>
            <li>Dead time is subtracted once from the corrected pulse width.</li>
            <li>Temperature, transient enrichment, fuel cut, and battery compensation are not modeled.</li>
          </ul>
          <div className={ui("fuel-calc-footnote")}>
            This is a point estimate, not a ride fuel economy or ECU table conversion.
          </div>
        </Card>
      </div>
    </div>
  );
}
