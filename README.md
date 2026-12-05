# Volunteer Passport

A working hackathon prototype for MLAI volunteer onboarding, fair shift allocation and recognition across events.

The Passport includes a Volunteer Credit card. Open `?view=passport&volunteer=alex` for a populated example. The Volunteer workspace also features three Sydney event listings found in the Exa Search Playground and checked against their organisers' pages. **Try demo roster** opens a practice scenario with fictional shifts. **Official listing** opens the real event page.

## Run it

Run `npm ci` and `npm run dev`, then open the URL printed by Vite. Use `npm run build` to create the static site in `dist`. Shift Missions uses React. The surrounding workspace retains its existing HTML, CSS and JavaScript.

## Demo walkthrough

1. Open **Shift Missions** or go directly to `?view=mission`. The organiser dashboard and volunteer phone share the same rehearsal state.
2. Select **Simulate cancellation**. Coverage drops from **2/2** to **1/2** and the next eligible newcomer receives a shift offer.
3. On the phone, select **Accept & start briefing check**. The volunteer answers two role-specific questions with feedback and retry. Passing both restores coverage. In the late branch, the organiser can wait or move to the next candidate. If they wait, the volunteer must pass the check before checking in.
4. On the phone, check in. In the dashboard, verify the completed shift to see Passport points and the **First Shift** badge on the phone.
5. Use **Restart mission** to rehearse again. This resets only the rehearsal. The separate **Volunteer** and **Organiser** workspace views also support shift offers, replies, check-in and credit verification.

## Prototype boundaries

Rosters, scores and profiles use fictional data in the visitor's browser. The two rehearsal panes live in one browser tab and use a shared React state. Rehearsal awards are previewed inside the mission. The role switcher simulates volunteer and organiser views. Passport links carry a user-generated snapshot, not a centrally issued credential. A real pilot needs shared storage, account and role access, notification delivery and signed or server-issued public profiles.

## Tools

- **Codex and GitHub** for development and versioning. **AutoHand** can help test or review an isolated branch.
- **Vercel** deploys the static files using the **Vite** build configured in `vercel.json`. No environment variables are required.
- **Exa** was used to discover public organiser listings. The checked listings are stored as demo content so the app runs without a browser API key. **Prune** can support a future AI-generated game draft for organiser review. The prototype's selection, scores and verification are deterministic.
