/**
 * RootX Agricultural Intelligence Platform
 * Autonomous Rover Operations & Probing Controller
 *
 * Coordinates waypoint mission navigation, progressive downward probe insertion (mm),
 * mechanical load cell force safety monitoring, and live telemetry sync with the backend.
 */

const RoverController = (() => {
  let state = {
    status: "idle", // "idle" | "moving" | "probing" | "analyzing"
    currentPlant: 1,
    targetPlant: 1,
    progress: 0,
    batteryVoltage: 12.4,
    batteryPercent: 94,
    wifiRssi: -58,
    ipAddress: "192.168.1.142",
    probeDepthMm: 0,
    probeForceN: 0.0,
    isAutonomousScanning: false
  };

  let scanTimer = null;
  let probeAnimInterval = null;
  let onTelemetryUpdateCallback = null;
  let onPlantScanCompletedCallback = null;

  function init(onTelemetryUpdate, onPlantScanCompleted) {
    onTelemetryUpdateCallback = onTelemetryUpdate;
    onPlantScanCompletedCallback = onPlantScanCompleted;
    fetchServerTelemetry();

    // Periodic telemetry sync (every 3 seconds)
    setInterval(fetchServerTelemetry, 3000);
  }

  async function fetchServerTelemetry() {
    try {
      const res = await fetch("/api/rover/telemetry");
      if (res.ok) {
        const data = await res.json();
        state = { ...state, ...data };
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
      }
    } catch (err) {
      // Standalone / client-only fallback
    }
  }

  async function syncStateToBackend(overrideState) {
    const payload = { ...state, ...overrideState };
    try {
      await fetch("/api/rover/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      // Offline fallback
    }
  }

  /**
   * Starts autonomous grid scan from Plant 1 to Plant 20
   */
  function startAutonomousScan(plantsList) {
    if (state.isAutonomousScanning) return;

    state.isAutonomousScanning = true;
    state.status = "moving";
    state.currentPlant = 1;
    state.progress = 0;
    
    if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
    syncStateToBackend(state);

    runScanStep(1, plantsList);
  }

  function stopScan() {
    if (scanTimer) clearTimeout(scanTimer);
    if (probeAnimInterval) clearInterval(probeAnimInterval);
    state.isAutonomousScanning = false;
    state.status = "idle";
    state.probeDepthMm = 0;
    state.probeForceN = 0;
    if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
    syncStateToBackend(state);
  }

  /**
   * Simulates vertical probe downward insertion into root-zone soil (in millimeters)
   */
  function animateProbeInsertion(targetDepthMm, targetForceN, onComplete) {
    let currentDepth = 0;
    const step = 5; // 5 mm increment
    const intervalTime = 60; // ms

    if (probeAnimInterval) clearInterval(probeAnimInterval);

    probeAnimInterval = setInterval(() => {
      currentDepth += step;
      if (currentDepth >= targetDepthMm) {
        currentDepth = targetDepthMm;
        clearInterval(probeAnimInterval);
        state.probeDepthMm = currentDepth;
        state.probeForceN = targetForceN;
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
        if (onComplete) onComplete();
      } else {
        state.probeDepthMm = currentDepth;
        state.probeForceN = +((currentDepth / targetDepthMm) * targetForceN).toFixed(1);
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
      }
    }, intervalTime);
  }

  /**
   * Simulates probe upward retraction back to ground clearance (0 mm)
   */
  function animateProbeRetraction(onComplete) {
    let currentDepth = state.probeDepthMm;
    const step = 8;
    const intervalTime = 40;

    if (probeAnimInterval) clearInterval(probeAnimInterval);

    probeAnimInterval = setInterval(() => {
      currentDepth -= step;
      if (currentDepth <= 0) {
        currentDepth = 0;
        clearInterval(probeAnimInterval);
        state.probeDepthMm = 0;
        state.probeForceN = 0.0;
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
        if (onComplete) onComplete();
      } else {
        state.probeDepthMm = currentDepth;
        state.probeForceN = +(state.probeForceN * 0.7).toFixed(1);
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
      }
    }, intervalTime);
  }

  function runScanStep(plantId, plantsList) {
    if (!state.isAutonomousScanning || plantId > 20) {
      // Completed all 20 grid locations
      state.isAutonomousScanning = false;
      state.status = "idle";
      state.progress = 100;
      state.currentPlant = 20;
      state.probeDepthMm = 0;
      state.probeForceN = 0.0;
      if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
      syncStateToBackend(state);
      return;
    }

    state.currentPlant = plantId;
    state.status = "moving";
    state.probeDepthMm = 0;
    state.probeForceN = 0.0;
    state.progress = Math.round(((plantId - 1) / 20) * 100);
    if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
    syncStateToBackend(state);

    // Rover transit to next waypoint
    scanTimer = setTimeout(() => {
      if (!state.isAutonomousScanning) return;

      // Deploying probe into root zone (with progressive depth telemetry)
      state.status = "probing";
      const targetForce = +(3.8 + Math.random() * 1.5).toFixed(1);
      
      animateProbeInsertion(65, targetForce, () => {
        if (!state.isAutonomousScanning) return;

        // Analyzing bio-impedance & multi-modal sensor signals
        state.status = "analyzing";
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);

        const currentPlantData = plantsList.find(p => p.id === plantId);
        if (onPlantScanCompletedCallback && currentPlantData) {
          onPlantScanCompletedCallback(currentPlantData);
        }

        scanTimer = setTimeout(() => {
          if (!state.isAutonomousScanning) return;

          // Retract probe smoothly
          animateProbeRetraction(() => {
            if (!state.isAutonomousScanning) return;
            runScanStep(plantId + 1, plantsList);
          });
        }, 1000);
      });
    }, 1100);
  }

  /**
   * Probes a single designated plant location
   */
  function probeSinglePlant(plantId, plantData) {
    state.currentPlant = plantId;
    state.status = "moving";
    state.probeDepthMm = 0;
    state.probeForceN = 0.0;
    if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);

    setTimeout(() => {
      state.status = "probing";
      const targetForce = +(4.0 + Math.random() * 1.2).toFixed(1);
      
      animateProbeInsertion(65, targetForce, () => {
        state.status = "analyzing";
        if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
        
        if (onPlantScanCompletedCallback && plantData) {
          onPlantScanCompletedCallback(plantData);
        }

        setTimeout(() => {
          animateProbeRetraction(() => {
            state.status = "idle";
            if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
          });
        }, 1200);
      });
    }, 1000);
  }

  function returnToDock() {
    stopScan();
    state.currentPlant = 1;
    state.targetPlant = 1;
    state.progress = 0;
    state.status = "idle";
    state.probeDepthMm = 0;
    state.probeForceN = 0.0;
    if (onTelemetryUpdateCallback) onTelemetryUpdateCallback(state);
    syncStateToBackend(state);
  }

  return {
    init,
    getState: () => state,
    startAutonomousScan,
    stopScan,
    probeSinglePlant,
    returnToDock,
    fetchServerTelemetry
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = RoverController;
}
