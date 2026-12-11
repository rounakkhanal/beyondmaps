# Worldwise — Intelligent Global Map (Prototype)

A map-first React + TypeScript-ready foundation for a community-powered global information map. The current implementation uses React + JavaScript, Vite and MapLibre GL JS.

## What is included

- Interactive MapLibre map centred on Kathmandu Valley.
- OpenFreeMap Liberty style with OpenStreetMap attribution.
- Seven independently switchable information layers.
- Search across the sample records.
- Clickable location markers and location profiles.
- Map/list view toggle.
- Community contribution form with a local moderation-preview state.
- Map assistant preview with explicit data limitations.
- Responsive desktop and mobile layouts.

## Run locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

To create a production build:

```bash
npm run build
npm run preview
```

## Important prototype limitations

This is a front-end prototype, not a production data platform. The sample records in `src/data.js` are illustrative research candidates and placeholders. They are deliberately marked unverified; some entries are fictional examples. Do not present them as verified environmental findings, active organisations, confirmed services, or endangered cultural practices.

The contribution form currently demonstrates the user flow only; it does not persist or transmit submissions. The assistant is a UI preview and is not connected to an LLM or a verified dataset. Authentication, moderation workflows, media storage, admin tools, spatial database, server APIs, analytics, and historical datasets still need implementation.

## Suggested production architecture

- Frontend: React, TypeScript, Tailwind CSS, MapLibre GL JS.
- API: Node.js + Express with validation and role-based access control.
- Database: PostgreSQL + PostGIS.
- Media: object storage with moderation and consent metadata.
- Search: PostgreSQL full-text search initially; dedicated search service when needed.
- AI: retrieval over approved platform records and trusted connected datasets, with citations, dates, geographic scope and uncertainty.
- Data model: countries, administrative boundaries, places, observations, issues, organisations, initiatives, evidence sources, contributions, users, moderation decisions and temporal snapshots.

## Data and privacy principles

1. Store observation date, source, licence, geographic precision and verification state for every factual record.
2. Separate a reported issue from a confirmed finding.
3. Do not generalise a single report to an entire district or region.
4. Restrict precision for sensitive wildlife habitats and private individuals.
5. Obtain consent before publishing identifiable people, personal contact details or community knowledge.
6. Respect the terms, attribution and usage limits of map tile and data providers.
7. Keep contributor identity private by default and provide moderation/audit trails.

## Project structure

```text
worldwise-map/
  index.html
  package.json
  src/
    App.jsx
    data.js
    main.jsx
    styles.css
```

## Next development milestone

Connect the UI to a PostGIS-backed API and replace the sample records with properly sourced, permissioned and locally verified Kathmandu Valley data. Then add authentication, contribution persistence, moderation and a grounded AI retrieval service.
