use std::{
    io::{ErrorKind, Read, Write},
    net::{TcpStream, ToSocketAddrs},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

enum ActiveLink {
    Serial(Box<dyn serialport::SerialPort>),
    Tcp(TcpStream),
}

#[derive(Default)]
struct EcuSession {
    link: Arc<Mutex<Option<ActiveLink>>>,
    verified_map: Arc<Mutex<Option<VerifiedMap>>>,
}

#[derive(Clone)]
struct VerifiedMap {
    core: u8,
    calibration_crc: u32,
    map_crc: u32,
    calibration: Vec<u8>,
}

#[derive(serde::Deserialize)]
struct EcuMapWrite {
    core: u8,
    #[serde(rename = "sourceMapCrc")]
    source_map_crc: u32,
    fuel_base: Vec<i16>,
    injection_timing: Vec<u16>,
    ignition_timing: Vec<u16>,
    fuel_correction: Vec<i8>,
    fuel_correction_tb: Vec<i8>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct EcuMapWriteResult {
    core: u8,
    calibration_crc: u32,
    map_crc: u32,
    verified: bool,
}

#[derive(serde::Deserialize)]
struct EcuRpmLimitWrite {
    core: u8,
    #[serde(rename = "sourceCalibrationCrc")]
    source_calibration_crc: u32,
    rpm_limit: u16,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct EcuRpmLimitWriteResult {
    core: u8,
    calibration_crc: u32,
    map_crc: u32,
    rpm_limit: u16,
    verified: bool,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct LiveTelemetry {
    core: u8,
    rpm: f64,
    throttle: f64,
    temperature: f64,
    voltage: f64,
    afr_raw: f64,
    map_pressure_scaled: f64,
    intake_air_temperature: f64,
    fuel_pump_current_a: f64,
    injector_current_a: f64,
}

#[derive(serde::Serialize)]
struct PortInfo {
    name: String,
    description: Option<String>,
}

#[derive(serde::Serialize)]
struct BluetoothDeviceInfo {
    name: String,
    address: String,
    paired: bool,
    connected: bool,
    com_ports: Vec<String>,
    port_based: bool,
}

#[cfg(windows)]
fn bluetooth_com_ports(address: &str) -> Vec<String> {
    use winreg::{RegKey, enums::HKEY_LOCAL_MACHINE};

    let Ok(machine) =
        RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey("SYSTEM\\CurrentControlSet\\Enum\\BTHENUM")
    else {
        return Vec::new();
    };
    let address = address.replace(':', "").to_ascii_uppercase();
    let serial_profile = "{00001101-0000-1000-8000-00805F9B34FB}";
    let mut ports = Vec::new();
    for service_name in machine.enum_keys().flatten() {
        if !service_name.to_ascii_uppercase().contains(serial_profile) {
            continue;
        }
        let Ok(service) = machine.open_subkey(&service_name) else {
            continue;
        };
        for instance_name in service.enum_keys().flatten() {
            if !instance_name.to_ascii_uppercase().contains(&address) {
                continue;
            }
            let Ok(parameters) = service.open_subkey(format!("{instance_name}\\Device Parameters"))
            else {
                continue;
            };
            if let Ok(port_name) = parameters.get_value::<String, _>("PortName") {
                if port_name.to_ascii_uppercase().starts_with("COM") {
                    ports.push(port_name);
                }
            }
        }
    }
    ports.sort_by_key(|port| port.to_ascii_uppercase());
    ports.dedup_by(|left, right| left.eq_ignore_ascii_case(right));
    ports
}

#[cfg(windows)]
fn scan_bluetooth_devices() -> Result<Vec<BluetoothDeviceInfo>, String> {
    use windows_sys::Win32::{
        Devices::Bluetooth::{
            BLUETOOTH_DEVICE_INFO, BLUETOOTH_DEVICE_SEARCH_PARAMS, BluetoothFindDeviceClose,
            BluetoothFindFirstDevice, BluetoothFindNextDevice,
        },
        Foundation::{ERROR_NO_MORE_ITEMS, GetLastError},
    };

    let mut search = BLUETOOTH_DEVICE_SEARCH_PARAMS::default();
    search.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_SEARCH_PARAMS>() as u32;
    search.fReturnAuthenticated = 1;
    search.fReturnRemembered = 1;
    search.fReturnUnknown = 1;
    search.fReturnConnected = 1;
    search.fIssueInquiry = 1;
    search.cTimeoutMultiplier = 4;
    search.hRadio = std::ptr::null_mut();

    let mut device = BLUETOOTH_DEVICE_INFO::default();
    device.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32;
    let handle = unsafe { BluetoothFindFirstDevice(&search, &mut device) };
    if handle.is_null() {
        let error = unsafe { GetLastError() };
        return if error == ERROR_NO_MORE_ITEMS {
            Ok(Vec::new())
        } else {
            Err(format!(
                "Bluetooth scan could not start (Windows error {error}). Check that Bluetooth is enabled."
            ))
        };
    }

    struct FindHandle(windows_sys::Win32::Devices::Bluetooth::HBLUETOOTH_DEVICE_FIND);
    impl Drop for FindHandle {
        fn drop(&mut self) {
            unsafe {
                BluetoothFindDeviceClose(self.0);
            }
        }
    }
    let _handle_guard = FindHandle(handle);
    let mut devices = Vec::new();
    loop {
        let name_end = device
            .szName
            .iter()
            .position(|value| *value == 0)
            .unwrap_or(device.szName.len());
        let name = String::from_utf16_lossy(&device.szName[..name_end]);
        let address_value = unsafe { device.Address.Anonymous.ullLong } & 0x0000_FFFF_FFFF_FFFF;
        let address = format!("{address_value:012X}");
        devices.push(BluetoothDeviceInfo {
            name: if name.is_empty() {
                "Unnamed Bluetooth device".into()
            } else {
                name
            },
            com_ports: bluetooth_com_ports(&address),
            address,
            paired: device.fRemembered != 0 || device.fAuthenticated != 0,
            connected: device.fConnected != 0,
            port_based: false,
        });
        device = BLUETOOTH_DEVICE_INFO::default();
        device.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32;
        if unsafe { BluetoothFindNextDevice(handle, &mut device) } == 0 {
            break;
        }
    }
    devices.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(devices)
}

#[cfg(not(windows))]
fn scan_bluetooth_devices() -> Result<Vec<BluetoothDeviceInfo>, String> {
    let mut devices = serialport::available_ports()
        .map_err(|error| format!("Could not list Bluetooth serial ports: {error}"))?
        .into_iter()
        .filter(|port| {
            matches!(&port.port_type, serialport::SerialPortType::BluetoothPort)
                || cfg!(target_os = "macos")
        })
        .map(|port| BluetoothDeviceInfo {
            name: port.port_name.clone(),
            address: port.port_name.clone(),
            paired: true,
            connected: false,
            com_ports: vec![port.port_name],
            port_based: true,
        })
        .collect::<Vec<_>>();
    devices.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(devices)
}

const CAL_SIZE: usize = 1012;
const MAP_CELLS: usize = 1281;
const MAP_SIZE: usize = MAP_CELLS * (2 + 2 + 2 + 1 + 1);
const BULK_END: &[u8] = b"*eE*\r\n";
// Legacy cal_t is Pack=1: the ecu_pt field starts at byte 578 and RpmLimit
// is its third u16 field, at byte 582.
const RPM_LIMIT_OFFSET: usize = 582;

#[derive(serde::Serialize)]
struct EcuMapRead {
    core: u8,
    rows: usize,
    columns: usize,
    fuel_base: Vec<i16>,
    injection_timing: Vec<u16>,
    ignition_timing: Vec<u16>,
    fuel_correction: Vec<i8>,
    fuel_correction_tb: Vec<i8>,
    fuel_start: Vec<u16>,
    warmup_fuel: Vec<i16>,
    warmup_spark: Vec<i16>,
    warmup_axis: Vec<i16>,
    rpm_limit: u16,
    current_calibration_crc: u32,
    map_crc: u32,
    crc_valid: bool,
    #[serde(skip)]
    calibration: Vec<u8>,
}

fn write_link(link: &mut ActiveLink, data: &[u8]) -> Result<(), String> {
    match link {
        ActiveLink::Serial(port) => port.write_all(data).map_err(|e| e.to_string()),
        ActiveLink::Tcp(stream) => stream.write_all(data).map_err(|e| e.to_string()),
    }
}

fn read_link(link: &mut ActiveLink, buffer: &mut [u8]) -> Result<usize, std::io::Error> {
    match link {
        ActiveLink::Serial(port) => port.read(buffer),
        ActiveLink::Tcp(stream) => stream.read(buffer),
    }
}

fn find_bytes(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack
        .windows(needle.len())
        .position(|window| window == needle)
}

fn read_bulk(
    link: &mut ActiveLink,
    command: u16,
    parameter: &str,
    begin: &[u8],
    expected: usize,
) -> Result<Vec<u8>, String> {
    // Legacy requests are uppercase hexadecimal command IDs followed by an optional parameter and CRLF.
    let request = if parameter.is_empty() {
        format!("{command:X}\r\n")
    } else {
        format!("{command:X};{parameter}\r\n")
    };
    std::thread::sleep(Duration::from_millis(250));
    write_link(link, request.as_bytes())
        .map_err(|e| format!("Could not send read request: {e}"))?;
    let deadline = Instant::now() + Duration::from_secs(20);
    let mut received = Vec::with_capacity(expected + begin.len() + BULK_END.len());
    let mut chunk = [0u8; 4096];
    loop {
        if Instant::now() >= deadline {
            return Err(format!(
                "Timed out waiting for bulk response to {command:X};{parameter}"
            ));
        }
        match read_link(link, &mut chunk) {
            Ok(0) => return Err("Connection closed while reading ECU response".into()),
            Ok(count) => {
                received.extend_from_slice(&chunk[..count]);
                if let (Some(start), Some(end)) = (
                    find_bytes(&received, begin),
                    find_bytes(&received, BULK_END),
                ) {
                    let body_start = start + begin.len();
                    if end < body_start {
                        return Err("Malformed ECU bulk frame: terminator preceded payload".into());
                    }
                    let body = &received[body_start..end];
                    if body.len() != expected {
                        return Err(format!(
                            "ECU returned {} bytes; expected {expected}",
                            body.len()
                        ));
                    }
                    return Ok(body.to_vec());
                }
                if received.len() > expected + begin.len() + BULK_END.len() + 256 {
                    return Err("ECU bulk response exceeded the expected frame size".into());
                }
            }
            Err(error)
                if error.kind() == ErrorKind::TimedOut || error.kind() == ErrorKind::WouldBlock =>
            {
                continue;
            }
            Err(error) => return Err(format!("Could not read ECU response: {error}")),
        }
    }
}

fn read_crc_reply(link: &mut ActiveLink) -> Result<(u32, u32), String> {
    write_link(link, b"1500\r\n").map_err(|e| format!("Could not request ECU checksums: {e}"))?;
    let deadline = Instant::now() + Duration::from_secs(5);
    let mut pending = Vec::new();
    let mut chunk = [0u8; 256];
    while Instant::now() < deadline {
        match read_link(link, &mut chunk) {
            Ok(0) => return Err("Connection closed while waiting for ECU checksums".into()),
            Ok(count) => {
                pending.extend_from_slice(&chunk[..count]);
                if let Some(reply) = take_crc_reply(&mut pending)? {
                    return Ok(reply);
                }
            }
            Err(error)
                if error.kind() == ErrorKind::TimedOut || error.kind() == ErrorKind::WouldBlock =>
            {
                continue;
            }
            Err(error) => return Err(format!("Could not read ECU checksum reply: {error}")),
        }
    }
    Err("Timed out waiting for ECU checksum reply".into())
}

fn parse_crc_line(line: &[u8]) -> Result<Option<(u32, u32)>, String> {
    let text = String::from_utf8_lossy(line);
    let fields: Vec<_> = text.trim().split(';').collect();
    if !fields
        .first()
        .is_some_and(|id| id.eq_ignore_ascii_case("9500"))
    {
        return Ok(None);
    }
    if fields.len() != 3 {
        return Err("Malformed ECU checksum reply".into());
    }
    let cal = u32::from_str_radix(fields[1].trim(), 16)
        .map_err(|_| "Invalid calibration CRC from ECU".to_string())?;
    let map = u32::from_str_radix(fields[2].trim(), 16)
        .map_err(|_| "Invalid map CRC from ECU".to_string())?;
    Ok(Some((cal, map)))
}

fn take_crc_reply(pending: &mut Vec<u8>) -> Result<Option<(u32, u32)>, String> {
    while let Some(newline) = pending.iter().position(|byte| *byte == b'\n') {
        let line: Vec<_> = pending.drain(..=newline).collect();
        if let Some(reply) = parse_crc_line(&line)? {
            return Ok(Some(reply));
        }
    }
    Ok(None)
}

fn parse_a603_line(line: &[u8]) -> Result<Option<LiveTelemetry>, String> {
    let text = String::from_utf8_lossy(line);
    let fields: Vec<_> = text.trim().split(';').collect();
    if !fields.first().is_some_and(|id| id.eq_ignore_ascii_case("A603")) {
        return Ok(None);
    }
    if fields.len() < 11 {
        return Err(format!("Malformed A603 telemetry packet: {} fields", fields.len()));
    }
    let value = |index: usize, label: &str| -> Result<f64, String> {
        fields[index]
            .trim()
            .parse::<f64>()
            .ok()
            .filter(|number| number.is_finite())
            .ok_or_else(|| format!("Invalid {label} in A603 telemetry packet"))
    };
    let core_value = value(3, "map ID")?;
    if core_value.fract() != 0.0 || !(1.0..=2.0).contains(&core_value) {
        return Err("A603 telemetry reported an unsupported map ID".into());
    }
    Ok(Some(LiveTelemetry {
        core: core_value as u8,
        throttle: value(1, "TPS")?,
        voltage: value(2, "battery voltage")?,
        rpm: value(4, "RPM")?,
        temperature: value(5, "engine temperature")? / 10.0,
        afr_raw: value(6, "AFR")?,
        map_pressure_scaled: value(7, "MAP")? / 10.0,
        intake_air_temperature: value(8, "IAT")? / 10.0,
        fuel_pump_current_a: value(9, "fuel pump current")? / 1000.0,
        injector_current_a: value(10, "injector current")? / 1000.0,
    }))
}

fn take_a603_packet(pending: &mut Vec<u8>) -> Result<Option<LiveTelemetry>, String> {
    while let Some(newline) = pending.iter().position(|byte| *byte == b'\n') {
        let line: Vec<_> = pending.drain(..=newline).collect();
        if let Some(telemetry) = parse_a603_line(&line)? {
            return Ok(Some(telemetry));
        }
    }
    Ok(None)
}

fn validate_core(core: u8) -> Result<(), String> {
    if (1..=2).contains(&core) {
        Ok(())
    } else {
        Err("The legacy Juken app supports map IDs 1 and 2.".into())
    }
}

fn set_rpm_limit(calibration: &mut [u8], rpm_limit: u16) -> Result<(), String> {
    let field = calibration
        .get_mut(RPM_LIMIT_OFFSET..RPM_LIMIT_OFFSET + 2)
        .ok_or_else(|| "Calibration block is too short to contain the RPM limit.".to_string())?;
    field.copy_from_slice(&rpm_limit.to_le_bytes());
    Ok(())
}

fn stm32_crc(bytes: &[u8]) -> Result<u32, String> {
    if bytes.len() % 4 != 0 {
        return Err("ECU data length is not a multiple of four bytes".into());
    }
    let mut crc = u32::MAX;
    for word in bytes.chunks_exact(4) {
        crc ^= u32::from_le_bytes([word[0], word[1], word[2], word[3]]);
        for _ in 0..32 {
            crc = if crc & 0x8000_0000 == 0 {
                crc << 1
            } else {
                (crc << 1) ^ 0x04C1_1DB7
            };
        }
    }
    Ok(crc)
}

fn u16_array(data: &[u8], start: usize, count: usize) -> Result<Vec<u16>, String> {
    (0..count)
        .map(|i| {
            let at = start + i * 2;
            let value = data
                .get(at..at + 2)
                .ok_or_else(|| "Calibration block ended inside a 16-bit value".to_string())?;
            Ok(u16::from_le_bytes([value[0], value[1]]))
        })
        .collect()
}

fn i16_array(data: &[u8], start: usize, count: usize) -> Result<Vec<i16>, String> {
    u16_array(data, start, count).map(|items| items.into_iter().map(|v| v as i16).collect())
}

fn u16_map(data: &[u8], start: usize) -> Result<Vec<u16>, String> {
    u16_array(data, start, MAP_CELLS)
}

fn i16_map(data: &[u8], start: usize) -> Result<Vec<i16>, String> {
    i16_array(data, start, MAP_CELLS)
}

fn i8_map(data: &[u8], start: usize) -> Result<Vec<i8>, String> {
    data.get(start..start + MAP_CELLS)
        .ok_or_else(|| "Map block ended inside an 8-bit array".to_string())
        .map(|bytes| bytes.iter().map(|v| *v as i8).collect())
}

fn read_map(link: &mut ActiveLink, core: u8) -> Result<EcuMapRead, String> {
    validate_core(core)?;
    let calibration = read_bulk(link, 5377, "0", b"#B1#", CAL_SIZE)?;
    // The legacy workflow also reads the factory calibration block before requesting the selected core map.
    let _factory_calibration = read_bulk(link, 5377, "1", b"#B1#", CAL_SIZE)?;
    let map = read_bulk(link, 5378, &core.to_string(), b"#B2#", MAP_SIZE)?;
    let (ecu_cal_crc, ecu_map_crc) = read_crc_reply(link)?;
    let local_cal_crc = stm32_crc(&calibration)?;
    let local_map_crc = stm32_crc(&map)?;
    Ok(EcuMapRead {
        core,
        rows: 21,
        columns: 61,
        fuel_base: i16_map(&map, 0)?,
        injection_timing: u16_map(&map, MAP_CELLS * 2)?,
        ignition_timing: u16_map(&map, MAP_CELLS * 4)?,
        fuel_correction: i8_map(&map, MAP_CELLS * 6)?,
        fuel_correction_tb: i8_map(&map, MAP_CELLS * 7)?,
        // cal_t stores EcuInitCode first, then three arrays of 16 elements each.
        fuel_start: u16_array(&calibration, 4, 16)?,
        warmup_fuel: i16_array(&calibration, 4 + 16 * 2, 16)?,
        warmup_spark: i16_array(&calibration, 4 + 16 * 4, 16)?,
        warmup_axis: i16_array(&calibration, 4 + 16 * 6, 16)?,
        rpm_limit: u16_array(&calibration, RPM_LIMIT_OFFSET, 1)?[0],
        current_calibration_crc: local_cal_crc,
        map_crc: local_map_crc,
        crc_valid: ecu_cal_crc == local_cal_crc && ecu_map_crc == local_map_crc,
        calibration,
    })
}

fn encode_map(draft: &EcuMapWrite) -> Result<Vec<u8>, String> {
    let lengths = [
        draft.fuel_base.len(),
        draft.injection_timing.len(),
        draft.ignition_timing.len(),
        draft.fuel_correction.len(),
        draft.fuel_correction_tb.len(),
    ];
    if lengths.iter().any(|length| *length != MAP_CELLS) {
        return Err(format!(
            "Each map table must contain exactly {MAP_CELLS} values."
        ));
    }

    let mut bytes = Vec::with_capacity(MAP_SIZE);
    for value in &draft.fuel_base {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    for value in &draft.injection_timing {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    for value in &draft.ignition_timing {
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    bytes.extend(draft.fuel_correction.iter().map(|value| *value as u8));
    bytes.extend(draft.fuel_correction_tb.iter().map(|value| *value as u8));
    if bytes.len() != MAP_SIZE {
        return Err("Encoded map did not match the legacy map size.".into());
    }
    Ok(bytes)
}

#[tauri::command]
async fn write_ecu_map(
    session: tauri::State<'_, EcuSession>,
    draft: EcuMapWrite,
) -> Result<EcuMapWriteResult, String> {
    validate_core(draft.core)?;
    let map_bytes = encode_map(&draft)?;
    let expected_map_crc = stm32_crc(&map_bytes)?;
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = link
            .lock()
            .map_err(|_| "Session lock failed".to_string())?;
        let active_link = slot
            .as_mut()
            .ok_or_else(|| "Connect to an ECU transport first".to_string())?;

        let baseline = {
            let mut verified = verified_map
                .lock()
                .map_err(|_| "Map verification state lock failed".to_string())?;
            let baseline = verified.as_ref().cloned().ok_or_else(|| {
                "Read a map and verify its CRC before writing any map data.".to_string()
            })?;
            if baseline.core != draft.core || baseline.map_crc != draft.source_map_crc {
                return Err("The draft does not match the latest CRC-verified map read. Read the target map again.".into());
            }
            *verified = None;
            baseline
        };

        let mut frame = Vec::with_capacity(4 + map_bytes.len() + BULK_END.len());
        frame.extend_from_slice(b"#B2#");
        frame.extend_from_slice(&map_bytes);
        frame.extend_from_slice(BULK_END);
        write_link(active_link, &frame)
            .map_err(|error| format!("Could not send map payload: {error}"))?;
        std::thread::sleep(Duration::from_millis(250));

        // The legacy SendMap flow requests CRC after the complete #B2# map frame.
        let (calibration_crc, map_crc) = read_crc_reply(active_link)?;
        if calibration_crc != baseline.calibration_crc {
            return Err("ECU calibration CRC changed during map write; read the ECU again before continuing.".into());
        }
        if map_crc != expected_map_crc {
            return Err(format!(
                "ECU map CRC did not match the written payload (ECU {map_crc:08X}, expected {expected_map_crc:08X}). Read the ECU again before another write."
            ));
        }

        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = Some(VerifiedMap {
            core: draft.core,
            calibration_crc,
            map_crc,
            calibration: baseline.calibration,
        });
        Ok(EcuMapWriteResult {
            core: draft.core,
            calibration_crc,
            map_crc,
            verified: true,
        })
    })
    .await
    .map_err(|error| format!("ECU map write worker failed: {error}"))?
}

#[tauri::command]
async fn write_ecu_rpm_limit(
    session: tauri::State<'_, EcuSession>,
    draft: EcuRpmLimitWrite,
) -> Result<EcuRpmLimitWriteResult, String> {
    validate_core(draft.core)?;
    if !(1_000..=16_000).contains(&draft.rpm_limit) {
        return Err("RPM limit must be between 1,000 and 16,000 RPM.".into());
    }
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = link.lock().map_err(|_| "Session lock failed".to_string())?;
        let active_link = slot
            .as_mut()
            .ok_or_else(|| "Connect to an ECU transport first".to_string())?;
        let baseline = {
            let mut verified = verified_map
                .lock()
                .map_err(|_| "Map verification state lock failed".to_string())?;
            let baseline = verified.as_ref().cloned().ok_or_else(|| {
                "Read and CRC-verify the ECU calibration before changing the RPM limit.".to_string()
            })?;
            if baseline.core != draft.core || baseline.calibration_crc != draft.source_calibration_crc {
                return Err("The calibration does not match the latest verified ECU read. Read it again before changing the RPM limit.".into());
            }
            *verified = None;
            baseline
        };

        let mut calibration = baseline.calibration.clone();
        set_rpm_limit(&mut calibration, draft.rpm_limit)?;
        let expected_calibration_crc = stm32_crc(&calibration)?;
        let mut frame = Vec::with_capacity(4 + calibration.len() + BULK_END.len());
        frame.extend_from_slice(b"#B1#");
        frame.extend_from_slice(&calibration);
        frame.extend_from_slice(BULK_END);
        write_link(active_link, &frame)
            .map_err(|error| format!("Could not send calibration payload: {error}"))?;
        std::thread::sleep(Duration::from_millis(250));

        let (calibration_crc, map_crc) = read_crc_reply(active_link)?;
        if calibration_crc != expected_calibration_crc || map_crc != baseline.map_crc {
            return Err(format!(
                "ECU did not verify the RPM limit write (calibration ECU {calibration_crc:08X}, expected {expected_calibration_crc:08X}; map ECU {map_crc:08X}, expected {:08X}). Read the ECU again before continuing.",
                baseline.map_crc
            ));
        }

        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = Some(VerifiedMap {
            core: draft.core,
            calibration_crc,
            map_crc,
            calibration,
        });
        Ok(EcuRpmLimitWriteResult {
            core: draft.core,
            calibration_crc,
            map_crc,
            rpm_limit: draft.rpm_limit,
            verified: true,
        })
    })
    .await
    .map_err(|error| format!("RPM limit write worker failed: {error}"))?
}

#[tauri::command]
async fn read_live_telemetry(
    session: tauri::State<'_, EcuSession>,
) -> Result<LiveTelemetry, String> {
    let link = Arc::clone(&session.link);
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = link.lock().map_err(|_| "Session lock failed".to_string())?;
        let active_link = slot
            .as_mut()
            .ok_or_else(|| "Connect to an ECU transport first".to_string())?;
        write_link(active_link, b"4605\r\n")
            .map_err(|error| format!("Could not request live ECU status: {error}"))?;
        let deadline = Instant::now() + Duration::from_secs(2);
        let mut pending = Vec::new();
        let mut chunk = [0u8; 512];
        while Instant::now() < deadline {
            match read_link(active_link, &mut chunk) {
                Ok(0) => return Err("Connection closed while waiting for live ECU telemetry".into()),
                Ok(count) => {
                    pending.extend_from_slice(&chunk[..count]);
                    if let Some(telemetry) = take_a603_packet(&mut pending)? {
                        return Ok(telemetry);
                    }
                    if pending.len() > 4096 {
                        return Err("Live ECU response exceeded the expected packet size".into());
                    }
                }
                Err(error)
                    if error.kind() == ErrorKind::TimedOut || error.kind() == ErrorKind::WouldBlock =>
                {
                    continue;
                }
                Err(error) => return Err(format!("Could not read live ECU telemetry: {error}")),
            }
        }
        Err("Timed out waiting for the legacy A603 live telemetry packet".into())
    })
    .await
    .map_err(|error| format!("Live telemetry worker failed: {error}"))?
}

#[tauri::command]
fn list_serial_ports() -> Result<Vec<PortInfo>, String> {
    serialport::available_ports()
        .map(|ports| {
            ports
                .into_iter()
                .map(|port| {
                    let description = match port.port_type {
                        serialport::SerialPortType::UsbPort(info) => {
                            Some(format!("USB serial · {:04X}:{:04X}", info.vid, info.pid))
                        }
                        serialport::SerialPortType::BluetoothPort => {
                            Some("Bluetooth serial (RFCOMM)".into())
                        }
                        serialport::SerialPortType::PciPort => Some("PCI serial".into()),
                        serialport::SerialPortType::Unknown => None,
                    };
                    PortInfo {
                        name: port.port_name,
                        description,
                    }
                })
                .collect()
        })
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn scan_bluetooth() -> Result<Vec<BluetoothDeviceInfo>, String> {
    tauri::async_runtime::spawn_blocking(scan_bluetooth_devices)
        .await
        .map_err(|error| format!("Bluetooth scan worker failed: {error}"))?
}

#[tauri::command]
async fn connect_serial(
    session: tauri::State<'_, EcuSession>,
    port: String,
    baud_rate: u32,
) -> Result<String, String> {
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let connection = serialport::new(&port, baud_rate)
            .timeout(Duration::from_millis(200))
            .open()
            .map_err(|error| format!("Could not open {port}: {error}"))?;
        let mut slot = link
            .lock()
            .map_err(|_| "Session lock failed".to_string())?;
        *slot = Some(ActiveLink::Serial(connection));
        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = None;
        Ok(format!(
            "Serial link opened on {port} at {baud_rate} baud. No ECU command sent."
        ))
    })
    .await
    .map_err(|error| format!("Serial connection worker failed: {error}"))?
}

