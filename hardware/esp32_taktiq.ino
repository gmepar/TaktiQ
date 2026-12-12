/*
  TaktiQ cyclone monitor — ESP32-WROOM (ESP32 Dev Module).
  Use Espressif's Arduino-ESP32 core 3.3 or newer. In Library Manager install
  Adafruit MPU6050 (including dependencies), OneWire, DallasTemperature and
  ArduinoJson 7. Update the Wi-Fi credentials and server LAN IP below.

  Use 3.3 V sensor modules and a common ground.
  MPU6050    SDA 21, SCL 22, AD0 to ground. Mount firmly on the housing.
  INMP441    SCK 26, WS 25, SD 33, L/R to ground for the left channel.
  DS18B20    DQ 23 with a 4.7 kΩ pull-up to 3.3 V, powered via VDD.
  Alarm      LED on 18 through 330 Ω, active-high buzzer driver on 19.
*/

#include <Arduino.h>
#include <Adafruit_MPU6050.h>
#include <ArduinoJson.h>
#include <DallasTemperature.h>
#include <ESP_I2S.h>
#include <HTTPClient.h>
#include <OneWire.h>
#include <WiFi.h>
#include <Wire.h>

constexpr char WIFI_SSID[] = "YOUR_WIFI_SSID";
constexpr char WIFI_PASSWORD[] = "YOUR_WIFI_PASSWORD";
constexpr char SERVER_IP[] = "192.168.1.100";
constexpr char DEVICE_ID[] = "cyclone-01";
constexpr uint32_t SAMPLE_INTERVAL_MS = 2000;
constexpr uint8_t MPU_ADDRESS = 0x68;
constexpr uint8_t LED_PIN = 18;
constexpr uint8_t BUZZER_PIN = 19;

// Set this to the reference meter's reading minus the reported level in dB.
constexpr float MIC_CALIBRATION_DB = 0.0f;

Adafruit_MPU6050 accelerometer;
I2SClass microphone;
OneWire temperatureBus(23);
DallasTemperature thermometer(&temperatureBus);
uint32_t lastSampleMs;
uint32_t lastReconnectMs;

float readVibrationG() {
  // The MPU library can report success even when the I²C device is unplugged.
  static bool configured = false;
  Wire.beginTransmission(MPU_ADDRESS);
  if (Wire.endTransmission() != 0) {
    configured = false;
    return NAN;
  }
  if (!configured) {
    if (!accelerometer.begin(MPU_ADDRESS)) return NAN;
    accelerometer.setAccelerometerRange(MPU6050_RANGE_16_G);
    accelerometer.setFilterBandwidth(MPU6050_BAND_94_HZ);
    configured = true;
  }

  // RMS across all three axes after subtracting the window's mean gravity vector.
  constexpr int samples = 64;
  double sumX = 0, sumY = 0, sumZ = 0, sumSquares = 0;
  for (int i = 0; i < samples; ++i) {
    sensors_event_t accel, gyro, temp;
    if (!accelerometer.getEvent(&accel, &gyro, &temp)) return NAN;
    const auto &a = accel.acceleration;
    sumX += a.x;
    sumY += a.y;
    sumZ += a.z;
    sumSquares += a.x * a.x + a.y * a.y + a.z * a.z;
    delay(2);
  }
  const double meanSquared = (sumX * sumX + sumY * sumY + sumZ * sumZ) / (samples * samples);
  return sqrt(fmax(0.0, sumSquares / samples - meanSquared)) / 9.80665;
}

float readSoundDb() {
  // INMP441 supplies signed, left-aligned 24-bit PCM in 32-bit I²S slots.
  constexpr int blockSize = 128;
  int32_t block[blockSize];
  constexpr int blocks = 8;
  double sum = 0, sumSquares = 0;
  for (int i = 0; i < blocks; ++i) {
    if (microphone.readBytes(reinterpret_cast<char *>(block), sizeof(block)) != sizeof(block)) {
      return NAN;
    }
    for (int32_t sample : block) {
      const double amplitude = (sample >> 8) / 8388608.0;
      sum += amplitude;
      sumSquares += amplitude * amplitude;
    }
  }
  const double mean = sum / (blocks * blockSize);
  const double power = sumSquares / (blocks * blockSize) - mean * mean;
  if (power <= 0) return NAN;

  // A 94 dB SPL reference tone gives -26 dBFS relative to a full-scale sine.
  // This is an unweighted estimate. Verify the offset with a reference meter.
  return 94.0 + 26.0 + 10.0 * log10(2.0 * power) + MIC_CALIBRATION_DB;
}

void setAlarm(bool alert) {
  digitalWrite(LED_PIN, alert ? HIGH : LOW);
  // Pulse once per positive reply so the buzzer is quiet during sampling.
  if (alert) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(150);
  }
  digitalWrite(BUZZER_PIN, LOW);
}

void sendTelemetry(float vibration, float soundDb, float temperature) {
  JsonDocument request;
  request["device_id"] = DEVICE_ID;
  request["vibration"] = vibration;
  request["sound_db"] = soundDb;
  request["temperature"] = temperature;
  String body;
  serializeJson(request, body);
  Serial.println(body);

  WiFiClient client;
  HTTPClient http;
  const String url = String("http://") + SERVER_IP + ":8000/api/telemetry";
  if (!http.begin(client, url)) {
    Serial.println("სერვერთან კავშირი ვერ დამყარდა.");
    return;
  }
  http.setConnectTimeout(400);
  http.setTimeout(750);
  http.addHeader("Content-Type", "application/json");
  const int status = http.POST(body);
  if (status == HTTP_CODE_OK) {
    JsonDocument response;
    const auto error = deserializeJson(response, http.getString());
    if (!error && response["alert"].is<bool>()) {
      setAlarm(response["alert"].as<bool>());
      Serial.println(response["message_ka"] | "");
    } else {
      Serial.println("სერვერის პასუხი გაუმართავია.");
    }
  } else {
    Serial.printf("მონაცემების გაგზავნა ვერ მოხერხდა (%d).\n", status);
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  setAlarm(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastReconnectMs = millis();

  Wire.begin(21, 22);
  thermometer.begin();
  thermometer.setResolution(10);
  microphone.setPins(26, 25, -1, 33);
  microphone.setTimeout(100);
  while (!microphone.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_32BIT,
                           I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT)) {
    Serial.println("მიკროფონი ვერ ჩაირთო.");
    delay(SAMPLE_INTERVAL_MS);
  }
  lastSampleMs = millis() - SAMPLE_INTERVAL_MS;
}

void loop() {
  const uint32_t now = millis();
  if (now - lastSampleMs < SAMPLE_INTERVAL_MS) {
    delay(5);
    return;
  }
  lastSampleMs = now;

  thermometer.requestTemperatures();
  const float temperature = thermometer.getTempCByIndex(0);
  const float vibration = readVibrationG();
  const float soundDb = readSoundDb();

  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastReconnectMs >= 10000) {
      WiFi.reconnect();
      lastReconnectMs = now;
    }
    return;
  }
  // Skip incomplete readings. Only a valid reply can clear a previous alarm.
  if (!isfinite(vibration) || !isfinite(soundDb) || !isfinite(temperature) ||
      temperature < -55 || temperature > 125) {
    Serial.println("სენსორის მონაცემები არასრულია.");
    return;
  }
  sendTelemetry(vibration, soundDb, temperature);
}
