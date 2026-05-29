import alpaca_trade_api as tradeapi
import os
import json
import logging
from datetime import datetime

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# API Keys (using placeholders as requested)
API_KEY = os.getenv('ALPACA_API_KEY', 'PKXXXXXXXXXXXXXXXXXX')
API_SECRET = os.getenv('ALPACA_API_SECRET', 'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX')
BASE_URL = os.getenv('ALPACA_BASE_URL', 'https://paper-api.alpaca.markets')

# Data paths
LIVE_DATA_PATH = '/home/team/shared/live_data.json'
SESSION_LOG_PATH = '/home/team/shared/trade_session_log.json'

def get_alpaca_api():
    try:
        return tradeapi.REST(API_KEY, API_SECRET, BASE_URL, api_version='v2')
    except Exception as e:
        logger.error(f"Failed to initialize Alpaca API: {e}")
        return None

def load_live_data():
    if not os.path.exists(LIVE_DATA_PATH):
        logger.error(f"Live data file not found at {LIVE_DATA_PATH}")
        return None
    with open(LIVE_DATA_PATH, 'r') as f:
        return json.load(f)

def load_session_log():
    if not os.path.exists(SESSION_LOG_PATH):
        return []
    try:
        with open(SESSION_LOG_PATH, 'r') as f:
            return json.load(f)
    except:
        return []

def save_session_log(log):
    with open(SESSION_LOG_PATH, 'w') as f:
        json.dump(log, f, indent=4)

def execute_trades():
    api = get_alpaca_api()
    if not api:
        return

    data = load_live_data()
    if not data or 'stocks' not in data:
        return

    session_log = load_session_log()
    
    # Get current positions and open orders to avoid duplicates
    positions = {}
    orders = {}
    try:
        positions = {p.symbol: p for p in api.list_positions()}
        orders = {o.symbol: o for o in api.list_orders(status='open')}
    except Exception as e:
        logger.error(f"Failed to fetch positions/orders from Alpaca: {e}")
        logger.info("Continuing with session log check only...")

    buy_picks = [s for s in data['stocks'] if s.get('signal') == 'Buy']
    
    if not buy_picks:
        logger.info("No 'Buy' signals found in live data.")
        return

    logger.info(f"Found {len(buy_picks)} 'Buy' signals. Processing...")

    for pick in buy_picks:
        symbol = pick['symbol']
        target_price = pick.get('target')
        stop_loss = pick.get('stop_loss')
        current_price = pick.get('price')

        # Skip if we already have a position or an open order
        if symbol in positions:
            logger.info(f"Skipping {symbol}: Already have a position.")
            continue
        if symbol in orders:
            logger.info(f"Skipping {symbol}: Already have an open order.")
            continue
            
        # Check session log (per instructions "same session")
        if any(log['symbol'] == symbol and log['date'] == datetime.now().strftime('%Y-%m-%d') for log in session_log):
             logger.info(f"Skipping {symbol}: Order already placed in this session today.")
             continue

        # Simple quantity calculation (e.g., $1000 worth of stock)
        try:
            qty = int(1000 / current_price)
            if qty < 1: qty = 1
            
            logger.info(f"Placing bracket order for {symbol}: Qty={qty}, TakeProfit={target_price}, StopLoss={stop_loss}")
            
            # Place bracket order
            api.submit_order(
                symbol=symbol,
                qty=qty,
                side='buy',
                type='market',
                time_in_force='gtc',
                order_class='bracket',
                take_profit=dict(limit_price=target_price),
                stop_loss=dict(stop_price=stop_loss)
            )
            
            # Update session log
            session_log.append({
                'symbol': symbol,
                'date': datetime.now().strftime('%Y-%m-%d'),
                'timestamp': datetime.now().isoformat(),
                'qty': qty,
                'price': current_price,
                'target': target_price,
                'stop_loss': stop_loss
            })
            
        except Exception as e:
            logger.error(f"Failed to place order for {symbol}: {e}")

    save_session_log(session_log)
    logger.info("Trade execution session complete.")

if __name__ == "__main__":
    execute_trades()