#[tauri::command]
async fn connect_tcp(
    session: tauri::State<'_, EcuSession>,
    host: String,
    port: u16,
) -> Result<String, String> {
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let address = format!("{host}:{port}")
            .to_socket_addrs()
            .map_err(|error| error.to_string())?
            .next()
            .ok_or_else(|| "Host did not resolve to an address".to_string())?;
        let stream = TcpStream::connect_timeout(&address, Duration::from_secs(3))
            .map_err(|error| format!("Could not open TCP link to {address}: {error}"))?;
        stream
            .set_read_timeout(Some(Duration::from_millis(200)))
            .map_err(|error| error.to_string())?;
        let mut slot = link
            .lock()
            .map_err(|_| "Session lock failed".to_string())?;
        *slot = Some(ActiveLink::Tcp(stream));
        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = None;
        Ok(format!(
            "TCP link opened to {address}. No ECU command sent."
        ))
    })
    .await
    .map_err(|error| format!("TCP connection worker failed: {error}"))?
}

#[tauri::command]
async fn disconnect(session: tauri::State<'_, EcuSession>) -> Result<(), String> {
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = link
            .lock()
            .map_err(|_| "Session lock failed".to_string())?;
        *slot = None;
        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = None;
        Ok(())
    })
    .await
    .map_err(|error| format!("Disconnect worker failed: {error}"))?
}

