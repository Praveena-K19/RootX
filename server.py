#!/usr/bin/env python3
"""
RootX Agricultural Intelligence Platform
REST Backend Server (Python 3)
Standard library HTTP server with live telemetry ingestion, reports, and instant project ZIP download.
"""

import http.server
import io
import json
import os
import random
import shutil
import socketserver
import sys
import time
import urllib.parse
import zipfile
from datetime import datetime

PORT = int(os.environ.get("PORT", 3000))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
REPORTS_FILE = os.path.join(DATA_DIR, "reports.json")
PUBLIC_DIR = os.path.join(BASE_DIR, "public")

if not os.path.exists(DATA_DIR):
    os.makedirs(DATA_DIR, exist_ok=True)

# In-memory Rover State
rover_state = {
    "status": "idle",
    "currentPlant": 1,
    "targetPlant": 1,
    "x": 1,
    "y": 1,
    "progress": 0,
    "batteryVoltage": 12.4,
    "batteryPercent": 94,
    "wifiRssi": -58,
    "ipAddress": "192.168.1.142",
    "probeDepthMm": 0,
    "probeForceN": 0.0,
    "isAutonomousScanning": False,
    "lastUpdated": datetime.utcnow().isoformat() + "Z",
    "liveReadings": {
        "impedance": 1240,
        "moisture": 62,
        "ec": 1.25,
        "temp": 23.2,
        "humidity": 61,
        "gasVoc": 14,
        "riskScore": 12,
        "status": "Healthy"
    }
}

def generate_project_zip_bytes():
    """Builds an in-memory zip archive of the complete RootX project."""
    buf = io.BytesIO()
    exclude_dirs = {".git", "node_modules", "__pycache__", ".system_generated"}
    
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for root, dirs, files in os.walk(BASE_DIR):
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            for f in files:
                if f.endswith(".zip") or f.endswith(".pyc"):
                    continue
                file_path = os.path.join(root, f)
                rel_path = os.path.relpath(file_path, BASE_DIR)
                archive_name = os.path.join("rootx-ai-rover", rel_path)
                z.write(file_path, archive_name)
                
    buf.seek(0)
    return buf.getvalue()

def export_zip_to_disk():
    """Saves a fresh zip file to Desktop and public directory."""
    try:
        zip_bytes = generate_project_zip_bytes()
        
        # Save to public directory
        public_zip = os.path.join(PUBLIC_DIR, "rootx-ai-rover.zip")
        with open(public_zip, "wb") as f:
            f.write(zip_bytes)
            
        # Save to user Desktop
        desktop_dir = os.path.join(os.path.expanduser("~"), "Desktop")
        if os.path.exists(desktop_dir):
            desktop_zip = os.path.join(desktop_dir, "rootx-ai-rover.zip")
            with open(desktop_zip, "wb") as f:
                f.write(zip_bytes)
    except Exception as e:
        print(f"Notice: Zip disk export: {e}")

def generate_sample_grid(hotspot_plant, hotspot_risk, watch_plants=None):
    if watch_plants is None:
        watch_plants = []
    plants = []
    for i in range(1, 21):
        row = (i - 1) // 5 + 1
        col = (i - 1) % 5 + 1

        if hotspot_plant and i == hotspot_plant:
            impedance = 590
            moisture = 89
            ec = 2.9
            gas_voc = 94
            temp = 25.8
            humidity = 76
            probe_force = 4.2
            risk_score = hotspot_risk or 92
            status = "High Risk"
            diag = "Critical root-zone signature anomaly: Cell membrane breakdown with excessive saturation."
            neighbors = [12, 14, 8, 18]
        elif i in watch_plants:
            impedance = 820
            moisture = 78
            ec = 2.1
            gas_voc = 48
            temp = 24.5
            humidity = 70
            probe_force = 4.5
            risk_score = 52
            status = "Watch"
            diag = "Borderline impedance depression & high moisture. Secondary pathogen spread risk."
            neighbors = []
        else:
            impedance = random.randint(1150, 1470)
            moisture = random.randint(55, 69)
            ec = round(1.1 + random.random() * 0.4, 2)
            gas_voc = random.randint(10, 24)
            temp = round(22.5 + random.random() * 1.8, 1)
            humidity = random.randint(58, 68)
            probe_force = round(4.0 + random.random() * 1.1, 1)
            risk_score = random.randint(8, 22)
            status = "Healthy"
            diag = "Nominal root-zone bio-impedance & balanced aerobic rhizosphere."
            neighbors = []

        plants.append({
            "id": i,
            "name": f"Plant {i}",
            "row": row,
            "col": col,
            "impedance": impedance,
            "moisture": moisture,
            "ec": ec,
            "gasVoc": gas_voc,
            "temp": temp,
            "humidity": humidity,
            "probeForce": probe_force,
            "riskScore": risk_score,
            "status": status,
            "diagnosis": diag,
            "inspectNeighbors": neighbors if status == "High Risk" else []
        })
    return plants

