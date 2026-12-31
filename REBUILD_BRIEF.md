# Juken ECU app rebuild brief

## Goal

Rebuild the existing Juken 5 ECU desktop application as a modern Rust application with a React and TypeScript interface. The current workspace contains the C# application source, not an APK. This brief records what the source reveals and what must be confirmed on real ECU hardware.

## Recommendation

Use **Tauri 2 + Rust + React + TypeScript** for a Windows-first desktop app. Keep the ECU protocol and all device I/O in Rust. Use React for screens, grids, charts, dialogs, and user interaction. Add other desktop operating systems only after the Windows ECU workflow is verified.

Candidate libraries (confirm current compatibility and maintenance before locking versions):

| Need | Starting choice | Notes |
|---|---|---|
| Desktop shell | Tauri 2 | Small native shell; Rust commands form a clear boundary to the UI. |
| Frontend | React + TypeScript + Vite | Familiar component ecosystem and fast UI iteration. |
| Serial | Rust `serialport` crate | Verify driver and device behavior on the actual adapter/OS. |
| TCP/Wi-Fi | Rust `tokio` networking or standard async networking | Match the ECU's actual TCP behavior and message framing. |
| UI state | Zustand or React context initially | Keep connection and editor state explicit; avoid a heavy framework until needed. |
| Tables/maps | React grid component or custom grid | Prototype cell editing, selection, copy/paste, and large map responsiveness. |
| Charts | ECharts or Plotly React | Validate live refresh rate, interactions, and license before selection. |
| Local data | JSON/TOML for settings; preserve existing map/log formats | Do not silently convert user files during the first port. |

Avoid a Node/Electron process unless a required device library forces it. Tauri's Rust backend is the natural home for serial/TCP access and protocol processing.

## What the source tells us

The project is a Windows desktop app targeting .NET Framework 4.6.1. It mixes Windows Forms and WPF. The main window is an exceptionally large `Form1.cs`, while communication and protocol code already exist in separate folders. The source references external DLLs from a local Juken installation, so a clean build may require replacing or obtaining those dependencies.

### Visible feature areas

- Connect to the ECU over serial or Wi-Fi/TCP.
- Read and write fuel and ignition maps, calibration, patterns, and ECU settings.
- Live ECU data and automatic/smart mapping workflows.
- Data logger status, logger download, saved logs, and playback/analysis.
- Virtual dyno and graphing.
- Settings and controls including limiter, TCS, auto-protect, fan, reset, and other ECU parameters.
- Remote map transfer features appear in the source and should be confirmed as in-scope.

These are source-derived feature areas, not a promise that every operation works on every ECU model.

### Existing code landmarks

| Area | Current source |
|---|---|
| App entry point | `Juken_5/Program.cs` |
| Legacy project and dependencies | `Juken_5.csproj` |
| Main UI | `Juken_5/Form1.cs` |
| Protocol command IDs | `Juken_5.Protocol/CommandList.cs` |
| Protocol request sequencing | `Juken_5.Protocol/JukenCommProtocol.cs` |
| Data structures and binary serialization | `Juken_5.Protocol/JukenDataStructure.cs` |
| CRC and map transfer logic | `Juken_5.Protocol/JukenDataManagement.cs` |
| Bulk communication orchestration | `Juken_5.Protocol/CommManagement.cs` |
| Serial/TCP connection orchestration | `Juken_5/SerialCommHandler.cs` |
| Wi-Fi/TCP client | `Juken_5/WifiCommHandler.cs` |
| Logger UI | `Juken_5.NewLogger/UserLoggerNew.xaml` and related C# files |
| Mapping | `Juken_5/AutoMapping.cs` |
| Virtual dyno | `Juken_5/VirDyno.cs` |

### Protocol details visible in source

- Commands use numeric IDs, with separate read, write, reply, bulk, and test command groups.
- Map preparation queues requests for core/map indexes. The source has map, calibration, logging, and pattern structures.
- The TCP client defaults to `192.168.2.6:80`, but this must be confirmed for each supported ECU/device setup.
- The CRC implementation is named `ComputeSTM32Checksum`; preserve exact behavior and validate against known ECU/file examples.
- The legacy code has serial reconnection, timeouts, bulk-transfer handling, and message framing. Porting only the command constants is not enough: timing, ordering, framing, retries, and cancellation also matter.

Treat this as a starting protocol inventory, not a complete protocol specification. Do not send experimental writes to a real ECU.

## Proposed architecture

```mermaid
flowchart LR
  U[User] --> UI[React + TypeScript UI]
  UI <-->|Typed Tauri commands and events| API[Tauri command boundary]
  API --> APP[Application services]
  APP --> SESSION[ECU session coordinator]
  SESSION --> PROTO[Protocol codec and command model]
  SESSION --> TRANSPORT[Transport interface]
  TRANSPORT --> SERIAL[Serial transport]
  TRANSPORT --> TCP[Wi-Fi / TCP transport]
  PROTO --> MODELS[Map, calibration, live data, logger models]
  APP --> FILES[File and settings services]
  APP --> CHARTS[Log and dyno analysis]
  SERIAL --> ECU[ECU]
  TCP --> ECU
```

