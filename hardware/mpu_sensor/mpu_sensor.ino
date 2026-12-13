// ESP32 + MPU6050 (GY-521) WiFi motion / vibration sensor.
// Needs only the ESP32 Arduino core (board: "ESP32 Dev Module"). No extra libraries.
//
// API:  GET  /api            -> JSON snapshot of every reading
//       POST /api/calibrate  -> re-zero gyro bias + yaw (keep sensor still ~1 s)
//       GET  /               -> live page for a quick look
// Push: every 2 s it POSTs {device_id, vibration, sound_db, temperature} to the TaktiQ
//       backend's /api/telemetry (set TAKTIQ_HOST below), so the reading shows on the dashboard.

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <Wire.h>
#include <math.h>
#include "driver/gpio.h"

// ---- WiFi -----------------------------------------------------------------
// Fill in to join your network. If left empty (or the network is unreachable
// at boot) the sensor opens its own hotspot and serves at http://192.168.4.1
const char* WIFI_SSID = "";
const char* WIFI_PASS = "";
const char* HOSTNAME  = "mpu-sensor";   // also http://mpu-sensor.local
const char* AP_PASS   = "mpu-sensor";   // hotspot password (8+ chars) - change it

// ---- TaktiQ dashboard -------------------------------------------------------
// The laptop running the TaktiQ backend (port 8000), on the same WiFi as this sensor:
// its mDNS name ("<LocalHostName>.local"; on a Mac: scutil --get LocalHostName) or its IP.
// The name survives a new phone-hotspot IP; the IP is the fallback if mDNS is blocked.
// Or the hosted dashboard as a full URL, no trailing slash: "https://taktiq-nu.vercel.app".
// Empty: no pushing, only the local API above.
const char* TAKTIQ_HOST = "";
const uint16_t TAKTIQ_PORT = 8000;
const char* DEVICE_ID = "esp32-mpu6050";   // the dashboard names this device
const uint32_t PUSH_MS = 2000;

// ---- Pins -----------------------------------------------------------------
// The GY-521's 8-pin header is soldered straight onto ESP32 DevKit pins
// D32..D13 (left row). The module draws ~4 mA, so two GPIOs power it: no wires.
// If you soldered it the other way round, use:
//   VCC=13 GND=12 SCL=14 SDA=27 XDA=26 XCL=25 AD0=33 INT=32
const uint8_t P_VCC = 32, P_GND = 33, P_SCL = 25, P_SDA = 26,
              P_XDA = 27, P_XCL = 14, P_AD0 = 12, P_INT = 13;

// ---- MPU6050 setup --------------------------------------------------------
const uint8_t MPU     = 0x68;       // AD0 driven low
const float   ACC_LSB = 4096.0f;    // +-8 g
const float   GYR_LSB = 65.5f;      // +-500 deg/s
const float   FS      = 500.0f;     // FIFO sample rate (Hz)
const float   DT      = 1.0f / FS;
const int     FRAME   = 14;         // accel(6) temp(2) gyro(6), same order as regs 0x3B..0x48
const int     MAX_FRAMES_PER_READ = 9;  // 126 B, fits the ESP32 Wire 128 B buffer

WebServer server(80);

bool     wireUp = false, sensorOk = false;
uint8_t  failures = 0;
uint32_t lastStart = 0, lastPoll = 0, winStart = 0;

// Latest sample and derived values
float ax, ay, az, tempC, gx, gy, gz;  // g, degC, deg/s (gyro bias removed)
float lx, ly, lz;                     // linear accel = accel minus gravity (g)
float gravX, gravY, gravZ = 1;        // low-passed gravity vector (g)
float roll, pitch, yaw;               // deg; yaw is gyro-only and drifts slowly
float bias[3];

// Gyro calibration (non-blocking, runs over the next FS samples)
int    calLeft = 0;
double calSum[6];

// 1-second vibration window
uint32_t winFrames = 0, vibN = 0;
double   vibSq = 0;
float    vibPeakSq = 0;
float    vibRms = 0, vibPeak = 0, sampleHz = 0;
unsigned long fifoOverflows = 0;
volatile float pushPeak = 0;          // highest 1 s vibration peak since the last push (g)

