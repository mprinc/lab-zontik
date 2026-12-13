# Magical Oak — Viewer-only tmux dev session
# Покреће само viewer backend + frontend (без Whisper, LLM, API service)

SESSION_GENERAL="magical-oak-viewer"
AGENT="claude"
AGENT_COMMAND="$AGENT --dangerously-skip-permissions -r"
SESSION="$SESSION_GENERAL-$AGENT"
echo "SESSION: $SESSION"

APP_FOLDER="/Users/mprinc/data/development/lab-zontik/ai-coding/magical-oak"
FOLDER_PYTHON="$APP_FOLDER/python-service"
FOLDER_FRONTEND="$APP_FOLDER/frontend"

tmux kill-session -t $SESSION 2>/dev/null
tmux source ~/.tmux.conf

# Креирај сесију са grid прозором
tmux new-session -d -s $SESSION -n grid

# 2 панела: viewer backend + viewer frontend
tmux split-window -t $SESSION:grid -h

# Именуј панеле
tmux select-pane -t $SESSION:grid.1 -T "VIEWER-BACKEND"
tmux select-pane -t $SESSION:grid.2 -T "VIEWER-FRONTEND"

# Viewer Python backend (main_viewer.py — само core руте, без Whisper)
tmux send-keys -t "$SESSION:grid.1" "cd $FOLDER_PYTHON" C-m
tmux send-keys -t "$SESSION:grid.1" "source .venv-3.13.11/bin/activate" C-m
tmux send-keys -t "$SESSION:grid.1" "uvicorn app.main_viewer:app --host 0.0.0.0 --port 8112" C-m

# Viewer Frontend (viewer-only mode — без Live Streams)
tmux send-keys -t "$SESSION:grid.2" "cd $FOLDER_FRONTEND" C-m
tmux send-keys -t "$SESSION:grid.2" "npm run dev:viewer" C-m

echo "Attaching to session: $SESSION"
tmux attach -t $SESSION
