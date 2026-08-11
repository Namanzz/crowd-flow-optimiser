# Crowd Flow Optimiser

Hackathon-ready venue crowd-flow simulator with FastAPI and React.

## Run with Docker

1. Copy `.env.example` to `.env` and fill in values as needed.
2. Run `docker compose up --build`.
3. Open `http://localhost:5173`; the API documentation is at `http://localhost:8000/docs`.

## Local development

Backend: `cd backend; python -m venv .venv; .venv\\Scripts\\activate; pip install -r requirements.txt; uvicorn app.main:app --reload`

Frontend: `cd frontend; npm install; npm run dev`
