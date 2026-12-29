# AI prompts and development record

The following task summaries cover this ChatGPT conversation. The editable usage log is the place to document additional team activity and member-specific decisions.

1. Read the supplied Qatar hackathon kit and compare distinctive sustainable mobility ideas under the time limit. A proposal to rearrange university course sections was rejected.
2. Explore future Qatar problems involving EVs, Metro services and electric buses. The user selected VoltFlow, which coordinates charging for a future electric bus service.
3. Implement the chosen idea and prioritize the team plan deadline. Leave basic team identity and membership details for the team.
4. Prioritize the progress screenshot and final ZIP. Build a working simulator, editable presentation and usage log using the supplied templates. Include sources, data, demonstration material and reproducible tests.

## Changes during development

The early discussion suggested Python, Streamlit and a random forest. The delivered prototype uses JavaScript in a local browser so judges need no API key, login or Python installation. The small regression is inspectable. Its calibration is synthetic. The exact search covers nine buses, a size small enough to demonstrate in a browser.

The conceptual 2035 example included arbitrary performance numbers. None were used as results. Instead the software compares three dispatch strategies on identical synthetic data and includes a sensitivity sweep. The earliest-deadline benchmark is often competitive. Extra grid use is disclosed alongside gains in service.

Testing found that the raw B08 prediction could leave the bus 0.045 kWh below reserve. The prototype includes a switch to test the 8% forecast margin and a separate outcome check. The margin is illustrative. The team must confirm its own decisions and any further edits before submission.