// ---- I2C helpers ----------------------------------------------------------
bool writeReg(uint8_t reg, uint8_t val) {
  Wire.beginTransmission(MPU);
  Wire.write(reg);
  Wire.write(val);
  return Wire.endTransmission() == 0;
}

bool readRegs(uint8_t reg, uint8_t* buf, size_t n) {
  Wire.beginTransmission(MPU);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom((uint16_t)MPU, n, true) != n) return false;
  for (size_t i = 0; i < n; i++) buf[i] = Wire.read();
  return true;
}

int16_t be16(const uint8_t* p) { return (int16_t)((p[0] << 8) | p[1]); }

float wrap180(float a) {
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
}

// ---- Sensor ---------------------------------------------------------------
void startCalibration() {
  calLeft = (int)FS;
  for (double& s : calSum) s = 0;
}

void finishCalibration() {
  for (int i = 0; i < 3; i++) bias[i] = calSum[3 + i] / FS;
  gravX = calSum[0] / FS; gravY = calSum[1] / FS; gravZ = calSum[2] / FS;
  roll  = atan2f(gravY, gravZ) * RAD_TO_DEG;
  pitch = atan2f(-gravX, sqrtf(gravY * gravY + gravZ * gravZ)) * RAD_TO_DEG;
  yaw   = 0;
}

void processFrame(const uint8_t* p) {
  winFrames++;
  ax = be16(p) / ACC_LSB; ay = be16(p + 2) / ACC_LSB; az = be16(p + 4) / ACC_LSB;
  tempC = be16(p + 6) / 340.0f + 36.53f;
  float rgx = be16(p + 8) / GYR_LSB, rgy = be16(p + 10) / GYR_LSB, rgz = be16(p + 12) / GYR_LSB;

  if (calLeft > 0) {
    calSum[0] += ax; calSum[1] += ay; calSum[2] += az;
    calSum[3] += rgx; calSum[4] += rgy; calSum[5] += rgz;
    gx = gy = gz = 0;
    if (--calLeft == 0) finishCalibration();
    return;
  }
  gx = rgx - bias[0]; gy = rgy - bias[1]; gz = rgz - bias[2];

  // Complementary filter: gyro for short term, accelerometer for long term.
  float accRoll  = atan2f(ay, az) * RAD_TO_DEG;
  float accPitch = atan2f(-ax, sqrtf(ay * ay + az * az)) * RAD_TO_DEG;
  roll  = wrap180(roll + gx * DT);
  pitch = wrap180(pitch + gy * DT);
  roll  = wrap180(roll + 0.02f * wrap180(accRoll - roll));
  pitch = wrap180(pitch + 0.02f * wrap180(accPitch - pitch));
  yaw   = wrap180(yaw + gz * DT);

  // Gravity = 0.5 s low-pass of accel; what's left is motion / vibration.
  const float K = DT / 0.5f;
  gravX += K * (ax - gravX); gravY += K * (ay - gravY); gravZ += K * (az - gravZ);
  lx = ax - gravX; ly = ay - gravY; lz = az - gravZ;
  float d2 = lx * lx + ly * ly + lz * lz;
  vibSq += d2; vibN++;
  if (d2 > vibPeakSq) vibPeakSq = d2;
}

bool sensorStart() {
  lastStart = millis();
  if (wireUp) Wire.end();
  digitalWrite(P_VCC, LOW);  delay(50);   // power-cycle clears a hung sensor or bus
  digitalWrite(P_VCC, HIGH); delay(100);  // MPU6050 start-up time
  wireUp = Wire.begin(P_SDA, P_SCL, 400000);
  uint8_t who = 0;
  sensorOk = wireUp
          && writeReg(0x6B, 0x01)   // wake, PLL on gyro X clock
          && writeReg(0x1A, 0x02)   // DLPF ~94 Hz
          && writeReg(0x19, 0x01)   // 1 kHz / (1 + 1) = 500 Hz
          && writeReg(0x1B, 0x08)   // gyro +-500 deg/s
          && writeReg(0x1C, 0x10)   // accel +-8 g
          && writeReg(0x23, 0xF8)   // FIFO gets temp + gyro xyz + accel xyz
          && writeReg(0x6A, 0x44)   // enable + reset FIFO
          && readRegs(0x75, &who, 1);
  failures = 0;
  Serial.printf("MPU6050 %s (WHO_AM_I=0x%02X)\n",
                sensorOk ? "ready, calibrating - keep still" : "NOT FOUND: check solder joints / pin map", who);
  if (sensorOk) startCalibration();
  return sensorOk;
}

