# ParkSense – Smart Parking & Flood Alert System

A responsive, software-only smart parking and flood alert simulation built with React, TypeScript, Vite and Tailwind CSS.

## Requirements
- Node.js 18.18+ (Node.js 20 LTS recommended)
- npm
- A modern browser

## Run locally
1. Extract the `ParkSense` project folder.
2. Open the folder in VS Code, WebStorm, or another editor.
3. Open a terminal **inside the ParkSense folder**.
4. Install dependencies:

   ```bash
   npm install
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open the local URL printed in the terminal (normally `http://localhost:5173`).

## Production build
```bash
npm run build
npm run preview
```

## Features
- Dashboard with total, available, occupied, reserved and flood-blocked counts.
- 20 clickable parking spaces across Zone A and Zone B, status filters and slot search.
- Booking form with vehicle number validation, vehicle category, duration, confirmation and cancellation.
- Simulated rainfall (mm) and water depth (cm), configurable thresholds and flood risk.
- Automatic blocking of available slots when the water threshold is reached; blocked spaces are excluded from recommendations and booking.
- Smart recommendations filtered by vehicle type.
- Admin status controls and vehicle entry/exit simulation.
- In-app notifications for reservations, cancellations, status updates and flood warnings.
- Browser `localStorage` persistence and reset-demo control.

## Demo notes
- All readings and events are simulated in the browser. No sensors, server, database, paid API or network service is required.
- The optional Google Fonts import is only for typography; the app uses system fallbacks if unavailable.
- Data is stored in the current browser on the current device. Clearing browser site data will clear the saved demo state.
- This is an educational prototype, not a certified real-world flood warning or parking control system.
