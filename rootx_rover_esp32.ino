/**
 * ============================================================================
 * 🌱 RootX AI Rover — ESP32 DevKit V1 Production Firmware
 * ============================================================================
 * Hardware Components:
 *  - ESP32 DevKit V1 (Main Controller + Wi-Fi)
 *  - ADS1115 16-bit ADC (4-Electrode Bio-Impedance AFE & Capacitive Moisture)
 *  - HX711 Load Cell Amplifier (Probe Insertion Force Safety Guard)
 *  - DHT22 (Ambient Temperature & Humidity)
 *  - TB6612FNG Dual H-Bridge Motor Driver (4WD Differential Drive)
 *  - Linear Actuator / Servo (Probe Insertion Mechanism)
 *  - 12V LiPo Battery + LM2596 Buck Converter
 * ============================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
#include "HX711.h"
#include "DHT.h"

// ----------------------------------------------------------------------------
// 1. Wi-Fi & Backend Server Configuration
// ----------------------------------------------------------------------------
const char* WIFI_SSID     = "ROOTX_FIELD_WIFI";
const char* WIFI_PASSWORD = "agritech_password";
const char* SERVER_URL    = "http://192.168.1.100:3000/api/rover/telemetry";

// ----------------------------------------------------------------------------
// 2. Hardware Pin Definitions
// ----------------------------------------------------------------------------
// DHT22 Pin
#define DHTPIN 4
#define DHTTYPE DHT22

// HX711 Load Cell Pins
#define HX711_DOUT_PIN 18
#define HX711_SCK_PIN  19

// TB6612FNG Motor Driver Pins
#define MOTOR_PWMA 25
#define MOTOR_AIN1 26
#define MOTOR_AIN2 27
#define MOTOR_PWMB 14
#define MOTOR_BIN1 12
#define MOTOR_BIN2 13
#define MOTOR_STBY 33

// Linear Actuator / Probe Mechanism Pins
#define PROBE_ACTUATOR_PWM 32
#define PROBE_DIR_PIN      15

// ----------------------------------------------------------------------------
// 3. Sensor & Peripheral Objects
// ----------------------------------------------------------------------------
Adafruit_ADS1115 ads;
HX711 loadCell;
DHT dht(DHTPIN, DHTTYPE);

// ----------------------------------------------------------------------------
// 4. Rover Runtime State
// ----------------------------------------------------------------------------
int currentPlantId = 1;
bool isAutonomousScanning = true;
const int TOTAL_PLANTS = 20;

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n[ROOTX] Initializing ESP32 DevKit V1 Rover System...");

  // Initialize I2C and ADS1115 ADC
  Wire.begin(21, 22);
  if (!ads.begin()) {
    Serial.println("[ERROR] ADS1115 ADC not found over I2C! Check wiring.");
  } else {
    ads.setGain(GAIN_ONE); // +/- 4.096V 1-bit = 0.125mV
    Serial.println("[OK] ADS1115 16-bit ADC initialized.");
  }

  // Initialize HX711 Load Cell
  loadCell.begin(HX711_DOUT_PIN, HX711_SCK_PIN);
  loadCell.set_scale(2280.f); // Calibration factor for 5kg load cell
  loadCell.tare();            // Zero load reading
  Serial.println("[OK] HX711 Load Cell initialized & tared.");

  // Initialize DHT22
  dht.begin();
  Serial.println("[OK] DHT22 Temp/Humidity sensor online.");

  // Initialize Motor Driver GPIOs
  pinMode(MOTOR_PWMA, OUTPUT);
  pinMode(MOTOR_AIN1, OUTPUT);
  pinMode(MOTOR_AIN2, OUTPUT);
  pinMode(MOTOR_PWMB, OUTPUT);
  pinMode(MOTOR_BIN1, OUTPUT);
  pinMode(MOTOR_BIN2, OUTPUT);
  pinMode(MOTOR_STBY, OUTPUT);
  digitalWrite(MOTOR_STBY, HIGH);

  // Initialize Actuator GPIOs
  pinMode(PROBE_ACTUATOR_PWM, OUTPUT);
  pinMode(PROBE_DIR_PIN, OUTPUT);

  // Connect to Field Wi-Fi
  connectWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (isAutonomousScanning && currentPlantId <= TOTAL_PLANTS) {
    Serial.print("\n>>> Moving to Plant ");
    Serial.println(currentPlantId);

    // 1. Move Rover to Waypoint
    driveForward(800);
    stopMotors();
    delay(500);

    // 2. Deploy 4-Electrode Probe Downward (with Load Cell Guard)
    Serial.println(">>> Lowering 4-electrode bio-impedance probe...");
    bool obstructionDetected = false;
    lowerProbeWithSafetyGuard(&obstructionDetected);

    if (obstructionDetected) {
      Serial.println("⚠️ [SAFETY CUTOFF] Hard obstruction / taproot detected! Retracting probe.");
      retractProbe();
    } else {
      delay(800);

      // 3. Sample Multi-Modal Root-Zone Sensors
      int16_t rawDiffImpedance = ads.readADC_Differential_0_1();
      float voltageDrop = rawDiffImpedance * 0.125f; // mV
      float impedanceOhms = (voltageDrop / 0.100f);  // Z = DeltaV / 100uA injected

      int16_t rawMoisture = ads.readADC_SingleEnded(2);
      float moisturePct = map(rawMoisture, 26000, 12000, 10, 95);
      moisturePct = constrain(moisturePct, 5.0f, 98.0f);

      float ambientTemp = dht.readTemperature();
      float ambientHum  = dht.readHumidity();
      float insertionForceN = loadCell.get_units(5);

      if (isnan(ambientTemp)) ambientTemp = 24.0f;
      if (isnan(ambientHum))  ambientHum = 60.0f;

      Serial.print("   Plant: "); Serial.println(currentPlantId);
      Serial.print("   Bio-Impedance: "); Serial.print(impedanceOhms); Serial.println(" Ohms");
      Serial.print("   Soil Moisture: "); Serial.print(moisturePct); Serial.println(" %");
      Serial.print("   Probe Force: "); Serial.print(insertionForceN); Serial.println(" N");

      // 4. Transmit Telemetry Packet to RootX REST Server
      sendTelemetryHTTP(currentPlantId, impedanceOhms, moisturePct, ambientTemp, ambientHum, insertionForceN);

      // 5. Retract Probe
      retractProbe();
      delay(400);
    }

    currentPlantId++;
    if (currentPlantId > TOTAL_PLANTS) {
      Serial.println("\n[COMPLETE] All 20 plant locations surveyed. Rover standby.");
      isAutonomousScanning = false;
    }
  }

  delay(2000);
}

void connectWiFi() {
  Serial.print("[WIFI] Connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 15) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[WIFI] Connected! IP: " + WiFi.localIP().toString());
  } else {
    Serial.println("\n[WIFI] Standalone mode active (Wi-Fi timeout).");
  }
}

void lowerProbeWithSafetyGuard(bool *obstruction) {
  digitalWrite(PROBE_DIR_PIN, HIGH); // Downward direction
  analogWrite(PROBE_ACTUATOR_PWM, 180);

  unsigned long startTime = millis();
  *obstruction = false;

  while (millis() - startTime < 1200) {
    float forceN = loadCell.get_units(2);
    if (forceN > 9.5f) { // Force threshold exceeds 9.5 N safety limit
      *obstruction = true;
      break;
    }
    delay(20);
  }
  analogWrite(PROBE_ACTUATOR_PWM, 0);
}

void retractProbe() {
  digitalWrite(PROBE_DIR_PIN, LOW); // Upward direction
  analogWrite(PROBE_ACTUATOR_PWM, 220);
  delay(1400);
  analogWrite(PROBE_ACTUATOR_PWM, 0);
}

void driveForward(int durationMs) {
  digitalWrite(MOTOR_AIN1, HIGH);
  digitalWrite(MOTOR_AIN2, LOW);
  digitalWrite(MOTOR_BIN1, HIGH);
  digitalWrite(MOTOR_BIN2, LOW);
  analogWrite(MOTOR_PWMA, 170);
  analogWrite(MOTOR_PWMB, 170);
  delay(durationMs);
}

void stopMotors() {
  analogWrite(MOTOR_PWMA, 0);
  analogWrite(MOTOR_PWMB, 0);
}

void sendTelemetryHTTP(int plantId, float impedance, float moisture, float temp, float hum, float forceN) {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  String jsonPayload = "{";
  jsonPayload += "\"status\":\"analyzing\",";
  jsonPayload += "\"currentPlant\":" + String(plantId) + ",";
  jsonPayload += "\"progress\":" + String((int)((plantId / 20.0f) * 100)) + ",";
  jsonPayload += "\"probeDepthMm\":65,";
  jsonPayload += "\"probeForceN\":" + String(forceN, 1) + ",";
  jsonPayload += "\"liveReadings\":{";
  jsonPayload += "\"impedance\":" + String((int)impedance) + ",";
  jsonPayload += "\"moisture\":" + String((int)moisture) + ",";
  jsonPayload += "\"ec\":1.25,";
  jsonPayload += "\"temp\":" + String(temp, 1) + ",";
  jsonPayload += "\"humidity\":" + String((int)hum);
  jsonPayload += "}}";

  int httpCode = http.POST(jsonPayload);
  if (httpCode > 0) {
    Serial.println("   [HTTP POST] Telemetry dispatched successfully.");
  }
  http.end();
}
