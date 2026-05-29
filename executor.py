import os
import json
import logging
import subprocess
from datetime import datetime
from alpaca.trading.client import TradingClient
from alpaca.trading.requests import GetOrdersRequest, MarketOrderRequest, TakeProfitRequest, StopLossRequest
from alpaca.trading.enums import OrderSide, TimeInForce, OrderClass, QueryOrderStatus

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Paths
SETTINGS_PATH = '/home/team/shared/settings.json'
LIVE_DATA_PATH = '/home/team/shared/live_data.json'

def get_settings():
    if not os.path.exists(SETTINGS_PATH):
        logger.error(f"Settings file not found at {SETTINGS_PATH}")
        return None
    with open(SETTINGS_PATH, 'r') as f:
        return json.load(f)

def get_trading_client(settings):
    try:
        api_key = settings.get('alpaca_api_key')
        api_secret = settings.get('alpaca_api_secret')
        # Use paper trading by default
        return TradingClient(api_key, api_secret, paper=True)
    except Exception as e:
        logger.error(f"Failed to initialize Alpaca TradingClient: {e}")
        return None

def load_live_data():
    if not os.path.exists(LIVE_DATA_PATH):
        logger.error(f"Live data file not found at {LIVE_DATA_PATH}")
        return None
    with open(LIVE_DATA_PATH, 'r') as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            logger.error(f"Failed to decode JSON from {LIVE_DATA_PATH}")
            return None

def log_trade_to_db(symbol, side, qty, price, target, stop_loss, status):
    timestamp = datetime.now().isoformat()
    # Sanitize status for SQL
    status = status.replace("'", "''")
    sql = f"INSERT INTO trade_history (symbol, side, qty, price, target, stop_loss, timestamp, status) VALUES ('{symbol}', '{side}', {qty}, {price}, {target}, {stop_loss}, '{timestamp}', '{status}')"
    try:
        # Using team-db utility
        subprocess.run(['team-db', sql], capture_output=True, text=True, check=True)
        logger.info(f"Logged trade for {symbol} to database.")
    except Exception as e:
        logger.error(f"Failed to log trade to database: {e}")

def execute_trades():
    settings = get_settings()
    if not settings:
        return

    client = get_trading_client(settings)
    if not client:
        return

    data = load_live_data()
    if not data or 'stocks' not in data:
        return

    # 1. Get available account equity
    try:
        account = client.get_account()
        equity = float(account.equity)
        logger.info(f"Account equity: ${equity}")
    except Exception as e:
        logger.error(f"Failed to fetch account info: {e}")
        return

    # 2. Get current positions and open orders to avoid duplicates
    try:
        positions = {p.symbol: p for p in client.get_all_positions()}
        
        # Get open orders
        order_params = GetOrdersRequest(status=QueryOrderStatus.OPEN)
        orders = {o.symbol: o for o in client.get_orders(filter=order_params)}
        
    except Exception as e:
        logger.error(f"Failed to fetch positions/orders: {e}")
        return

    # 3. Filter for Score >= 4.5
    strong_buys = [s for s in data['stocks'] if s.get('score', 0) >= 4.5]
    
    if not strong_buys:
        logger.info("No 'Strong Buy' (Score >= 4.5) signals found.")
        return

    logger.info(f"Found {len(strong_buys)} 'Strong Buy' signals. Processing...")

    # Configurable trade size: 5% of equity per trade
    trade_size_pct = 0.05
    allocation_per_trade = equity * trade_size_pct

    for pick in strong_buys:
        symbol = pick['symbol']
        target_price = pick.get('target')
        stop_loss = pick.get('stop_loss')
        current_price = pick.get('price')

        if not target_price or not stop_loss or not current_price:
            logger.warning(f"Missing data for {symbol}, skipping.")
            continue

        # Skip if we already have a position or an open order (Idempotency)
        if symbol in positions:
            logger.info(f"Skipping {symbol}: Already have a position.")
            continue
        if symbol in orders:
            logger.info(f"Skipping {symbol}: Already have an open order.")
            continue
            
        # Calculate quantity
        qty = int(allocation_per_trade / current_price)
        if qty < 1:
            logger.warning(f"Allocation for {symbol} is too small for 1 share (${allocation_per_trade} < ${current_price}). Skipping.")
            continue

        try:
            logger.info(f"Placing bracket order for {symbol}: Qty={qty}, TakeProfit={target_price}, StopLoss={stop_loss}")
            
            # Prepare bracket order
            market_order_data = MarketOrderRequest(
                symbol=symbol,
                qty=qty,
                side=OrderSide.BUY,
                time_in_force=TimeInForce.GTC,
                order_class=OrderClass.BRACKET,
                take_profit=TakeProfitRequest(limit_price=target_price),
                stop_loss=StopLossRequest(stop_price=stop_loss)
            )
            
            # Submit order
            client.submit_order(order_data=market_order_data)
            
            # Log to DB
            log_trade_to_db(symbol, 'buy', qty, current_price, target_price, stop_loss, 'submitted')
            
        except Exception as e:
            logger.error(f"Failed to place order for {symbol}: {e}")
            log_trade_to_db(symbol, 'buy', qty, current_price, target_price, stop_loss, f'failed: {str(e)[:50]}')

    logger.info("Trade execution session complete.")

if __name__ == "__main__":
    execute_trades()
