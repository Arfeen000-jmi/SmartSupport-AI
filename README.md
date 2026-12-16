# SmartSupport AI — Customer Support Ticketing System

A runnable MVP using Next.js, Express/Node.js, MongoDB, and a Python FastAPI ML service.

## Features
- Customer ticket creation and ticket list
- ML-based category and priority prediction (TF-IDF + Logistic Regression)
- Automatic department routing
- Agent/admin ticket status and assignment updates
- SLA due dates and overdue indicators
- Dashboard metrics and customer satisfaction feedback
- Demo login flow for local development

> This is an educational MVP. Before production, add robust authorization/roles, rate limiting, audit logs, email delivery, secure secret management, tests, and privacy controls. The demo login is intentionally simple and must not be exposed publicly.

## Run with Docker

```bash
docker compose up --build
```

Open http://localhost:3000. API: http://localhost:5000/api/health. ML docs: http://localhost:8000/docs.

## Run without Docker

1. Start MongoDB locally.
2. ML service:
   ```bash
   cd ml-service && python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt && uvicorn main:app --reload --port 8000
   ```
3. Backend:
   ```bash
   cd backend && npm install && cp .env.example .env && npm run dev
   ```
4. Frontend:
   ```bash
   cd frontend && npm install && npm run dev
   ```

## Demo usage
Open the app and use the prefilled demo identity, or change the name/email. Create a ticket with a descriptive issue. The Python service predicts category, priority, sentiment, and department. Use the ticket controls to update status/agent and submit feedback after resolution.

## Project structure
```
frontend/       Next.js dashboard and ticket form
backend/        Express API, MongoDB models, SLA and feedback logic
ml-service/     FastAPI text classification model
 docker-compose.yml
```
