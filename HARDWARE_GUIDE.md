# 🌱 RootX AI Rover — Hardware & Circuit Engineering Guide

## 1. Hardware Architecture Overview

```
                      +-----------------------------+
                      |   12V LiPo Rechargeable     |
                      |   Battery Pack              |
                      +--------------+--------------+
                                     |
                         +-----------+-----------+
                         | LM2596 Step-Down (5V) |
                         +-----------+-----------+
                                     |
              +----------------------+----------------------+
              |                                             |
   +----------+-----------+                      +----------+-----------+
   |   ESP32 DevKit V1    |                      | TB6612FNG Driver     |
   |   Microcontroller    |<---[PWM / Direction]-| & 4WD DC Motors      |
   +----+-----+-----+-----+                      +----------------------+
        |     |     |
        |     |     +---[1-Wire GPIO 4]---------> DHT22 Ambient Temp/Hum
        |     |
        |     +---[SPI GPIO 18, 19]-------------> HX711 Load Cell Amplifier
        |                                         (Insertion Force Guard)
        |
        +---[I2C SDA:21, SCL:22]----------------> ADS1115 16-Bit ADC
                                                        |
                 +--------------------------------------+--------------------------------------+
                 |                                      |                                      |
       [Diff A0 - A1]                                 [A2]                                   [A3]
 4-Electrode Bio-Impedance                      Capacitive Soil                       Soil EC / Salinity
 Rhizosphere Probe Array                        Moisture Sensor                       & Anaerobic VOC
```

---

## 2. 4-Electrode Bio-Impedance Sensor Theory (Core Innovation)

Standard two-prong moisture/resistance sensors suffer from **electrode polarization impedance** and contact resistance variations at the metal-soil boundary.

**RootX uses a 4-Electrode Wenner Array arrangement:**
1. **Outer Electrodes ($E_1, E_4$):** A constant AC micro-current ($I_{injected} \approx 100\ \mu\text{A}$ at $1\ \text{kHz}$) is injected through the soil rhizosphere.
2. **Inner Electrodes ($E_2, E_3$):** Measure the differential potential drop ($\Delta V$) across pure root-zone tissue via the high-impedance ADS1115 differential ADC (`A0 - A1`).
3. **Impedance Calculation:**
   $$Z_{\text{rhizosphere}} = \frac{\Delta V}{I_{\text{injected}}}$$

### Agronomic Diagnostic Signatures:
- **Healthy Root Zone:** Intact cellular lipid bilayer membranes maintain electrical resistance ($Z \approx 1100 - 1650\ \Omega$) with optimal moisture ($55 - 72\%$).
- **Subterranean Root Rot (*Phytophthora* / *Pythium*):** Cell membrane degradation causes cytoplasmic ion leakage into surrounding soil, resulting in a steep collapse in impedance ($Z < 700\ \Omega$) under waterlogged conditions ($>80\%$ moisture).
- **Desiccation / Root Shrinkage:** High resistance ($Z > 2200\ \Omega$) under dry soil conditions ($<35\%$).

---

## 3. Pin Mapping & Wiring Table

| Peripheral | Component Pin | ESP32 GPIO | Voltage | Description |
| :--- | :--- | :--- | :--- | :--- |
| **ADS1115 ADC** | VDD | 3.3V / 5V | 3.3V | Power |
| | GND | GND | 0V | Ground |
| | SCL | GPIO 22 | 3.3V | I2C Clock |
| | SDA | GPIO 21 | 3.3V | I2C Data |
| **HX711 Load Cell** | VCC | 5V | 5V | Power |
| | GND | GND | 0V | Ground |
| | DT (DOUT) | GPIO 18 | 3.3V | Serial Data |
| | SCK (CLK) | GPIO 19 | 3.3V | Serial Clock |
| **DHT22** | VCC | 3.3V | 3.3V | Power |
| | DATA | GPIO 4 | 3.3V | 1-Wire with 10k pull-up |
| | GND | GND | 0V | Ground |
| **TB6612FNG Motors** | VM | 12V LiPo | 12V | Motor Power |
| | VCC | 5V | 5V | Logic Power |
| | PWMA | GPIO 25 | 3.3V | Left Motor PWM Speed |
| | AIN1 | GPIO 26 | 3.3V | Left Motor Direction 1 |
| | AIN2 | GPIO 27 | 3.3V | Left Motor Direction 2 |
| | PWMB | GPIO 14 | 3.3V | Right Motor PWM Speed |
| | BIN1 | GPIO 12 | 3.3V | Right Motor Direction 1 |
| | BIN2 | GPIO 13 | 3.3V | Right Motor Direction 2 |
| | STBY | GPIO 33 | 3.3V | Standby Enable (HIGH) |
| **Probe Actuator** | PWM | GPIO 32 | 3.3V | Linear Actuator Speed |
| | DIR | GPIO 15 | 3.3V | Actuator Direction |

---

## 4. Mechanical Root Protection Safety Guard (HX711)

During probe insertion:
- The rover lowers the 4-pin probe array vertically into the top 65 mm of root crown soil.
- The **HX711 load cell** continuously samples the insertion load force.
- If the force exceeds **9.5 N**, the ESP32 safety watchdog immediately reverses the actuator to prevent damage to major structural woody root taproots or hardpan stones.