#[tauri::command]
fn connection_status(session: tauri::State<'_, EcuSession>) -> Result<bool, String> {
    let slot = session
        .link
        .lock()
        .map_err(|_| "Session lock failed".to_string())?;
    Ok(match slot.as_ref() {
        Some(ActiveLink::Serial(link)) => {
            let _ = link.name();
            true
        }
        Some(ActiveLink::Tcp(link)) => {
            let _ = link.peer_addr();
            true
        }
        None => false,
    })
}

#[tauri::command]
async fn read_ecu_map(
    session: tauri::State<'_, EcuSession>,
    core: u8,
) -> Result<EcuMapRead, String> {
    validate_core(core)?;
    let link = Arc::clone(&session.link);
    let verified_map = Arc::clone(&session.verified_map);
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = link
            .lock()
            .map_err(|_| "Session lock failed".to_string())?;
        let link = slot
            .as_mut()
            .ok_or_else(|| "Connect to an ECU transport first".to_string())?;
        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = None;
        let result = read_map(link, core)?;
        *verified_map
            .lock()
            .map_err(|_| "Map verification state lock failed".to_string())? = result.crc_valid.then_some(VerifiedMap {
            core,
            calibration_crc: result.current_calibration_crc,
            map_crc: result.map_crc,
            calibration: result.calibration.clone(),
        });
        Ok(result)
    })
    .await
    .map_err(|error| format!("ECU read worker failed: {error}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(EcuSession::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            list_serial_ports,
            scan_bluetooth,
            connect_serial,
            connect_tcp,
            disconnect,
            connection_status,
            read_ecu_map,
            write_ecu_map,
            write_ecu_rpm_limit,
            read_live_telemetry
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_write() -> EcuMapWrite {
        EcuMapWrite {
            core: 3,
            source_map_crc: 0x1234_5678,
            fuel_base: vec![0x1234; MAP_CELLS],
            injection_timing: vec![0x2345; MAP_CELLS],
            ignition_timing: vec![0x3456; MAP_CELLS],
            fuel_correction: vec![-2; MAP_CELLS],
            fuel_correction_tb: vec![-3; MAP_CELLS],
        }
    }

    #[test]
    fn map_encoder_matches_legacy_packed_field_order() {
        let bytes = encode_map(&sample_write()).expect("map should encode");
        assert_eq!(bytes.len(), MAP_SIZE);
        assert_eq!(&bytes[0..2], &[0x34, 0x12]);
        assert_eq!(&bytes[MAP_CELLS * 2..MAP_CELLS * 2 + 2], &[0x45, 0x23]);
        assert_eq!(
            &bytes[MAP_CELLS * 4..MAP_CELLS * 4 + 2],
            &[0x56, 0x34]
        );
        assert_eq!(bytes[MAP_CELLS * 6], 0xFE);
        assert_eq!(bytes[MAP_CELLS * 7], 0xFD);
    }

    #[test]
    fn map_encoder_rejects_incomplete_tables() {
        let mut draft = sample_write();
        draft.fuel_correction.pop();
        assert!(encode_map(&draft).is_err());
    }

    #[test]
    fn crc_parser_ignores_other_lines_and_parses_legacy_reply() {
        assert_eq!(parse_crc_line(b"4605\r\n").unwrap(), None);
        assert_eq!(
            parse_crc_line(b"9500;1234ABCD;89ABCDEF\r\n").unwrap(),
            Some((0x1234_ABCD, 0x89AB_CDEF))
        );
    }

    #[test]
    fn crc_parser_keeps_incomplete_line_and_finds_reply_after_other_lines() {
        let mut pending = b"4605\r\n9500;1234ABCD;".to_vec();
        assert_eq!(take_crc_reply(&mut pending).unwrap(), None);
        pending.extend_from_slice(b"89ABCDEF\r\n");
        assert_eq!(
            take_crc_reply(&mut pending).unwrap(),
            Some((0x1234_ABCD, 0x89AB_CDEF))
        );
        assert!(pending.is_empty());
    }

    #[test]
    fn core_validation_matches_legacy_map_selection() {
        assert!(validate_core(1).is_ok());
        assert!(validate_core(2).is_ok());
        assert!(validate_core(0).is_err());
        assert!(validate_core(3).is_err());
    }

    #[test]
    fn rpm_limit_patch_changes_only_the_legacy_calibration_field() {
        let mut calibration = vec![0xA5; CAL_SIZE];
        set_rpm_limit(&mut calibration, 16_000).unwrap();
        assert_eq!(&calibration[RPM_LIMIT_OFFSET..RPM_LIMIT_OFFSET + 2], &16_000u16.to_le_bytes());
        assert!(calibration[..RPM_LIMIT_OFFSET].iter().all(|byte| *byte == 0xA5));
        assert!(calibration[RPM_LIMIT_OFFSET + 2..].iter().all(|byte| *byte == 0xA5));
        assert!(set_rpm_limit(&mut calibration[..RPM_LIMIT_OFFSET + 1], 12_000).is_err());
    }

    #[test]
    fn parses_legacy_a603_live_telemetry_and_scaling() {
        let packet = parse_a603_line(b"A603;35;13.8;2;4250;845;128;1012;273;850;1250\r\n")
            .unwrap()
            .unwrap();
        assert_eq!(packet.core, 2);
        assert_eq!(packet.throttle, 35.0);
        assert_eq!(packet.rpm, 4250.0);
        assert_eq!(packet.temperature, 84.5);
        assert_eq!(packet.map_pressure_scaled, 101.2);
        assert_eq!(packet.intake_air_temperature, 27.3);
        assert_eq!(packet.fuel_pump_current_a, 0.85);
        assert_eq!(packet.injector_current_a, 1.25);
    }
}
