# Volunteer Passport

A working hackathon prototype for MLAI volunteer onboarding, fair shift allocation and recognition across events.

The Passport includes a Volunteer Credit card. Open `?view=passport&volunteer=alex` for a populated example. The Volunteer workspace also features three Sydney event listings found in the Exa Search Playground and checked against their organisers' pages. **Try demo roster** opens a practice scenario with fictional shifts. **Official listing** opens the real event page.

## Run it

Open `index.html` or run `python3 -m http.server 8091 --bind 127.0.0.1` and visit http://127.0.0.1:8091. The app uses plain HTML, CSS and JavaScript. It has no packages or API keys.

## Demo walkthrough

1. In **Volunteer**, select **Maya Patel** and click **Apply to volunteer**.
2. In **Organiser**, review the ranked applicants and click **Send suggested offers**. Alex is offered lead, Maya the newcomer shift, and the highest-ranked eligible applicant the floor shift.
3. As Maya, open **Game** and finish the three role scenarios. Try one wrong answer to see coaching and a retry. Completing the game confirms the shift and records the first-try score.
4. In **Volunteer**, check in. In **Organiser**, choose any earned contributions and click **Verify shift and award points**.
5. Open **Awards** to see the badge and tier. In **Passport**, check the event history, skills, game score and hours. Switch to **AI Skills Workshop** to see that the same Passport carries over.
6. For the waitlist demo, release Maya's shift before she checks in. Sam gets an offer and coverage is restored once Sam completes the game.
7. In **Passport**, choose **Create shareable Passport link** to open a read-only snapshot. Only share a snapshot you are comfortable passing along.

## Prototype boundaries

Rosters, scores and profiles use fictional data in the visitor's browser. The role switcher simulates volunteer and organiser views. Passport links carry a user-generated snapshot, not a centrally issued credential. A real pilot needs shared storage, account and role access, notification delivery and signed or server-issued public profiles.

## Tools

- **Codex and GitHub** for development and versioning. **AutoHand** can help test or review an isolated branch.
- **Vercel** deploys the static files using the **Other** framework preset. No build command or environment variables are required.
- **Exa** was used to discover public organiser listings. The checked listings are stored as demo content so the app runs without a browser API key. **Prune** can support a future AI-generated game draft for organiser review. The prototype's selection, scores and verification are deterministic.
