# Circuit

Global hackathon, startup summit, demo day, and builder-night tracker.

## What It Tracks
- **Live Public Feeds**: Aggregates real-time events across 10 global Luma city hubs (`sf`, `nyc`, `london`, `singapore`, `bengaluru`, `tokyo`, `berlin`, `dubai`, `paris`, `toronto`) and open/upcoming hackathons from Devpost via `/api/events` (Node.js runtime with 10-minute revalidation).
- **Verified 2027 Directory**: Curated global schedule spanning ETHGlobal, MLH, DoraHacks, Web Summit, Slush, TechCrunch Disrupt, VivaTech, TOKEN2049, GITEX AI Asia, Africa Tech Summit, SXSW, and regional hackathons (including Nepal, India, Brazil, Kenya, Europe, North America, and Asia).
- **URL Importer (`/api/import`)**: Paste any public Luma, Devpost, DoraHacks, Eventbrite, or conference URL to extract OpenGraph and JSON-LD `Event` metadata directly into your tracker (with SSRF hostname/IP checks).
- **Interactive World Atlas**: Real Natural Earth projection (`d3-geo` + `world-atlas`) with clickable countries, city hub markers, hover tooltips, and zoom controls.
- **Personal Pipeline & Calendar**: Browser-persisted tracking stages (`Watching`, `Registered`, `Team Forming`, `Submitted`, `Attended`), notes, 5-item prep checklists, 3-event comparison matrix, monthly calendar view, JSON backup/restore, CSV export, and `.ics` calendar downloads.
- **People & Organizations**: Live host, organizer, startup community, and ecosystem directory computed from indexed events.

## Local Development

```bash
npm install
npm run dev
```

Build check:

```bash
npx tsc --noEmit
npm run build
```
