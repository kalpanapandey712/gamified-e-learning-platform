# Learnified

Learnified is a student learning platform with interactive games, dashboard tracking, chatbot help, dictionary, daily quiz, voice practice, and dynamic e-books.

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- Database: MongoDB (Mongoose)
- Auth: JWT

## Project Structure

- `frontend/` - website pages, styles, and scripts
- `backend/` - API server, models, routes, controllers

## Run the Project

### 1) Start Backend

```bash
cd backend
npm install
npm start
```

Backend runs on: `http://localhost:5000`

### 2) Start Frontend

```bash
cd frontend
python -m http.server 5500
```

Frontend runs on: `http://localhost:5500`

## Main Features

- Authentication (student/admin)
- Dashboard with progress widgets
- Multiple learning games + leaderboard
- Grammar Improvement Game (dynamic question generation, levels, timer, score, progress, feedback)
- Dynamic Dictionary integration
- Daily Quiz + streak tracking
- Voice practice module
- Chatbot (Ask Teacher) across pages
- E-Books section with dynamic API-based data and class/subject/stream filters

## E-Books API

### Dynamic catalog endpoint

`GET /api/ebooks/catalog`

Query params:

- `class` - `all` or `1` to `12`
- `subject` - `all` or subject key (example: `english`, `mathematics`, `science`)
- `stream` - `all`, `science`, `commerce`, `arts`
- `q` - optional search text

Example:

`/api/ebooks/catalog?class=8&subject=science&stream=all&q=ncert`

## Notes

- Use `Ctrl + Shift + R` for hard refresh after frontend script changes.
- If backend updates are not reflected, restart backend server.

## Project Workflow

### User Workflow

1. User opens Learnified frontend.
2. User logs in (student/admin).
3. User navigates to modules such as:
   - Dashboard
   - Games (including Grammar Improvement Game)
   - E-Books
   - Dictionary
   - Daily Quiz / Voice Practice
4. User actions are sent to backend APIs.
5. Backend returns data/results and frontend updates UI instantly.

### Technical Workflow (Request Lifecycle)

1. **Frontend Layer**
   - Page scripts call `API` methods from `frontend/js/api.js`.
   - Filters, search, score updates, and modals are handled in module JS files.

2. **API Layer (Express Routes)**
   - Requests hit route files in `backend/routes/`.
   - Routes forward to controller functions.

3. **Business Logic Layer (Controllers)**
   - Controllers validate inputs.
   - Process game logic, streak logic, recommendations, etc.
   - Fetch data from:
     - MongoDB models (internal data)
     - External providers (for dynamic content like books/dictionary)

4. **Data Layer**
   - Mongoose models read/write data in MongoDB.
   - User progress, scores, attempts, and activities are persisted.

5. **Response + UI Update**
   - Backend returns JSON response.
   - Frontend renders cards/charts/modals/leaderboards from response data.

### E-Books Workflow (Dynamic)

1. User applies Class/Subject/Stream filters.
2. Frontend calls `GET /api/ebooks/catalog`.
3. Backend fetches and formats dynamic book data.
4. Frontend renders book cards.
5. On **Read Online**, book opens in new tab (or modal fallback if popup blocked).
6. On **Download PDF**, user downloads/opens available PDF link.
