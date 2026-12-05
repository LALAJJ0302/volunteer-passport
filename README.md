# Volunteer Passport

A browser prototype for the Hacks of Kindness MLAI volunteering challenge. It shows role briefings, transparent shift allocation, waitlist coverage and verified volunteer recognition.

## Run locally

Open `index.html` in Chrome, or serve this folder with `python3 -m http.server 8091 --bind 127.0.0.1` and visit http://127.0.0.1:8091. No build step, packages or credentials are required.

## Demo

1. In **Organiser**, click **Send demo offers**. Alex is offered the check-in lead shift, Maya gets the newcomer spot and Jordan gets event floor support.
2. In **Volunteer**, select Alex and confirm the briefing. Then select Maya and confirm hers. The correct choices are the foyer desk and asking the lead. Organiser check-in coverage is now 2/2.
3. As Maya, release the spot. Sam automatically receives the next eligible offer in this demo. Coverage drops to 1/2 until Sam confirms.
4. Select Sam, complete the briefing and check in. Switch to **Organiser** and verify Sam's shift. Sam's passport now shows a completion badge and two volunteer hours.

The demo uses fictional data and browser storage. Notifications and personas are simulated. Reset restores the original demo. There is no sign-in, shared database, live Slack notification, or Roo points integration.

## Hackathon tools

| Tool | Where it fits |
| --- | --- |
| Codex and GitHub | Develop and version the prototype in the personal repository. |
| AutoHand | Optional coding agent for implementation, review or tests. Use the Builder Credits offer if you already plan to activate it. |
| Exa | Optional for a future feature that searches public external resources. The roster uses known applicants and event data. |
| Prune | Optional if a later version calls an LLM to draft role briefings from organiser notes. Keep approval and shift allocation in the application. |
| Vercel | The root is a static site. A deployment can use the Other preset with no build command after the private repo is authorised and contains the prototype. |
