/**
 * RootX Autonomous Agronomy Platform
 * REST Backend Server (Node.js/Express)
 *
 * Provides endpoints for ESP32 rover telemetry ingestion,
 * waypoint command dispatch, persistent JSON survey reporting,
 * and direct project ZIP archive downloads.
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;

const dataDirectory = path.join(__dirname, "data");
const reportsFile = path.join(dataDirectory, "reports.json");
const publicDirectory = path.join(__dirname, "public");
const zipFilePath = path.join(publicDirectory, "rootx-ai-rover.zip");

if (!fs.existsSync(dataDirectory)) {
  fs.mkdirSync(dataDirectory, { recursive: true });
}

// Seed realistic demo surveys if data store is empty
function seedInitialReports() {
  const sampleReports = [
    {
      id: "rpt-tomatoes-20260829",
      fieldName: "Field 04 - Heirloom Tomato Block",
      crop: "Roma Tomato (Solanum lycopersicum)",
      location: "West Field, Zone 3 (Sub-irrigation Section)",
      notes: "Routine weekly autonomous scan. Heavy localized moisture detected near drainage culvert at Plant 13. Elevated root impedance anomaly suggests early Phytophthora root rot onset. Priority inspection flagged for P12, P13, and P14.",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      summary: {
        plants: 20,
        healthy: 14,
        watch: 4,
        highRisk: 2,
        avgRisk: 28.5,
        highestRiskPlant: 13,
        highestRiskScore: 92
      },
      plants: generateSampleGrid(13, 92, [12, 14, 8, 18])
    },
    {
      id: "rpt-peppers-20260825",
      fieldName: "Field 02 - Bell Pepper Nursery",
      crop: "Bell Pepper (Capsicum annuum)",
      location: "East Tunnel Greenhouse A",
      notes: "Post-transplant root health baseline assessment. All 20 plants surveyed show nominal bio-impedance within 1100-1450 Ω range and optimal moisture (58-66%). No pathological root stress detected.",
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      summary: {
        plants: 20,
        healthy: 19,
        watch: 1,
        highRisk: 0,
        avgRisk: 12.4,
        highestRiskPlant: 9,
        highestRiskScore: 36
      },
      plants: generateSampleGrid(null, null, [])
    },
    {
      id: "rpt-strawberries-20260818",
      fieldName: "Field 07 - High-Density Strawberry Bed",
      crop: "Albion Strawberry",
      location: "South Ridge 2, Raised Beds",
      notes: "Mid-fruiting cycle screening. Localized desiccation detected in peripheral row (Plants 19 and 20) due to blocked micro-emitter nozzle. High impedance with low moisture signature.",
      createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 12).toISOString(),
      summary: {
        plants: 20,
        healthy: 15,
        watch: 3,
        highRisk: 2,
        avgRisk: 24.1,
        highestRiskPlant: 19,
        highestRiskScore: 84
      },
      plants: generateSampleGrid(19, 84, [20, 14, 15])
    }
  ];

  fs.writeFileSync(reportsFile, JSON.stringify(sampleReports, null, 2), "utf8");
}

function generateSampleGrid(hotspotPlant, hotspotRisk, watchPlants = []) {
  const plants = [];
  for (let i = 1; i <= 20; i++) {
    const row = Math.floor((i - 1) / 5) + 1;
    const col = ((i - 1) % 5) + 1;

    let impedance, moisture, ec, temp, humidity, gasVoc, probeForce, riskScore, status, diagnosis, neighbors;

    if (hotspotPlant && i === hotspotPlant) {
      impedance = 590;
      moisture = 89;
      ec = 2.9;
      gasVoc = 94;
      temp = 25.8;
      humidity = 76;
      probeForce = 4.2;
      riskScore = hotspotRisk || 92;
      status = "High Risk";
      diagnosis = "Critical root-zone signature anomaly: Cell membrane breakdown with excessive saturation. Strong indicator of subterranean root rot.";
      neighbors = getAdjacentPlantIds(i);
    } else if (watchPlants.includes(i)) {
      impedance = 820;
      moisture = 78;
      ec = 2.1;
      gasVoc = 48;
      temp = 24.5;
      humidity = 70;
      probeForce = 4.5;
      riskScore = Math.floor(45 + Math.random() * 20);
      status = "Watch";
      diagnosis = "Borderline impedance depression & high moisture. Secondary pathogen spread risk from adjacent hotspot.";
      neighbors = getAdjacentPlantIds(i);
    } else {
      impedance = Math.floor(1150 + Math.random() * 320);
      moisture = Math.floor(55 + Math.random() * 14);
      ec = +(1.1 + Math.random() * 0.4).toFixed(2);
      gasVoc = Math.floor(10 + Math.random() * 15);
      temp = +(22.5 + Math.random() * 2.0).toFixed(1);
      humidity = Math.floor(58 + Math.random() * 10);
      probeForce = +(4.0 + Math.random() * 1.2).toFixed(1);
      riskScore = Math.floor(8 + Math.random() * 18);
      status = "Healthy";
      diagnosis = "Nominal root-zone bio-impedance & balanced aerobic rhizosphere.";
      neighbors = getAdjacentPlantIds(i);
    }

    plants.push({
      id: i,
      name: `Plant ${i}`,
      row,
      col,
      impedance,
      moisture,
      ec,
      gasVoc,
      temp,
      humidity,
      probeForce,
      riskScore,
      status,
      diagnosis,
      inspectNeighbors: status === "High Risk" ? neighbors : []
    });
  }
  return plants;
}

function getAdjacentPlantIds(id) {
  const row = Math.floor((id - 1) / 5);
  const col = (id - 1) % 5;
  const adjacent = [];

  const deltas = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < 4 && nc >= 0 && nc < 5) {
      adjacent.push(nr * 5 + nc + 1);
    }
  }
  return adjacent;
}

if (!fs.existsSync(reportsFile)) {
  seedInitialReports();
} else {
  try {
    const content = fs.readFileSync(reportsFile, "utf8");
    if (!content || JSON.parse(content).length === 0) {
      seedInitialReports();
    }
  } catch (err) {
    seedInitialReports();
  }
}

// In-Memory Rover State for Live Telemetry
const roverState = {
  status: "idle",
  currentPlant: 1,
  targetPlant: 1,
  x: 1,
  y: 1,
  progress: 0,
  batteryVoltage: 12.4,
  batteryPercent: 94,
  wifiRssi: -58,
  ipAddress: "192.168.1.142",
  probeDepthMm: 0,
  probeForceN: 0.0,
  isAutonomousScanning: false,
  lastUpdated: new Date().toISOString(),
  liveReadings: {
    impedance: 1240,
    moisture: 62,
    ec: 1.25,
    temp: 23.2,
    humidity: 61,
    gasVoc: 14,
    riskScore: 12,
    status: "Healthy"
  }
};

app.use(express.json({ limit: "4mb" }));
app.use(express.static(publicDirectory));

function readReports() {
  try {
    return JSON.parse(fs.readFileSync(reportsFile, "utf8"));
  } catch (error) {
    return [];
  }
}

function writeReports(reports) {
  fs.writeFileSync(reportsFile, JSON.stringify(reports, null, 2), "utf8");
}

function makeId() {
  return "rpt-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

function cleanReport(body) {
  const now = new Date().toISOString();

  return {
    id: body.id || makeId(),
    fieldName: String(body.fieldName || "Field 01").trim(),
    crop: String(body.crop || "Unknown crop").trim(),
    location: String(body.location || "Default Zone").trim(),
    notes: String(body.notes || "").trim(),
    createdAt: body.createdAt || now,
    updatedAt: now,
    summary: body.summary || {
      plants: 20,
      healthy: 0,
      watch: 0,
      highRisk: 0,
      avgRisk: 0,
      highestRiskPlant: 1,
      highestRiskScore: 0
    },
    plants: Array.isArray(body.plants) ? body.plants : []
  };
}

// Direct Zip Download Endpoints
app.get(["/api/download-zip", "/download"], (req, res) => {
  // Trigger zip packaging script
  exec(`python "${path.join(__dirname, 'zip_project.py')}"`, (err) => {
    const candidatePaths = [
      path.join(__dirname, "rootx-ai-rover.zip"),
      zipFilePath,
      path.join(process.env.USERPROFILE || "", "Desktop", "rootx-ai-rover.zip")
    ];

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        return res.download(p, "rootx-ai-rover.zip");
      }
    }

    res.status(500).json({ error: "ZIP package being prepared, please try in a moment." });
  });
});

// REST Endpoints for Health & Reports
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "RootX AI Rover Backend",
    version: "4.0.0",
    uptimeSeconds: Math.floor(process.uptime()),
    reportsCount: readReports().length,
    roverStatus: roverState.status,
    time: new Date().toISOString()
  });
});

app.get("/api/reports", (req, res) => {
  const reports = readReports().sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json(reports);
});

app.get("/api/reports/:id", (req, res) => {
  const report = readReports().find(item => item.id === req.params.id);

  if (!report) {
    return res.status(404).json({ error: "Report not found" });
  }

  res.json(report);
});

app.post("/api/reports", (req, res) => {
  const report = cleanReport(req.body);
  const reports = readReports();

  reports.unshift(report);
  writeReports(reports.slice(0, 100));

  res.status(201).json(report);
});

app.delete("/api/reports/:id", (req, res) => {
  const reports = readReports();
  const remaining = reports.filter(item => item.id !== req.params.id);

  if (remaining.length === reports.length) {
    return res.status(404).json({ error: "Report not found" });
  }

  writeReports(remaining);
  res.json({ ok: true, message: `Report ${req.params.id} deleted` });
});

// Real-Time Rover Telemetry API
app.get("/api/rover/telemetry", (req, res) => {
  res.json(roverState);
});

app.post("/api/rover/telemetry", (req, res) => {
  const update = req.body;
  if (!update) {
    return res.status(400).json({ error: "No payload provided" });
  }

  if (update.status) roverState.status = update.status;
  if (typeof update.currentPlant === "number") roverState.currentPlant = update.currentPlant;
  if (typeof update.targetPlant === "number") roverState.targetPlant = update.targetPlant;
  if (typeof update.x === "number") roverState.x = update.x;
  if (typeof update.y === "number") roverState.y = update.y;
  if (typeof update.progress === "number") roverState.progress = update.progress;
  if (typeof update.batteryVoltage === "number") roverState.batteryVoltage = update.batteryVoltage;
  if (typeof update.batteryPercent === "number") roverState.batteryPercent = update.batteryPercent;
  if (typeof update.wifiRssi === "number") roverState.wifiRssi = update.wifiRssi;
  if (update.ipAddress) roverState.ipAddress = update.ipAddress;
  if (typeof update.probeDepthMm === "number") roverState.probeDepthMm = update.probeDepthMm;
  if (typeof update.probeForceN === "number") roverState.probeForceN = update.probeForceN;
  if (typeof update.isAutonomousScanning === "boolean") roverState.isAutonomousScanning = update.isAutonomousScanning;

  if (update.liveReadings) {
    roverState.liveReadings = {
      ...roverState.liveReadings,
      ...update.liveReadings
    };
  }

  roverState.lastUpdated = new Date().toISOString();
  res.json({ ok: true, state: roverState });
});

app.post("/api/rover/command", (req, res) => {
  const { command, params } = req.body;

  if (command === "start_scan") {
    roverState.isAutonomousScanning = true;
    roverState.status = "moving";
    roverState.targetPlant = params?.startPlant || 1;
  } else if (command === "stop_scan") {
    roverState.isAutonomousScanning = false;
    roverState.status = "idle";
  } else if (command === "goto_plant") {
    roverState.targetPlant = params?.plantId || 1;
    roverState.status = "moving";
  } else if (command === "probe_plant") {
    roverState.status = "probing";
    roverState.currentPlant = params?.plantId || roverState.currentPlant;
  } else if (command === "reset_dock") {
    roverState.isAutonomousScanning = false;
    roverState.currentPlant = 1;
    roverState.targetPlant = 1;
    roverState.status = "idle";
    roverState.probeDepthMm = 0;
    roverState.probeForceN = 0;
  }

  roverState.lastUpdated = new Date().toISOString();
  res.json({ ok: true, command, state: roverState });
});

// Fallback SPA routing
app.use((req, res) => {
  res.sendFile(path.join(publicDirectory, "index.html"));
});

app.listen(PORT, () => {
  console.log(`🌱 RootX Autonomous Rover Server running at http://localhost:${PORT}`);
});
