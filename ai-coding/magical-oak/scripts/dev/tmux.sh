# Magical Oak — tmux dev session
# Креира tmux сесију са 4 панела: python-service, api-service, frontend, misc

SESSION_GENERAL="magical-oak"
AGENT="claude"
AGENT_COMMAND="$AGENT --dangerously-skip-permissions -r"
SESSION="$SESSION_GENERAL-$AGENT"
echo "SESSION: $SESSION"

APP_FOLDER="/Users/mprinc/data/development/lab-zontik/ai-coding/magical-oak"
FOLDER_PYTHON="$APP_FOLDER/python-service"
FOLDER_API="$APP_FOLDER/api-service"
FOLDER_FRONTEND="$APP_FOLDER/frontend"

tmux kill-session -t $SESSION 2>/dev/null
tmux source ~/.tmux.conf

# Креирај сесију са grid прозором
tmux new-session -d -s $SESSION -n grid

# Направи панеле: 2 колоне, свака подијељена по вертикали
tmux split-window -t $SESSION:grid -h
tmux split-window -t $SESSION:grid.1 -v
tmux split-window -t $SESSION:grid.3 -v

# Постави layout на tiled
tmux select-layout -t $SESSION:grid tiled

# Именуј панеле
tmux select-pane -t $SESSION:grid.1 -T "PYTHON-SERVICE"
tmux select-pane -t $SESSION:grid.2 -T "API-SERVICE"
tmux select-pane -t $SESSION:grid.3 -T "FRONTEND"
tmux select-pane -t $SESSION:grid.4 -T "MISC"

# Python service
tmux send-keys -t "$SESSION:grid.1" "cd $FOLDER_PYTHON" C-m
tmux send-keys -t "$SESSION:grid.1" "source .venv-3.13.11/bin/activate" C-m
tmux send-keys -t "$SESSION:grid.1" "uvicorn app.main:app --host 0.0.0.0 --port 8102 --reload" C-m

# API service
tmux send-keys -t "$SESSION:grid.2" "cd $FOLDER_API" C-m
tmux send-keys -t "$SESSION:grid.2" "npm run dev" C-m

# Frontend
tmux send-keys -t "$SESSION:grid.3" "cd $FOLDER_FRONTEND" C-m
tmux send-keys -t "$SESSION:grid.3" "npm run dev" C-m

# Misc — root folder
tmux send-keys -t "$SESSION:grid.4" "cd $APP_FOLDER" C-m

echo "Attaching to session: $SESSION"
tmux attach -t $SESSION
