# Inventory Management System

An inventory platform for tracking products, stock levels, categories, low-stock alerts, and stock movement history. The app uses a protected JWT cookie session, a Next.js App Router frontend, and server-side SQLite storage through Node's built-in `node:sqlite` module.

## Tech Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS
- Server-side SQLite via `node:sqlite`
- JWT auth with bcrypt password hashing
- Zod validation

## Features

- Login and registration with protected dashboard routes
- Dashboard summary cards for total products, total stock value, low stock count, and category count
- Product CRUD with SKU, category, price, quantity, and low stock threshold
- Stock in and stock out updates with reason notes
- Low stock alerts on the dashboard and product list
- Category management
- Search and filter by name, SKU, category, and stock status
- Stock movement history
- CSV export of the product list

## Demo Account

- Email: `admin@inventory.local`
- Password: `Admin123!`

## Environment Variables

Create a `.env.local` file in the project root if you want to override the default JWT secret:

```bash
JWT_SECRET=your-strong-secret
```

## Setup

1. Open the `inventory-management-system` folder inside the workspace root.
2. Install dependencies with `npm install`.
3. Create `.env.local` and set `JWT_SECRET` if you want a custom signing secret.
4. Start the app with `npm run dev`.
5. Open `http://localhost:3000` and sign in with the demo account above.

## Build

```bash
npm run build
```

## Scripts

- `npm run dev` starts the local development server.
- `npm run lint` checks the code with ESLint.
- `npm run build` creates the production build.
- `npm run start` runs the production server after building.

## Live Demo

[Live demo](https://your-live-demo-url.example) - replace this with the deployed URL before sharing the project.

## Notes

- The app stores data in `data/inventory.db` inside the project directory.
- All create, update, and delete operations go through the API routes under `/api`.
- The dashboard refreshes data from the server and includes a CSV export endpoint at `/api/export`.
"# Inventory-Management-System" 
