# Juken ECU Studio prototype

Windows-first Tauri 2 + Rust + React prototype. The UI has Overview, Fuel map, Ignition map, Injector map, Calibration, Fuel calculator, Data logger, and Settings workspaces. Sample tables and telemetry are illustrative. Sample maps and verified ECU reads can be edited as local drafts and exported as JSON; these are not legacy Juken map files.

## Run

```powershell
npm install
npm run tauri dev
```

`npm run dev` runs the browser preview; hardware access is only available inside the Tauri desktop app. Rust and the Windows build prerequisites for Tauri must be installed to build or run the desktop application.

## Physical connections

- **USB serial:** install the adapter's Windows driver, connect the cable, then select its COM port in Connect ECU. The legacy app uses 57600 baud, 8 data bits, no parity, 1 stop bit as its normal default. Logger workflows also switch to 460800 baud in the legacy source. Confirm the adapter and ECU firmware settings before using either value.
- **Bluetooth:** select the Bluetooth tab and scan for nearby/remembered classic Bluetooth devices. Select the ECU adapter; the app matches its address to Windows' RFCOMM port registration and auto-selects a unique outgoing COM port. Pair it in Windows Settings first if needed. If Windows has multiple or no matching ports, choose one manually from the listed candidates. This prototype supports classic RFCOMM serial COM ports; Bluetooth LE GATT is not implemented.
- **ECU Wi-Fi:** join the ECU adapter's Wi-Fi network in Windows, then use Wi-Fi / TCP. The legacy app contains a default of `192.168.2.6:80`; verify this for the ECU adapter in use.

Opening a serial or TCP transport verifies only that Windows can open the link. The read-only map slice below then sends the legacy map/calibration requests. ECU writes remain unimplemented.

## Read-only map slice

From a map workspace, choose the map ID and use **Read ECU map + calibration**. The backend serializes the legacy `REQ_PARAM` (current and factory calibration), `REQ_MAP`, and CRC requests. It checks binary block lengths, decodes packed little-endian arrays, and compares the ECU's calibration/map CRCs. Results include base fuel, fuel correction, injection timing, ignition timing, correction TB, and the 16-point start-fuel/warm-up arrays. Axis labels and engineering-unit scaling remain model-specific and are shown as raw indexes/values. A CRC mismatch marks the read unverified and disables local edits. No ECU write commands are implemented.

This read path is based on the provided legacy source but still needs a real Bluetooth/ECU comparison before it can be treated as verified for a particular firmware. The default map ID is 1, matching the legacy older-firmware call site; choose the ID used in the legacy app for your ECU.

## Data logger CSV playback

The Data logger workspace imports local CSV files with `RPM` (or `Engine Speed`) and `Throttle` (or `TPS`) columns. An optional `Time`, `Elapsed Time`, or `Timestamp` column sets playback timing; without it, samples use one-second spacing. Imported sessions and their samples are stored in this browser profile for local playback. Proprietary JLG parsing and ECU logger downloads are not implemented.

## Source layout

- `src/App.tsx`: app state, navigation, and Tauri command calls.
- `src/components/MapWorkspace.tsx`: shared fuel, ignition, and injector map editor.
- `src/components/EcuReadView.tsx`: CRC status, raw tables, local draft editing, and export.
- `src/components/ConnectionDialog.tsx`: serial/Bluetooth and TCP setup.
- `src/components/WorkspaceSection.tsx`: overview, calibration, logger, and settings screens.
- `src/components/FuelUsagePage.tsx`: instantaneous injector flow and duty cycle estimate.
- `src/data/demoMap.ts` and `src/types.ts`: preview table data and shared UI types.
- `src/App.css`: shared layout and component styles.
- `src-tauri/src/lib.rs`: serial/TCP transport and read-only protocol code.
