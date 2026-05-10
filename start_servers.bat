@echo off
echo Starting backend server...
start cmd /k "cd backend && uvicorn app.main:app --reload"

echo Starting frontend server...
start cmd /k "cd frontend && npm run dev"

echo Both servers are starting up in separate windows!
