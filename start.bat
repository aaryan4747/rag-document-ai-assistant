@echo off
title RAG Document AI Assistant Launcher
color 0B
echo =============================================================
echo        🚀 STARTING RAG DOCUMENT AI ASSISTANT SERVERS 🚀
echo =============================================================
echo.

echo [1/2] Launching FastAPI Python Backend on http://127.0.0.1:8000...
echo.
start "RAG Backend Server" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8000"

timeout /t 2 >nul

echo [2/2] Launching Vite React Frontend on http://localhost:3000...
echo.
start "RAG Frontend Server" cmd /k "cd frontend && npm.cmd run dev"

echo.
echo =============================================================
echo   🎉 SERVERS INITIATED SUCCESSFULLY!
echo.
echo   - Frontend Interface: http://localhost:3000
echo   - Backend OpenAPI Docs: http://127.0.0.1:8000/docs
echo.
echo   Keep this window open or close it. The servers are running 
echo   in separate terminal windows.
echo =============================================================
echo.
pause
