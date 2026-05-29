import json
import os
import subprocess
from datetime import datetime

LIVE_DATA_PATH = '/home/team/shared/live_data.json'
SETTINGS_PATH = '/home/team/shared/settings.json'
SENT_ALERTS_PATH = '/home/team/shared/sent_alerts.json'
NOTIFICATIONS_LOG = '/home/team/shared/notifications.log'

def load_json(path):
    if os.path.exists(path):
        with open(path, 'r') as f:
            return json.load(f)
    return {}

def save_json(path, data):
    with open(path, 'w') as f:
        json.dump(data, f, indent=4)

def log_to_file(message):
    with open(NOTIFICATIONS_LOG, 'a') as f:
        f.write(f"[{datetime.now().isoformat()}] {message}\n")

def send_email_mock(symbol, signal, score):
    log_to_file(f"MOCK EMAIL SENT: Signal {signal} for {symbol} (Score: {score})")

def send_sms_mock(symbol, signal, score):
    log_to_file(f"MOCK SMS SENT: Signal {signal} for {symbol} (Score: {score})")

def main():
    settings = load_json(SETTINGS_PATH)
    live_data = load_json(LIVE_DATA_PATH)
    sent_alerts = load_json(SENT_ALERTS_PATH)
    
    # Ensure sent_alerts is a dict with today's date
    today = datetime.now().strftime('%Y-%m-%d')
    if today not in sent_alerts:
        sent_alerts[today] = []
        
    threshold = settings.get('notifications', {}).get('threshold', 4.0)
    email_enabled = settings.get('notifications', {}).get('email', False)
    sms_enabled = settings.get('notifications', {}).get('sms', False)
    
    stocks = live_data.get('stocks', [])
    new_alerts = []
    
    for stock in stocks:
        symbol = stock.get('symbol')
        score = stock.get('score', 0)
        signal = stock.get('signal', 'Hold')
        price = stock.get('price', 0)
        
        # Check if symbol already alerted today for this signal
        alert_key = f"{symbol}_{signal}"
        if alert_key in sent_alerts[today]:
            continue
            
        # Alert condition: score >= threshold AND signal is Buy/Strong Buy
        if score >= threshold and signal in ['Buy', 'Strong Buy']:
            print(f"Triggering alert for {symbol}: Score {score}, Signal {signal}")
            
            # 1. Log to database
            timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            sql = f"INSERT INTO alerts_history (symbol, signal, score, price, timestamp, status) VALUES ('{symbol}', '{signal}', {score}, {price}, '{timestamp}', 'unread')"
            subprocess.run(["team-db", sql], capture_output=True)
            
            # 2. Simulated Multi-Channel Alerts
            if email_enabled:
                send_email_mock(symbol, signal, score)
            if sms_enabled:
                send_sms_mock(symbol, signal, score)
                
            # 3. Mark as sent
            sent_alerts[today].append(alert_key)
            new_alerts.append(symbol)
            
    save_json(SENT_ALERTS_PATH, sent_alerts)
    
    if new_alerts:
        print(f"Alerts processed: {', '.join(new_alerts)}")
    else:
        print("No new alerts triggered.")

if __name__ == "__main__":
    main()
