# Juken ECU Studio

Windows-first Tauri 2 + Rust + React application for Juken ECU map inspection and local tuning workflows. The desktop app has Overview, Fuel map, Ignition map, Injector map, Live mapping, Calibration, Fuel calculator, Data logger, and Settings workspaces. Sample tables and telemetry are illustrative. CRC-verified map writes are available after a successful ECU read; calibration and settings writes remain unavailable.

## Run

```powershell
npm ci
npm run desktop:dev
```

For a release build, run `npm run desktop:build`. Windows installers are written under `src-tauri/target/release/bundle/`. Install Rust, the Microsoft C++ build tools, and the Windows WebView2 runtime before building. `npm run dev` runs a browser preview; hardware access is available only in the Tauri desktop app.

To try the packaged app, run `Juken ECU Studio_0.2.0_x64-setup.exe` from the `nsis` folder (or the MSI from the `msi` folder). Start with the demo workspaces. For an ECU read, connect the correct adapter, confirm its baud rate/IP settings, and read the map ID used by the legacy app.

## Physical connections

- **USB serial:** install the adapter's Windows driver, connect the cable, then select its COM port in Connect ECU. The legacy app uses 57600 baud, 8 data bits, no parity, 1 stop bit as its normal default. Logger workflows also switch to 460800 baud in the legacy source. Confirm the adapter and ECU firmware settings before using either value.
- **Bluetooth:** select the Bluetooth tab and scan for nearby/remembered classic Bluetooth devices. Select the ECU adapter; the app matches its address to Windows' RFCOMM port registration and auto-selects a unique outgoing COM port. Pair it in Windows Settings first if needed. If Windows has multiple or no matching ports, choose one manually from the listed candidates. This prototype supports classic RFCOMM serial COM ports; Bluetooth LE GATT is not implemented.
- **ECU Wi-Fi:** join the ECU adapter's Wi-Fi network in Windows, then use Wi-Fi / TCP. The legacy app contains a default of `192.168.2.6:80`; verify this for the ECU adapter in use.

Opening a serial or TCP transport verifies only that Windows can open the link. The map read/write workflow then uses the legacy protocol described below.

## Map read and write

From a map workspace, choose the map ID and use **Read ECU map + calibration**. The backend serializes the legacy `REQ_PARAM` (current and factory calibration), `REQ_MAP`, and CRC requests. It checks binary block lengths, decodes packed little-endian arrays, and compares the ECU's calibration/map CRCs. Results include base fuel, fuel correction, injection timing, ignition timing, correction TB, and the 16-point start-fuel/warm-up arrays. Axis labels and engineering-unit scaling remain model-specific and are shown as raw indexes/values. A CRC mismatch marks the read unverified and disables editing and writing.

After editing a CRC-verified read, **Write map to ECU** sends the packed five-table `#B2#` map frame used by the legacy MapOnly flow, requests CRC, and reports success only when the ECU returns the expected calibration and newly calculated map CRCs. The app invalidates its write authorization when a transfer starts or verification fails; read the map again before another attempt. The action requires a confirmation and is map-only. Calibration/settings writes and automatic live-mapping application are not implemented. This write path has not yet been verified on physical ECU hardware; use a recoverable setup and compare with the legacy app before relying on it.

This read path is based on the provided legacy source but still needs a real Bluetooth/ECU comparison before it can be treated as verified for a particular firmware. The default map ID is 1, matching the legacy older-firmware call site; choose the ID used in the legacy app for your ECU.

## Data logger CSV playback

The Data logger workspace imports local CSV files with `RPM` (or `Engine Speed`) and `Throttle` (or `TPS`) columns. An optional `Time`, `Elapsed Time`, or `Timestamp` column sets playback timing; without it, samples use one-second spacing. Imported sessions and their samples are stored in this browser profile for local playback. Imported sessions can be exported or removed. Proprietary JLG parsing and ECU logger downloads are not implemented.

## Live mapping workflow

Live mapping currently guides a manual wideband workflow: connect, read a map with a matching CRC, record RPM/throttle/target AFR/measured AFR observations from external instruments, then review and export averaged correction estimates by RPM/throttle bin. Sensor streaming and automatic application to a map are not implemented. Review exported corrections before making any changes in another tool.

## Source layout

- `src/App.tsx`: app state, navigation, and Tauri command calls.
- `src/components/MapWorkspace.tsx`: shared fuel, ignition, and injector map editor.
- `src/components/LiveMappingPage.tsx`: guided manual AFR mapping session and correction report.
- `src/components/EcuReadView.tsx`: CRC status, raw tables, local draft editing, and export.
- `src/components/ConnectionDialog.tsx`: serial/Bluetooth and TCP setup.
- `src/components/WorkspaceSection.tsx`: overview, calibration, logger, and settings screens.
- `src/components/FuelUsagePage.tsx`: instantaneous injector flow and duty cycle estimate.
- `src/data/demoMap.ts` and `src/types.ts`: preview table data and shared UI types.
- `src/App.css`: shared layout and component styles.
- `src-tauri/src/lib.rs`: serial/TCP transport and read-only protocol code.
