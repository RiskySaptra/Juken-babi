# Juken ECU Studio

Cross-platform Tauri 2 + Rust + React application for Juken ECU map inspection and local tuning workflows. The desktop app has Overview, ECU maps, Calibration, Fuel calculator, Data logger, and Settings workspaces. Sample tables and telemetry are illustrative. CRC-verified map writes and a CRC-verified RPM limit setting write are available after a successful ECU read; other calibration and settings writes remain unavailable. Windows and Fedora Linux build instructions are provided; macOS can be built with Tauri but has not yet been validated for release.

## Run

```powershell
npm ci
npm run desktop:dev
```

For a release build, run `npm run desktop:build`. Windows installers are written under `src-tauri/target/release/bundle/`. Install Rust, the Microsoft C++ build tools, and the Windows WebView2 runtime before building. `npm run dev` runs a browser preview; hardware access is available only in the Tauri desktop app.

## Fedora RPM build

The **Fedora RPM** GitHub Actions workflow builds an x86_64 RPM in a Fedora 45 environment on pushes, pull requests, or manual dispatch. Download the `juken-ecu-studio-fedora-45-x86_64` artifact from the completed workflow run. Building on Fedora 45 targets Fedora 45 and newer; build on an older supported Fedora release if you need the RPM to run on that release.

To build locally on Fedora 45, install the Tauri Linux dependencies and run the RPM bundler:

```bash
sudo dnf install gcc gcc-c++ make pkgconf-pkg-config webkit2gtk4.1-devel openssl-devel systemd-devel libappindicator-gtk3-devel librsvg2-devel libxdo-devel rpm-build file curl nodejs npm
rustup toolchain install stable
npm ci
npx tauri build --bundles rpm
```

The RPM is written to `src-tauri/target/release/bundle/rpm/`.

To try the packaged app, run `Juken ECU Studio_0.2.0_x64-setup.exe` from the `nsis` folder (or the MSI from the `msi` folder). Start with the demo workspaces. For an ECU read, connect the correct adapter, confirm its baud rate/IP settings, and read the map ID used by the legacy app.

## Physical connections

- **USB serial:** connect the cable, install the adapter driver if your OS needs one, then select its serial port in Connect ECU (`COM` on Windows, commonly `/dev/ttyUSB*` or `/dev/ttyACM*` on Linux, and `/dev/cu.*` on macOS). The legacy app uses 57600 baud, 8 data bits, no parity, 1 stop bit as its normal default. Logger workflows also switch to 460800 baud in the legacy source. Confirm the adapter and ECU firmware settings before using either value.
- **Bluetooth:** select the Bluetooth tab. Windows scans classic Bluetooth devices and matches each address to its RFCOMM serial port. Linux lists RFCOMM serial ports already configured by the operating system. macOS lists available serial devices as candidates because its serial-port API does not identify Bluetooth ports; choose the Bluetooth serial device after pairing it in macOS settings. Pair/connect the adapter and create or enable its serial port using the OS tools first. The app opens the selected port using the same serial transport as USB. Bluetooth LE GATT is not implemented.
- **ECU Wi-Fi:** join the ECU adapter's Wi-Fi network using your OS, then use Wi-Fi / TCP. The legacy app contains a default of `192.168.2.6:80`; verify this for the ECU adapter in use.

Opening a serial or TCP transport verifies only that the current OS can open the link. The map read/write workflow then uses the legacy protocol described below.

## Live telemetry

While a hardware transport is open, the app requests the legacy status command `4605` and parses `A603` packets. It displays TPS, RPM, battery voltage, engine temperature, AFR raw value, MAP scaled by 10, intake air temperature scaled by 10, and pump/injector current scaled by 1000. The legacy source does not document a physical unit for MAP or AFR in this packet, so those values are labeled as scaled/raw. Live telemetry has not yet been compared with a physical ECU.

## Map read and write

From a map workspace, choose the map ID and use **Read ECU map + calibration**. The backend serializes the legacy `REQ_PARAM` (current and factory calibration), `REQ_MAP`, and CRC requests. It checks binary block lengths, decodes packed little-endian arrays, and compares the ECU's calibration/map CRCs. Results include base fuel, fuel correction, injection timing, ignition timing, correction TB, and the 16-point start-fuel/warm-up arrays. Axis labels and engineering-unit scaling remain model-specific and are shown as raw indexes/values. A CRC mismatch marks the read unverified and disables editing and writing.

After editing a CRC-verified read, **Write map to ECU** sends the packed five-table `#B2#` map frame used by the legacy MapOnly flow, requests CRC, and reports success only when the ECU returns the expected calibration and newly calculated map CRCs. The app invalidates its write authorization when a transfer starts or verification fails; read the map again before another attempt. The action requires a confirmation and is map-only.

The Settings workspace can write the legacy `cal_t.Ecu.RpmLimit` field from a fresh CRC-verified calibration read. It preserves the rest of the 1012-byte calibration block, sends the legacy `#B1#` frame, and requires the returned calibration and map CRCs to match. Other calibration and settings writes are not implemented. Both hardware write paths still need physical ECU verification; use a recoverable setup and compare with the legacy app before relying on them.

This read path is based on the provided legacy source but still needs a real Bluetooth/ECU comparison before it can be treated as verified for a particular firmware. The default map ID is 1, matching the legacy older-firmware call site; choose the ID used in the legacy app for your ECU.

## Data logger CSV playback

The Data logger workspace imports local CSV files with `RPM` (or `Engine Speed`) and `Throttle` (or `TPS`) columns. An optional `Time`, `Elapsed Time`, or `Timestamp` column sets playback timing; without it, samples use one-second spacing. Imported sessions and their samples are stored in this browser profile for local playback. Imported sessions can be exported or removed. Proprietary JLG parsing and ECU logger downloads are not implemented.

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
