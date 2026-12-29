# VoltFlow | Sustainable Mobility

[Open the VoltFlow simulator](https://3bdullah-X.github.io/VoltFlow/)

Which electric bus should charge first when a charger fails? VoltFlow compares three ways to schedule nine buses at Lusail Bus Station over 30 minutes. All journeys and passenger counts are synthetic.

For offline use, download and extract this repository and open `index.html`. The hackathon submission also includes a standalone `VoltFlow.html`. Neither version requires a backend, API token or login.

## What to try

1. Choose Charger outage. At 48°C and 140% demand there are 382 people. Two chargers operate at a combined 240 kW. Check B08 in the timeline. With 52 riders aboard it needs one minute of charging before minute eight.
2. Change the timeline between Battery, Deadline and VoltFlow. They send 164, 260 and 277 passengers away on time, respectively. Their grid draws are 96, 98 and 106 kWh. The optimizer achieves more departures than battery-first here, using more electricity. This is a service result, not proof of energy or carbon savings.
3. Protect B01 in VoltFlow. Seven buses can leave instead of six but the passenger count drops to 261. That setting gives the dispatcher a choice when a quiet route needs service.
4. Reset. In the AI panel disable the forecast margin. B08 starts with 54 kWh and is predicted to use 22.8485 kWh. With no extra charge it would finish at 29.955 kWh in our simulated outcome, below the 30 kWh reserve. Restore the margin to give B08 one minute of charging. The separate check gives no credit for trips that breach the reserve.
5. Reset, set 30°C, 150% demand and a 120 kW limit. Each policy draws exactly 54 kWh in this window. The same grid input gets 233, 308 and 344 riders away on time. Onboard starting energy varies by bus. Do not extrapolate from this single case to real operating savings.

## Technical explanation

The predictor fits ordinary least squares in JavaScript on 1,200 generated journeys, using a fixed random seed. Its seven inputs are a constant, km, travel hours, km times passenger fraction, km times a squared heat index, travel hours times that index, and excess minutes beyond two per km. The heat index is max(0, °C minus 25) divided by 23, then squared. Measured synthetic energy includes bounded random noise. The 300 held-out journeys use a different seed and the same generating assumptions. That makes this an internal consistency check only. Compare mean absolute errors of 0.758 kWh and 2.693 kWh for a fixed kWh/km estimate.

At each fixed 120 kW port, one minute draws 2 kWh from the grid. At 95% efficiency the pack receives 1.9 kWh. Packs start with 34–56 kWh out of 300 kWh, a deliberate stress test. Requested minutes are the ceiling of the positive shortfall between predicted trip consumption times 1.08 plus 30 kWh reserve and the starting energy, divided by 1.9. A bus already ready requires no port.

The engine builds one non-interruptible booking per selected bus. All buses are present at minute zero. Lowest battery and earliest deadline greedily place each feasible bus on the earliest free port. VoltFlow searches assignments and skips in deadline order, ignoring equivalent ports. For any chosen set on one port, earliest deadline order is sufficient because all jobs are available at the start. The primary objective is the most riders leaving on time, followed by more buses and then fewer charging minutes. Protection adds 1,000 points for one bus, larger than the maximum 630 passengers. This bonus is excluded from results. The independent simulation checks reserves after planning and does not supply trip outcomes to the scheduler.

Passenger-km per kWh divides rider distance on successful trips by simulated battery consumption for those trips. Grid kWh counts energy taken from chargers only during the 30-minute window. The tool assumes one uninterrupted charging rate, no changeover time, no arrivals after the start, no return trips and no passenger reassignment. It models a demand surge, not a live Metro timetable. Charging settings are assumptions, not Lusail equipment ratings.

## Reproduce

Open index.html in this folder to use the separate sources. With Node.js, run node tests.cjs to check 504 parameter combinations and regenerate scenario-tests.csv. Run node build.cjs to regenerate a single file. No npm dependencies are needed. VoltFlow-data.csv includes simulated train and test rows. VoltFlow-comparison.csv is the default outage export with bus details. Policy totals repeat on each bus row, so do not sum those columns across rows.

The sweep varies seven temperatures, six demand levels, four charger counts and three power limits on the same fleet. Some settings share the same effective capacity. VoltFlow serves more riders than battery-first in 376 cases and matches it in 128. It beats deadline-first in 196 and ties in 308. It draws more grid energy than battery-first in 341 cases and the same in 163. No default-margin planned trip failed the simulated reserve check across this sweep. This does not establish real-world reliability. A pilot would first compare predictions with anonymized actual route energy, temperature, dwell times and passenger counts. Dispatchers would review suggestions without changing operations.

## Sources and provenance

- Qatar Ministry of Transport, Bus Stations, Lusail section. Three charging units, nine routes and capacity for 40 buses per hour. https://www.mot.gov.qa/en/land-transport/public-bus-infrastructure-program/bus-stations
- Alarrouqi, Bayhan and Al-Fagih (2024), An assessment of the energy performance of battery-electric buses in hot environments, especially sections 4.3 and 4.5. https://doi.org/10.1016/j.segan.2024.101352
- Qatar Ministry of Transport, Qatar Electric Bus Transition Plan. https://mot.gov.qa/en/land-transport/Qatar-Electric-Bus-Transition-Plan

The local study informed the direction and scale of heat effects. The software generates all individual observations. It does not reproduce the researchers’ raw data. The three policies are simulation benchmarks and do not describe the operator’s current practice.
