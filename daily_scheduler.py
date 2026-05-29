import schedule
import time
import subprocess
import os
import logging
from datetime import datetime

# Setup logging
LOG_FILE = "/home/team/shared/scheduler.log"
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(LOG_FILE),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

VENV_PYTHON = "/home/agent-quant-engineer/venv/bin/python3"
SHARED_DIR = "/home/team/shared"

def run_script(script_name):
    script_path = os.path.join(SHARED_DIR, script_name)
    logger.info(f"Starting {script_name}...")
    try:
        # We use the venv python to ensure all dependencies are available
        result = subprocess.run([VENV_PYTHON, script_path], capture_output=True, text=True, check=True)
        logger.info(f"{script_name} completed successfully.")
        # Log a snippet of the output
        if result.stdout:
            lines = result.stdout.strip().split('\n')
            for line in lines[-5:]: # Last 5 lines
                logger.info(f"[{script_name} OUT] {line}")
    except subprocess.CalledProcessError as e:
        logger.error(f"Error running {script_name}: {e}")
        if e.stderr:
            logger.error(f"[{script_name} ERR] {e.stderr}")
    except Exception as e:
        logger.error(f"Unexpected error running {script_name}: {e}")

def daily_workflow():
    logger.info("Initiating daily workflow...")
    run_script("quant_scorer.py")
    # Wait a bit between scripts
    time.sleep(5)
    run_script("notifier.py")
    time.sleep(5)
    run_script("executor.py")
    time.sleep(5)
    run_script("alpha_tracker.py")
    logger.info("Daily workflow finished.")

# Schedule for 20:30 UTC (approx 4:30 PM ET)
schedule.every().day.at("20:30").do(daily_workflow)

# Also provide a way to run it immediately for testing/initialization
# schedule.every().day.at("02:00").do(daily_workflow) # Example if we wanted another run

logger.info("Scheduler started. Jobs scheduled for 20:30 UTC daily.")

if __name__ == "__main__":
    # Initial heartbeat
    logger.info(f"Current System Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} UTC")
    
    while True:
        schedule.run_pending()
        # Update a status file to show the scheduler is alive
        try:
            with open("/home/team/shared/scheduler_status.json", "w") as f:
                import json
                status = {
                    "last_heartbeat": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    "next_run": schedule.next_run().strftime("%Y-%m-%d %H:%M:%S") if schedule.next_run() else "None"
                }
                json.dump(status, f, indent=4)
        except Exception as e:
            logger.error(f"Failed to update status file: {e}")
        
        time.sleep(60) # Check every minute
/home/engine/.bashrc: line 1: syntax error near unexpected token `('
/home/engine/.bashrc: line 1: `. /etc/profile.d/workload-containment.shn# ~/.bashrc: executed by bash(1) for non-login shells.'
/home/engine/.bashrc: line 1: syntax error near unexpected token `('
/home/engine/.bashrc: line 1: `. /etc/profile.d/workload-containment.shn# ~/.bashrc: executed by bash(1) for non-login shells.'
/home/engine/.bashrc: line 1: syntax error near unexpected token `('
/home/engine/.bashrc: line 1: `. /etc/profile.d/workload-containment.shn# ~/.bashrc: executed by bash(1) for non-login shells.'