def seed_reports():
    samples = [
        {
            "id": "rpt-tomatoes-20260829",
            "fieldName": "Field 04 - Heirloom Tomato Block",
            "crop": "Roma Tomato (Solanum lycopersicum)",
            "location": "West Field, Zone 3 (Sub-irrigation Section)",
            "notes": "Routine weekly autonomous scan. Heavy localized moisture detected near drainage culvert at Plant 13. Elevated root impedance anomaly suggests early Phytophthora root rot onset.",
            "createdAt": datetime.utcnow().isoformat() + "Z",
            "summary": {
                "plants": 20,
                "healthy": 14,
                "watch": 4,
                "highRisk": 2,
                "avgRisk": 28.5,
                "highestRiskPlant": 13,
                "highestRiskScore": 92
            },
            "plants": generate_sample_grid(13, 92, [12, 14, 8, 18])
        },
        {
            "id": "rpt-peppers-20260825",
            "fieldName": "Field 02 - Bell Pepper Nursery",
            "crop": "Bell Pepper (Capsicum annuum)",
            "location": "East Tunnel Greenhouse A",
            "notes": "Post-transplant root health baseline assessment. All 20 plants surveyed show nominal bio-impedance.",
            "createdAt": datetime.utcnow().isoformat() + "Z",
            "summary": {
                "plants": 20,
                "healthy": 19,
                "watch": 1,
                "highRisk": 0,
                "avgRisk": 12.4,
                "highestRiskPlant": 9,
                "highestRiskScore": 36
            },
            "plants": generate_sample_grid(None, None, [])
        }
    ]
    with open(REPORTS_FILE, "w", encoding="utf-8") as f:
        json.dump(samples, f, indent=2)

def read_reports():
    if not os.path.exists(REPORTS_FILE):
        seed_reports()
    try:
        with open(REPORTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        seed_reports()
        with open(REPORTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)

def write_reports(reports):
    with open(REPORTS_FILE, "w", encoding="utf-8") as f:
        json.dump(reports, f, indent=2)

if not os.path.exists(REPORTS_FILE):
    seed_reports()

class RootXHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def _send_json(self, data, status=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        # Direct Zip File Download Endpoints
        if path in ("/api/download-zip", "/download", "/rootx-ai-rover.zip"):
            try:
                zip_data = generate_project_zip_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/zip")
                self.send_header("Content-Disposition", 'attachment; filename="rootx-ai-rover.zip"')
                self.send_header("Content-Length", str(len(zip_data)))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(zip_data)
                return
            except Exception as e:
                self._send_json({"error": f"Failed to package zip: {str(e)}"}, 500)
                return

        if path == "/api/health":
            self._send_json({
                "ok": True,
                "service": "RootX AI Rover Backend (Python)",
                "reportsCount": len(read_reports()),
                "roverStatus": rover_state["status"],
                "time": datetime.utcnow().isoformat() + "Z"
            })
            return

        if path == "/api/reports":
            reports = read_reports()
            self._send_json(reports)
            return

        if path.startswith("/api/reports/"):
            report_id = path.replace("/api/reports/", "")
            reports = read_reports()
            match = next((r for r in reports if r.get("id") == report_id), None)
            if match:
                self._send_json(match)
            else:
                self._send_json({"error": "Report not found"}, 404)
            return

        if path == "/api/rover/telemetry":
            self._send_json(rover_state)
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        content_length = int(self.headers.get("Content-Length", 0))
        post_data = self.rfile.read(content_length).decode("utf-8") if content_length > 0 else "{}"
        
        try:
            body = json.loads(post_data)
        except Exception:
            body = {}

        if path == "/api/reports":
            reports = read_reports()
            now_iso = datetime.utcnow().isoformat() + "Z"
            new_report = {
                "id": body.get("id") or f"rpt-{int(time.time()*1000)}",
                "fieldName": body.get("fieldName", "Field 01"),
                "crop": body.get("crop", "Unknown crop"),
                "location": body.get("location", "Zone A"),
                "notes": body.get("notes", ""),
                "createdAt": body.get("createdAt", now_iso),
                "summary": body.get("summary", {}),
                "plants": body.get("plants", [])
            }
            reports.insert(0, new_report)
            write_reports(reports[:100])
            self._send_json(new_report, 201)
            return

        if path == "/api/rover/telemetry":
            rover_state.update(body)
            rover_state["lastUpdated"] = datetime.utcnow().isoformat() + "Z"
            self._send_json({"ok": True, "state": rover_state})
            return

        if path == "/api/rover/command":
            cmd = body.get("command")
            if cmd == "start_scan":
                rover_state["isAutonomousScanning"] = True
                rover_state["status"] = "moving"
            elif cmd == "stop_scan":
                rover_state["isAutonomousScanning"] = False
                rover_state["status"] = "idle"
            self._send_json({"ok": True, "command": cmd, "state": rover_state})
            return

        self._send_json({"error": "Endpoint not found"}, 404)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/reports/"):
            report_id = path.replace("/api/reports/", "")
            reports = read_reports()
            remaining = [r for r in reports if r.get("id") != report_id]
            if len(remaining) == len(reports):
                self._send_json({"error": "Report not found"}, 404)
                return
            write_reports(remaining)
            self._send_json({"ok": True, "message": "Deleted"})
            return

        self._send_json({"error": "Endpoint not found"}, 404)

# Pre-export zip file
export_zip_to_disk()

print(f"🌱 RootX Autonomous Rover Server running at http://localhost:{PORT}")
print(f"📦 Direct ZIP Download available at http://localhost:{PORT}/api/download-zip")

with socketserver.TCPServer(("", PORT), RootXHandler) as httpd:
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping RootX server.")