void sensorFault() {
  if (++failures >= 5) {
    sensorOk = false;
    Serial.println("MPU6050 stopped answering, restarting it");
  }
}

void pollSensor() {
  uint8_t c[2];
  if (!readRegs(0x72, c, 2)) return sensorFault();
  uint16_t n = (c[0] << 8) | c[1];
  if (n >= 1024 - FRAME) {             // FIFO full: data lost and misaligned, start over
    fifoOverflows++;
    if (!writeReg(0x6A, 0x44)) sensorFault();
    return;
  }
  failures = 0;
  uint8_t buf[FRAME * MAX_FRAMES_PER_READ];
  for (n /= FRAME; n > 0;) {           // whole frames only, so alignment is kept
    uint8_t k = n > MAX_FRAMES_PER_READ ? MAX_FRAMES_PER_READ : n;
    if (!readRegs(0x74, buf, k * FRAME)) return sensorFault();
    for (uint8_t i = 0; i < k; i++) processFrame(buf + i * FRAME);
    n -= k;
  }
}

void closeWindow(uint32_t now) {
  sampleHz = winFrames * 1000.0f / (now - winStart);
  vibRms   = vibN ? sqrt(vibSq / vibN) : 0;
  vibPeak  = sqrtf(vibPeakSq);
  if (vibPeak > pushPeak) pushPeak = vibPeak;
  winFrames = vibN = 0; vibSq = 0; vibPeakSq = 0;
  winStart = now;
}

// ---- HTTP -----------------------------------------------------------------
const char PAGE[] PROGMEM = R"HTML(<!doctype html><meta name=viewport content="width=device-width">
<title>MPU sensor</title><style>body{font:14px system-ui;margin:16px}</style>
<h3>MPU6050 sensor</h3>
<button onclick="fetch('/api/calibrate',{method:'POST'})">Calibrate (keep still 1 s)</button>
<pre id=o>loading...</pre>
<script>setInterval(async()=>{try{o.textContent=JSON.stringify(await(await fetch('/api')).json(),null,1)}catch(e){}},250)</script>)HTML";

void sendJson(int code, const char* body) {
  server.sendHeader("Access-Control-Allow-Origin", "*");   // let any dashboard fetch it
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, "application/json", body);
}

void handleApi() {
  char j[900];
  snprintf(j, sizeof j,
    "{\"sensor_ok\":%s,\"calibrating\":%s,\"uptime_ms\":%lu,\"sample_hz\":%.1f,"
    "\"accel_g\":{\"x\":%.4f,\"y\":%.4f,\"z\":%.4f},\"accel_total_g\":%.4f,"
    "\"linear_accel_g\":{\"x\":%.4f,\"y\":%.4f,\"z\":%.4f},"
    "\"gyro_dps\":{\"x\":%.3f,\"y\":%.3f,\"z\":%.3f},"
    "\"orientation_deg\":{\"roll\":%.2f,\"pitch\":%.2f,\"yaw\":%.2f},"
    "\"vibration_g\":{\"rms\":%.4f,\"peak\":%.4f,\"window_ms\":1000},"
    "\"temp_c\":%.2f,\"fifo_overflows\":%lu,\"wifi_rssi_dbm\":%d}",
    sensorOk ? "true" : "false", calLeft > 0 ? "true" : "false",
    (unsigned long)millis(), sampleHz,
    ax, ay, az, sqrtf(ax * ax + ay * ay + az * az),
    lx, ly, lz,
    gx, gy, gz,
    roll, pitch, yaw,
    vibRms, vibPeak,
    tempC, fifoOverflows, (int)WiFi.RSSI());
  sendJson(200, j);
}

void handleCalibrate() {
  if (!sensorOk) return sendJson(503, "{\"error\":\"sensor not ready\"}");
  startCalibration();
  sendJson(202, "{\"calibrating\":true}");
}

