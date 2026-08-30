# 🌱 RootX AI Rover

> **Autonomous Subterranean Root-Zone Screening, 4-Electrode Bio-Impedance Anomaly Detection & Field Health Intelligence Platform**

[![Version](https://img.shields.io/badge/version-4.0.0-emerald.svg)](https://github.com)
[![Hardware](https://img.shields.io/badge/ESP32-DevKit%20V1-blue.svg)](firmware/rootx_rover_esp32.ino)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

---

## 🌟 What is RootX?

Most agricultural inspection platforms rely exclusively on aerial drones or top-down canopy computer vision. By the time symptoms appear on the leaves or canopy, root rot (*Phytophthora*, *Pythium*) or moisture stress has already spread destructively through the soil.

**RootX AI Rover** changes the paradigm:
An autonomous ground rover equipped with a **4-electrode bio-impedance sensing probe**, capacitive moisture, electrical conductivity (EC), ambient micro-climate sensors, and an insertion load cell safety guard. 

It surveys crops plant-by-plant across a **4×5 grid (20 plants)**, detects abnormal subterranean root-zone signatures, prioritizes inspection hotspots, and logs historical field reports.

```
Scan → Measure → Analyze → Predict Risk → Map Hotspot → Prioritize Neighbors → Record Audit History
```

---

## 🚀 Quickstart Guide

### Prerequisites
- Node.js (v16.0 or higher) or Python 3

### 1. Launch the Application Server
Using Node.js:
```bash
node server.js
```
*Or using Python 3:*
```bash
python server.py
```

### 2. Open the Dashboard in your Browser
Navigate to:
```
http://localhost:3000
```

---

## 🧭 Dashboard Features

1. **🌾 Role-Based Access Portals:**
   - **Farmer Portal:** Intuitive field monitoring, quick plant watering alerts, and regional voice assistance.
   - **Field Officer Portal:** Autonomous rover mission dispatch, 4-electrode bio-impedance telemetry, and formal audit report generation.

2. **🌾 4×5 Autonomous Field Grid:**
   - 20 interactive plant cards with real-time status badges (`Healthy`, `Needs Review`, `High Risk`).
   - Animated 4WD rover sprite that moves to waypoints and deploys probes with animated laser scanning.
   - **🔥 2D Risk Heatmap Layer:** Instant interpolative visual overlay showing subsurface disease zones.

3. **🧠 Multi-Modal Root Anomaly Diagnostics:**
   - Detailed inspection modal showing Bio-Impedance ($\Omega$), Soil Moisture (%), EC (mS/cm), Soil Gas / VOC (ppm), Soil Temp (°C), and Insertion Force (N).
   - **Neighbor Alert Propagation:** If Plant 13 is flagged as high risk, adjacent plants (P12, P14, P8, P18) are flagged for priority inspection.

4. **🚜 Rover Live Operations:**
   - Run autonomous field-wide scans (P1 &rarr; P20).
   - Manual waypoint targeting and single-plant probing.
   - Live hardware telemetry (Battery voltage, Wi-Fi RSSI, HX711 mechanical load guard).

5. **🎙️ Multilingual Farmer Voice Assistant & 11 Indian Languages:**
   - Supports natural voice queries in 11 regional Indian languages: **Tamil (தமிழ்)**, **Hindi (हिन्दी)**, **Telugu (తెలుగు)**, **Kannada (ಕನ್ನಡ)**, **Malayalam (മലയാളം)**, **Marathi (मराठी)**, **Bengali (বাংলা)**, **Gujarati (ગુજરાતી)**, **Punjabi (ਪੰਜਾਬੀ)**, **Odia (ଓଡ଼ିଆ)**, and **English**.
   - Natural language parsing for irrigation queries (e.g., *"entha chediku thani uthanum"* / *"kis paudhe ko paani dena hai"*).
   - Real-time TTS speech synthesis, visual pulsing plant locator, and automatic rover navigation.

6. **📋 Field Survey History & Audit Reports:**
   - Persistent survey history stored in `data/reports.json`.
   - Filter by crop type and hotspot status.
   - Professional report layout with executive metrics, hotspot callouts, sensor matrix, and agronomist action items (Print to PDF / JSON export).

---

## 📡 REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend and rover health check |
| `GET` | `/api/reports` | Retrieve all historical field surveys |
| `GET` | `/api/reports/:id` | Retrieve specific field survey |
| `POST` | `/api/reports` | Save new field survey |
| `DELETE`| `/api/reports/:id` | Delete historical survey |
| `GET` | `/api/rover/telemetry` | Current rover state & sensor readings |
| `POST` | `/api/rover/telemetry` | Ingest real-time telemetry from ESP32 |
| `POST` | `/api/rover/command` | Send command to rover (`start_scan`, `stop_scan`, `goto_plant`) |

---

## 🛠️ Hardware & Firmware Setup

Complete Arduino C++ sketch and pin mappings are included:
- Firmware Sketch: `firmware/rootx_rover_esp32.ino`
- Hardware & Circuit Guide: `firmware/HARDWARE_GUIDE.md`
