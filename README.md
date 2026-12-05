# Volunteer Passport

A working hackathon prototype for MLAI volunteer onboarding, fair shift allocation and recognition across events.

The Passport includes a Volunteer Credit card. Open `?view=passport&volunteer=alex` for a populated example. The Volunteer workspace also features three Sydney event listings found in the Exa Search Playground and checked against their organisers' pages. **Try demo roster** opens a practice scenario with fictional shifts. **Official listing** opens the real event page.

## Run it

Run `npm ci` and `npm run dev`, then open the URL printed by Vite. Use `npm run build` to create the static site in `dist`. Shift Missions uses React. The surrounding workspace retains its existing HTML, CSS and JavaScript.

## Demo walkthrough

1. Open **Shift Missions** or go directly to `?view=mission`. The organiser dashboard and volunteer phone share the same rehearsal state.
2. Select **Simulate cancellation**. Coverage drops from **2/2** to **1/2** and the next eligible newcomer receives a shift offer.
3. Select **Accept & open skills relay**. Arrange the AI Engineer Sydney opening programme, then route simulated guests at the registration desk. Drag the cards or select a card and tap its destination.
4. Complete both rounds to unlock the event pass and restore coverage. The timer is for friendly replay. Only clean runs count towards the displayed personal best.
5. In the organiser pane, use the camera, read the downloaded QR image, or enter the pass code. Only an active pass for the event can check in. The organiser can then verify completed service and award Passport points.
6. Use **Restart mission** to rehearse again. The separate **Volunteer**, **Organiser** and **Passport** workspace views also support the training, pass issuance, check-in and award flow.

The conference rehearsal is based on the [Web Directions programme](https://webdirections.org/ai-engineer/schedule/?schedule_view=list) and [official ticket types](https://register.webdirections.org/ai-engineer-sydney-2026). Staffing assignments, guests and pass codes are fictional.

## Prototype boundaries

Rosters, scores and profiles use fictional data in the visitor's browser. The two rehearsal panes live in one browser tab and use a shared React state. Rehearsal awards are previewed inside the mission. The role switcher simulates volunteer and organiser views. Passport links carry a user-generated snapshot, not a centrally issued credential. Event passes are web cards for local demo check-in. Native Apple Wallet distribution requires a signed pass. A pilot also needs shared storage, organiser access controls and server-side check-in verification.

## Tools

- **Codex and GitHub** for development and versioning. **AutoHand** can help test or review an isolated branch.
- **Vercel** deploys the static files using the **Vite** build configured in `vercel.json`. No environment variables are required.
- **Exa** was used to discover public organiser listings. The checked listings are stored as demo content so the app runs without a browser API key. **Prune** can support a future AI-generated game draft for organiser review. The prototype's selection, scores and verification are deterministic.