void startWifi() {
  WiFi.setHostname(HOSTNAME);
  if (strlen(WIFI_SSID)) {
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    for (int i = 0; i < 60 && WiFi.status() != WL_CONNECTED; i++) delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("WiFi joined: http://%s  or  http://%s.local\n",
                  WiFi.localIP().toString().c_str(), HOSTNAME);
  } else {
    WiFi.mode(WIFI_AP);
    WiFi.softAP(HOSTNAME, AP_PASS);
    Serial.printf("Hotspot \"%s\" up: http://%s\n", HOSTNAME, WiFi.softAPIP().toString().c_str());
  }
  WiFi.setSleep(false);   // no modem-sleep lag on API responses
  MDNS.begin(HOSTNAME);
}

// ---- TaktiQ push ------------------------------------------------------------
// Runs as its own task on core 0, so a slow network never stalls the 500 Hz FIFO reads in loop().
IPAddress taktiqIp;

String taktiqUrl() {
  String host = TAKTIQ_HOST;
  if (host.startsWith("https://")) return host + "/api/telemetry";
  if (host.endsWith(".local")) {
    if (taktiqIp == IPAddress()) taktiqIp = MDNS.queryHost(host.substring(0, host.length() - 6), 1500);
    if (taktiqIp == IPAddress()) {
      Serial.printf("TaktiQ: %s not found on this network\n", TAKTIQ_HOST);
      return "";
    }
    host = taktiqIp.toString();
  }
  return "http://" + host + ":" + String(TAKTIQ_PORT) + "/api/telemetry";
}

void pushTask(void*) {
  // Hosted dashboard is HTTPS-only. Demo shortcut: no certificate check; pin a root CA before real use.
  static WiFiClientSecure tls;
  tls.setInsecure();
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(PUSH_MS));
    if (WiFi.getMode() != WIFI_STA || WiFi.status() != WL_CONNECTED || !sensorOk || calLeft > 0) continue;
    String url = taktiqUrl();
    if (url.isEmpty()) continue;
    float peak = pushPeak;
    pushPeak = 0;
    // vibration: peak acceleration over the last 2 s (g, gravity removed). No microphone on this board: sound 0.
    // temperature: the MPU6050's own chip temperature.
    char body[160];
    snprintf(body, sizeof body,
             "{\"device_id\":\"%s\",\"vibration\":%.3f,\"sound_db\":0,\"temperature\":%.2f}",
             DEVICE_ID, peak, tempC);
    HTTPClient http;
    bool secure = url.startsWith("https://");
    // A TLS handshake to the cloud takes ~1 s; a LAN laptop answers in milliseconds.
    http.setConnectTimeout(secure ? 5000 : 800);
    http.setTimeout(secure ? 5000 : 1500);
    if (!(secure ? http.begin(tls, url) : http.begin(url))) continue;
    http.addHeader("Content-Type", "application/json");
    int code = http.POST(body);
    Serial.printf("TaktiQ %d %s\n", code, body);
    if (code <= 0) taktiqIp = IPAddress();   // look the laptop up again next time
    http.end();
  }
}

// ---- Main -----------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(P_VCC, OUTPUT); digitalWrite(P_VCC, LOW);
  pinMode(P_GND, OUTPUT); digitalWrite(P_GND, LOW);
  pinMode(P_AD0, OUTPUT); digitalWrite(P_AD0, LOW);   // I2C address 0x68
  pinMode(P_XDA, INPUT); pinMode(P_XCL, INPUT); pinMode(P_INT, INPUT);  // unused
  gpio_set_drive_capability((gpio_num_t)P_VCC, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)P_GND, GPIO_DRIVE_CAP_3);

  startWifi();
  server.on("/", [] { server.send_P(200, "text/html", PAGE); });
  server.on("/api", HTTP_GET, handleApi);
  server.on("/api/calibrate", HTTP_POST, handleCalibrate);
  server.onNotFound([] { sendJson(404, "{\"error\":\"not found\"}"); });
  server.begin();

  sensorStart();
  winStart = millis();
  if (strlen(TAKTIQ_HOST)) xTaskCreatePinnedToCore(pushTask, "taktiq", 8192, nullptr, 1, nullptr, 0);
}

void loop() {
  server.handleClient();
  uint32_t now = millis();
  if (!sensorOk) {
    if (now - lastStart >= 2000) sensorStart();
  } else if (now - lastPoll >= 5) {
    lastPoll = now;
    pollSensor();
  }
  if (now - winStart >= 1000) closeWindow(now);
}