### Rust responsibilities

- Own serial/TCP connections, reconnect policy, message framing, and timeouts.
- Encode/decode commands and validate response IDs, lengths, checksums, and transfer completion.
- Model ECU data and map files with explicit byte order, sizes, and range checks.
- Serialize ECU operations through one session coordinator so commands cannot interleave accidentally.
- Emit typed progress, live-data, and connection events to the UI.
- Keep raw diagnostic traces available for troubleshooting, with sensitive/user data handled intentionally.

### React responsibilities

- Connection screen and connection status.
- Map editor with axis labels, cell editing, selection, undo/redo, and file operations.
- Live data gauges and charts.
- Logger list, download progress, playback, and export.
- Settings and confirmation screens for ECU-changing operations.
- Surface backend errors clearly; do not implement ECU protocol logic in JavaScript.

## Build order

```mermaid
flowchart TD
  A[Inventory source, assets, models, and file formats] --> B[Write protocol notes and capture known-good examples]
  B --> C[Create Tauri shell and typed Rust/UI boundary]
  C --> D[Implement transport interface and connection diagnostics]
  D --> E[Port codec, framing, CRC, and map parsing]
  E --> F[Read-only ECU connection and map read]
  F --> G[Compare bytes and displayed values with legacy app]
  G --> H[Map editor and local file open/save]
  H --> I[Carefully verified ECU map write]
  I --> J[Live data and logger download/playback]
  J --> K[Auto mapping, dyno, remaining settings, packaging]
```

### Recommended first milestone

Build a small vertical slice that can:

1. Open a serial or TCP connection (choose the actual available route first).
2. Show connection state and a readable communication log.
3. Request one known map from the ECU.
4. Validate the response and checksum where applicable.
5. Display the map and save a local copy without changing the ECU.

This tests the riskiest assumptions before spending time recreating every screen. Add write operations only after read results match the existing app and known-good examples.

## Information and access needed

### Essential to build and verify

- **Target OS and device:** Windows version, ECU models/firmware, cable/USB adapter model, or Wi-Fi adapter details.
- **Hardware access:** An ECU and connection adapter available for repeated read-only testing. For write verification, use an ECU/map setup that can safely be restored.
- **Known-good examples:** Existing map and logger files, expected map screenshots/values, and any ECU communication logs or protocol documentation you are allowed to use.
- **Feature scope:** Must-have features for v1 and features that can wait. Confirm whether remote transfer, automatic tuning, virtual dyno, and all settings are required.
- **Product behavior:** Language/localization requirements, preferred units, default save locations, and whether the new app must open old files unchanged.

### Useful but not blocking at the start

- Screenshots or short recordings of important legacy workflows.
- ECU model/firmware compatibility matrix.
- Known error cases and recovery steps (disconnect during transfer, invalid CRC, ECU busy, etc.).
- Existing installer/updater behavior and branding assets.

## Verification plan

- Compare protocol bytes and parsed values against existing code and known-good captures.
- Use a fake transport for deterministic connection, timeout, malformed-response, and cancellation scenarios.
- Test real hardware with read-only commands first and compare the same ECU operation against the old app.
- Verify map save/reopen round trips byte-for-byte where the format permits.
- Test interrupted transfers and reconnects before allowing writes.
- Verify every write command's payload and target selection before enabling it in the UI.

## Main risks and unknowns

1. **Protocol incompleteness:** Some semantics may be implicit in legacy event handlers or hidden in vendor DLLs.
2. **Hardware variability:** Serial drivers, baud rates, Wi-Fi settings, and ECU firmware may differ by model.
3. **Legacy behavior drift:** The UI may contain model-specific workarounds or unit conversions not obvious from command names.
4. **Large rewrite surface:** The current main form is very large; feature parity will take staged work.
5. **Third-party replacements:** Old chart, Wi-Fi, and updater dependencies may not have direct Rust equivalents.
6. **Write correctness:** A parser or layout mismatch can make a map write harmful. Read/compare first, then validate writes conservatively.

## Decisions to record before implementation

- Confirm Windows-only for v1 or set cross-platform support as a requirement.
- Pick the ECU model/firmware that defines the first supported workflow.
- Pick serial or Wi-Fi/TCP for the first vertical slice.
- Select the first features for v1 (recommended: connect, read map, inspect/edit locally, open/save file; ECU writes follow after verification).
- Decide whether the new app needs full parity or a smaller first release.

## Practical next step

Start by creating the Tauri project skeleton and a protocol inventory from `Juken_5.Protocol`. Before implementing an ECU write, map each legacy command to its payload shape, expected reply, timing/timeout, and validation rule, then verify those details against a known-good device or capture.
