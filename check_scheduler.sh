#!/bin/bash

LOG_FILE="/home/team/shared/scheduler.log"
STATUS_FILE="/home/team/shared/scheduler_status.json"

echo "=== QuantAlpha Scheduler Status ==="
if [ -f "$STATUS_FILE" ]; then
    cat "$STATUS_FILE"
else
    echo "Status file not found."
fi

echo ""
echo "=== Last 5 Log Entries ==="
if [ -f "$LOG_FILE" ]; then
    tail -n 5 "$LOG_FILE"
else
    echo "Log file not found."
fi

echo ""
echo "=== Process Status ==="
ps aux | grep daily_scheduler.py | grep -v grep
