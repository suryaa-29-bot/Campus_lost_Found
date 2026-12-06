# Campus Lost and Found Portal

Full-stack web app (Node.js, Express, MongoDB, vanilla JS ES modules) for reporting lost/found items, searching, claiming and tracking recovery.
Course: Web Technology and Internet Programming, SAI University.

## Features
- Register / login / logout (JWT, bcrypt), protected routes, role-based admin access
- Report lost/found items (name, category, description, location, date, optional image)
- Search by keyword; filter by category, location, type; sort by date
- Claims: submit, approve, reject, withdraw; approval marks the item as claimed
- User dashboard (listings, claims, status chart) and Admin dashboard (stats, manage items and claims)
- **Custom feature:** duplicate-item alert (warns while reporting if a similar open item of the opposite type exists) and date sorting

## Run locally
1. Install Node 18+ and MongoDB (or use a free MongoDB Atlas cluster).
2. `npm install`
3. Copy `.env.example` to `.env` and set `MONGO_URI` and `JWT_SECRET`.
4. `npm run seed` (creates 12 sample items, an admin and demo users)
5. `npm start` and open http://localhost:3000

Demo logins: `admin@sai.edu / Admin@123`, `student@sai.edu / Student@123`

## API summary
| Method | Route | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| GET | /api/auth/me | user |
| GET | /api/items (q, category, location, type, status, sort) | public |
| GET | /api/items/duplicates | public |
| GET | /api/items/mine | user |
| GET/PUT/DELETE | /api/items/:id | public / owner or admin |
| POST | /api/items (multipart or JSON) | user |
| POST | /api/claims | user |
| GET | /api/claims/mine, /received, /item/:itemId | user / owner |
| PATCH | /api/claims/:id | item owner or admin |
| DELETE | /api/claims/:id | claimant (pending) |
| GET | /api/admin/stats, /api/admin/claims | admin |

## Postman
Import `postman/CampusLostFound.postman_collection.json`, keep `baseUrl` as `http://localhost:3000` (or your deployed URL), run `npm run seed` first, then run the collection with the Collection Runner (17 requests with test scripts). Export the results / screenshots for your report.

## Deployment (Render + MongoDB Atlas)
1. Create a free Atlas cluster, add a database user, allow network access `0.0.0.0/0`, copy the connection string.
2. Push this repo to GitHub.
3. On Render: New > Web Service > connect repo. Build `npm install`, start `npm start`.
4. Add env vars `MONGO_URI` and `JWT_SECRET`. Deploy, then run `npm run seed` once locally with the Atlas URI in `.env` to load sample data.
5. Note: uploaded images are stored on local disk, which is ephemeral on free hosting.

## Security
Password hashing, JWT auth, authorization checks, input validation, regex escaping in search, output escaping in the UI, helmet headers, rate limiting on auth routes, upload type and size limits.

## AI-use disclosure
Initial code scaffold was generated with Claude (Anthropic) and then reviewed by the student. Update this section with what you changed or wrote yourself.
