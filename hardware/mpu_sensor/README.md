# MPU sensor: ESP32 + MPU6050, no wires, WiFi API

Two parts only: an **ESP32 DevKit V1 (30-pin)** and a **GY-521 (MPU6050)** board.
The GY-521 is soldered straight onto the ESP32's header pins. Two GPIOs power it
(it draws ~4 mA), so there are no jumper wires. The case is 55.5 × 32.5 × 17.5 mm.

## 1. Assemble (one row of 8 solder joints)

The GY-521's 8 holes slide onto 8 neighbouring pins in the ESP32's **left** row
(antenna at the top, top view): **D32 D33 D25 D26 D27 D14 D12 D13**.

```
 ESP32 top view, antenna up            GY-521 sits UNDER the ESP32,
                                       its body tucked between the pin rows
   EN  ●                 ● D23
   VP  ●                 ● D22         GY-521 pin -> ESP32 pin
   VN  ●                 ● TX0           VCC -> D32   (GPIO, driven HIGH)
  D34  ●                 ● RX0           GND -> D33   (GPIO, driven LOW)
  D35  ●                 ● D21           SCL -> D25
  D32  ◉ VCC             ● D19           SDA -> D26
  D33  ◉ GND             ● D18           XDA -> D27   (unused)
  D25  ◉ SCL             ● D5            XCL -> D14   (unused)
  D26  ◉ SDA             ● TX2           AD0 -> D12   (driven LOW: I2C addr 0x68)
  D27  ◉ XDA             ● RX2           INT -> D13   (unused)
  D14  ◉ XCL             ● D4
  D12  ◉ AD0             ● D2
  D13  ◉ INT             ● D15
  GND  ●                 ● GND
  VIN  ●                 ● 3V3
          [ USB ]
```

1. Slide the GY-521 onto the 8 pins from below, with its chips facing away from the ESP32
   and its body pointing toward the middle of the board. Push it up to the black pin spacer.
2. Check that the hole labelled **VCC** is on **D32**. If it ended up on D13, the reversed
   pin map at the top of the sketch works too.
3. Solder the 8 joints. The sensor's axes now line up with the board's.

## 2. Flash

1. Arduino IDE → Boards Manager → install **esp32 by Espressif** (2.x or 3.x).
2. Open `mpu_sensor/mpu_sensor.ino`. Optionally set `WIFI_SSID` / `WIFI_PASS` and change `AP_PASS`.
3. Board: **ESP32 Dev Module** → Upload. Open Serial Monitor at 115200 baud to see the address.
4. On boot it calibrates the gyro for 1 s, so keep it still.

No libraries are needed: WiFi, WebServer, mDNS and Wire all come with the core.

## 3. Get the data

- WiFi set: `http://mpu-sensor.local/api` (or the IP printed on serial)
- WiFi not set or not reachable: join hotspot **mpu-sensor** (password `mpu-sensor`) → `http://192.168.4.1/api`
- Browser: `http://<address>/` shows a live page with a Calibrate button

```bash
curl http://mpu-sensor.local/api
```

```bash
curl -X POST http://mpu-sensor.local/api/calibrate
```

`GET /api` returns (CORS open, so any dashboard can fetch it):

| field | meaning |
|---|---|
| `accel_g` x/y/z, `accel_total_g` | acceleration incl. gravity, ±8 g |
| `linear_accel_g` x/y/z | acceleration with gravity removed (motion only) |
| `gyro_dps` x/y/z | rotation rate, ±500 °/s, bias removed |
| `orientation_deg` roll/pitch/yaw | complementary filter; **yaw drifts** (no magnetometer) |
| `vibration_g` rms/peak | over the last 1 s of 500 Hz samples |
| `temp_c` | MPU die temperature (reads a few °C above room temperature) |
| `sample_hz`, `fifo_overflows`, `sensor_ok`, `calibrating`, `wifi_rssi_dbm`, `uptime_ms` | health |

The sensor samples at 500 Hz into the MPU's FIFO with a ~94 Hz low-pass filter, so
vibration is measured up to roughly 90 Hz. If the sensor stops answering, the firmware
power-cycles it through the VCC pin and carries on.

## 4. Print the case

Open `enclosure.scad` in OpenSCAD → Render (F6) → Export STL. Base and lid come on one plate.

- PLA or PETG, 0.2 mm layers, no supports. Print the base open side up and the lid flat side down.
- Put the board in USB end first. The pin tips stand on the floor and the lid rib presses
  on the metal module, so nothing rattles. That matters for vibration readings.
- Line up the gap in the lid lip with the USB slot. The lid is a press fit.
- For machine monitoring, fix the case down hard (VHB tape, epoxy, or a magnet glued under it).
  A loose mount damps or adds vibration.
- Different board? Measure it and change `pcb_l`, `pcb_w`, `under_h` and `top_h` at the top of the file.
  To make the case lower, trim the pins and reduce `under_h`.

## Limits

- Written for the classic ESP32 DevKit V1 30-pin. On other boards (38-pin, S3, C3) find 8
  neighbouring output-capable pins and change the pin constants.
- If the WiFi network is down at boot, the sensor falls back to its hotspot until it is rebooted.
- The API is open to anyone on the same network (read-only apart from calibrate).

## TaktiQ dashboard

This is the board we demo: the GY-521 soldered on the ESP32 (no microphone, no DS18B20). To make it
show up live on the TaktiQ dashboard:

1. In `mpu_sensor.ino` fill `WIFI_SSID` / `WIFI_PASS` (the phone hotspot) and `TAKTIQ_HOST`:
   the laptop's `<LocalHostName>.local` (Mac: `scutil --get LocalHostName`) or its IP on the hotspot.
2. Run the backend on all interfaces: `uvicorn backend.main:app --host 0.0.0.0 --port 8000`.
3. Flash, open the Serial Monitor (115200): every 2 s it prints `TaktiQ 200 {...}`.

It appears on the dashboard as **ESP32 + MPU6050 (ცოცხალი სენსორი)**. `vibration` is the peak
acceleration over the last 2 s (g): still ≈ 0.05, a shake > 4.5 → warning, a hard tap or shake
> 6.5 → critical. `sound_db` is 0 (this board has no microphone); `temperature` is the MPU chip's own.

`hardware/esp32_taktiq.ino` is the fuller build (MPU6050 on 21/22 + INMP441 mic + DS18B20 probe).
