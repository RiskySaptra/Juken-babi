export type NavItem =
  | "Overview"
  | "ECU maps"
  | "Calibration"
  | "Fuel calculator"
  | "Data logger"
  | "Settings";
export type MapField =
  | "fuel_correction"
  | "fuel_base"
  | "injection_timing"
  | "ignition_timing"
  | "fuel_correction_tb";

export type PortInfo = { name: string; description?: string };
export type BluetoothDeviceInfo = {
  name: string;
  address: string;
  paired: boolean;
  connected: boolean;
  com_ports: string[];
  port_based: boolean;
};

export type EcuMapRead = {
  core: number;
  rows: number;
  columns: number;
  fuel_base: number[];
  injection_timing: number[];
  ignition_timing: number[];
  fuel_correction: number[];
  fuel_correction_tb: number[];
  fuel_start: number[];
  warmup_fuel: number[];
  warmup_spark: number[];
  warmup_axis: number[];
  rpm_limit: number;
  current_calibration_crc: number;
  map_crc: number;
  crc_valid: boolean;
};

export type EcuTelemetry = {
  core: number;
  rpm: number;
  throttle: number;
  temperature: number;
  voltage: number;
  afrRaw: number;
  mapPressureScaled: number;
  intakeAirTemperature: number;
  fuelPumpCurrentA: number;
  injectorCurrentA: number;
};

export type EcuMapWrite = Pick<
  EcuMapRead,
  "core" | "fuel_base" | "injection_timing" | "ignition_timing" | "fuel_correction" | "fuel_correction_tb"
> & { sourceMapCrc: number };

export type EcuMapWriteResult = {
  core: number;
  calibrationCrc: number;
  mapCrc: number;
  verified: boolean;
};

export type EcuRpmLimitWriteResult = {
  core: number;
  calibrationCrc: number;
  mapCrc: number;
  rpmLimit: number;
  verified: boolean;
};
