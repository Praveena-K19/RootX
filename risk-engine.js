/**
 * RootX Agricultural Intelligence Platform
 * Multi-Modal Rhizosphere Risk Analysis Engine
 *
 * Combines 4-electrode bio-impedance sensing, capacitive volumetric moisture,
 * electrical conductivity (EC), ambient micro-climate, and anaerobic VOC gas signals.
 */

const RiskEngine = (() => {
  // Agronomic baseline reference ranges
  const THRESHOLDS = {
    impedance: {
      criticalLow: 700,    // Ω: Severe membrane lysis / electrolyte leakage (Root rot)
      warningLow: 950,     // Ω: Mild stress / early tissue degradation
      nominalMin: 1100,    // Ω: Healthy root zone lower bound
      nominalMax: 1650,    // Ω: Healthy root zone upper bound
      warningHigh: 2100,   // Ω: Dry soil / root contraction
      criticalHigh: 2600   // Ω: Severe desiccation / moisture deficit
    },
    moisture: {
      criticalLow: 30,     // %: Severe drought
      warningLow: 45,      // %: Sub-optimal dry
      optimalMin: 55,      // %: Field capacity lower bound
      optimalMax: 72,      // %: Field capacity upper bound
      warningHigh: 80,     // %: Waterlogged risk
      criticalHigh: 88     // %: Saturated / anaerobic condition
    },
    ec: {
      nominalMax: 1.8,     // mS/cm
      warningHigh: 2.3,    // mS/cm
      criticalHigh: 2.8    // mS/cm (Excessive ion leakage or salinity)
    },
    gasVoc: {
      nominalMax: 25,      // ppm
      warningHigh: 50,     // ppm
      criticalHigh: 75     // ppm (Anaerobic decay volatile signature)
    }
  };

  /**
   * Calculates Root Health Risk Score (0 - 100%) and categorizes status
   * @param {Object} data Sensor readings
   * @returns {Object} { riskScore, status, diagnosis, anomalyType, breakdown, recommendations }
   */
  function analyzePlant(data) {
    const {
      impedance = 1250,
      moisture = 60,
      ec = 1.2,
      gasVoc = 15,
      temp = 23,
      humidity = 60,
      probeForce = 4.0
    } = data;

    let penalty = 0;
    const breakdown = [];
    let anomalyType = "Nominal";
    let diagnosis = "Root-zone bio-impedance and environmental conditions are in optimal physiological balance.";
    const recommendations = [];

    // 1. Root Impedance & Moisture Correlation Analysis (Core RootX Innovation)
    if (moisture > 78 && impedance < 750) {
      // Waterlogged root rot signature
      penalty += 55;
      anomalyType = "Root Membrane Breakdown (Rot/Necrosis)";
      breakdown.push({
        metric: "Bio-Impedance Collapse",
        weight: "+55%",
        detail: `Low impedance (${impedance} Ω) combined with high saturation (${moisture}%) indicates electrolyte leakage from damaged root cells.`
      });
      recommendations.push("Inspect root crown for browning/soft rot (Phytophthora / Pythium risk).");
      recommendations.push("Halt localized irrigation in this sector immediately.");
    } else if (impedance < 900) {
      penalty += 28;
      breakdown.push({
        metric: "Low Impedance Warning",
        weight: "+28%",
        detail: `Impedance (${impedance} Ω) is below nominal baseline.`
      });
      recommendations.push("Monitor moisture drainage and check for early root stress.");
    } else if (moisture < 40 && impedance > 2100) {
      // Desiccation / dry root shrinkage
      penalty += 45;
      anomalyType = "Root Desiccation / Shrinkage";
      breakdown.push({
        metric: "Desiccation Signature",
        weight: "+45%",
        detail: `High impedance (${impedance} Ω) with dry soil (${moisture}%) indicates reduced root contact and moisture deficit.`
      });
      recommendations.push("Check drip emitter for clogging or pressure drop.");
      recommendations.push("Apply localized supplemental irrigation.");
    } else if (impedance > 1850) {
      penalty += 20;
      breakdown.push({
        metric: "Elevated Impedance",
        weight: "+20%",
        detail: `Impedance (${impedance} Ω) is above typical range.`
      });
    }

    // 2. Electrical Conductivity (EC) Stress
    if (ec >= THRESHOLDS.ec.criticalHigh) {
      penalty += 22;
      breakdown.push({
        metric: "High Rhizosphere EC",
        weight: "+22%",
        detail: `Elevated EC (${ec} mS/cm) suggests heavy ion concentration or necrotic cell leakage.`
      });
      recommendations.push("Check for localized fertilizer accumulation or root decay ion flush.");
    } else if (ec >= THRESHOLDS.ec.warningHigh) {
      penalty += 12;
      breakdown.push({
        metric: "Moderate EC Elevation",
        weight: "+12%",
        detail: `EC (${ec} mS/cm) is slightly above baseline.`
      });
    }

    // 3. Anaerobic Gas / Soil VOC Signature
    if (gasVoc >= THRESHOLDS.gasVoc.criticalHigh) {
      penalty += 25;
      breakdown.push({
        metric: "Anaerobic Soil VOCs",
        weight: "+25%",
        detail: `High VOC level (${gasVoc} ppm) indicates active anaerobic microbial activity / decomposition.`
      });
      recommendations.push("Perform soil core aeration to break subsurface compaction.");
    } else if (gasVoc >= THRESHOLDS.gasVoc.warningHigh) {
      penalty += 12;
      breakdown.push({
        metric: "Mild VOC Elevation",
        weight: "+12%",
        detail: `VOC reading (${gasVoc} ppm) suggests reduced soil aeration.`
      });
    }

    // 4. Probe Insertion Load Safety (HX711 Force)
    if (probeForce > 9.0) {
      breakdown.push({
        metric: "High Soil Hardpan Resistance",
        weight: "Safety Notice",
        detail: `Insertion resistance (${probeForce} N) indicates hardpan layer or root obstruction.`
      });
    }

    // Normalize final risk score
    const riskScore = Math.min(100, Math.max(4, Math.round(penalty)));

    // Categorize
    let status = "Healthy";
    if (riskScore >= 70) {
      status = "High Risk";
      diagnosis = `Critical root-zone signature anomaly (${anomalyType}). Immediate agronomist inspection required.`;
    } else if (riskScore >= 35) {
      status = "Watch";
      diagnosis = `Sub-optimal root-zone parameters detected. Monitor trend on next rover pass.`;
    }

    if (recommendations.length === 0) {
      recommendations.push("Maintain standard irrigation and nutrient dosing schedule.");
      recommendations.push("No immediate manual intervention needed.");
    }

    return {
      riskScore,
      status,
      anomalyType,
      diagnosis,
      breakdown,
      recommendations
    };
  }

  /**
   * Identifies 4-way orthogonal adjacent neighbors in 4x5 grid (20 plants)
   * @param {number} plantId 1 to 20
   * @returns {number[]} Array of neighbor plant IDs
   */
  function getAdjacentPlantIds(plantId) {
    const row = Math.floor((plantId - 1) / 5);
    const col = (plantId - 1) % 5;
    const neighbors = [];

    const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of offsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < 4 && nc >= 0 && nc < 5) {
        neighbors.push(nr * 5 + nc + 1);
      }
    }
    return neighbors;
  }

  /**
   * Evaluates entire 20-plant grid and calculates summary metrics
   * @param {Array} plants Array of 20 plant objects
   */
  function summarizeGrid(plants) {
    let healthyCount = 0;
    let watchCount = 0;
    let highRiskCount = 0;
    let totalRisk = 0;
    let highestRiskPlant = 1;
    let highestRiskScore = -1;

    const enrichedPlants = plants.map((plant) => {
      const analysis = analyzePlant(plant);
      const isHighRisk = analysis.status === "High Risk";
      const isWatch = analysis.status === "Watch";

      if (isHighRisk) highRiskCount++;
      else if (isWatch) watchCount++;
      else healthyCount++;

      totalRisk += analysis.riskScore;

      if (analysis.riskScore > highestRiskScore) {
        highestRiskScore = analysis.riskScore;
        highestRiskPlant = plant.id;
      }

      const neighbors = getAdjacentPlantIds(plant.id);

      return {
        ...plant,
        ...analysis,
        inspectNeighbors: isHighRisk ? neighbors : []
      };
    });

    // Mark neighbor priority inspection on adjacent plants
    enrichedPlants.forEach((p) => {
      if (p.status === "High Risk") {
        p.inspectNeighbors.forEach((nid) => {
          const neighbor = enrichedPlants.find((np) => np.id === nid);
          if (neighbor && neighbor.status !== "High Risk") {
            neighbor.neighborAlert = `Priority watch: Adjacent to High Risk Plant ${p.id}`;
          }
        });
      }
    });

    const avgRisk = +(totalRisk / (plants.length || 1)).toFixed(1);

    return {
      plants: enrichedPlants,
      summary: {
        plants: enrichedPlants.length,
        healthy: healthyCount,
        watch: watchCount,
        highRisk: highRiskCount,
        avgRisk,
        highestRiskPlant,
        highestRiskScore
      }
    };
  }

  return {
    THRESHOLDS,
    analyzePlant,
    getAdjacentPlantIds,
    summarizeGrid
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = RiskEngine;
}
