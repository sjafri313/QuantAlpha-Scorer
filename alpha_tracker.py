import json
import yfinance as yf
import pandas as pd
from datetime import datetime, timedelta
import subprocess
import logging
import os

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

LIVE_DATA_PATH = '/home/team/shared/live_data.json'

def get_top_25_tickers():
    if not os.path.exists(LIVE_DATA_PATH):
        logger.error(f"Live data file not found at {LIVE_DATA_PATH}")
        return []
    with open(LIVE_DATA_PATH, 'r') as f:
        data = json.load(f)
    
    # Assuming stocks are already sorted by score, or we sort them here
    stocks = data.get('stocks', [])
    top_25 = sorted(stocks, key=lambda x: x.get('score', 0), reverse=True)[:25]
    return [s['symbol'] for s in top_25]

def get_daily_returns(tickers, target_date=None):
    if not tickers:
        return 0.0
    
    if target_date is None:
        target_date = datetime.now()
    
    # We need at least 2 days of data to calculate return
    start_date = target_date - timedelta(days=5)
    end_date = target_date + timedelta(days=1)
    
    try:
        data = yf.download(tickers, start=start_date, end=end_date, interval='1d', progress=False)
        if data.empty:
            logger.error("No price data fetched.")
            return 0.0
        
        # Get the last two closing prices
        # 'Close' can be a Series or DataFrame depending on number of tickers
        closes = data['Close']
        if isinstance(closes, pd.DataFrame):
            # Drop rows with all NaNs
            closes = closes.dropna(how='all')
            if len(closes) < 2:
                logger.error("Not enough data points for returns.")
                return 0.0
            
            # Calculate daily percentage change for each ticker
            returns = closes.pct_change().iloc[-1]
            # Average return of the top 25
            avg_return = returns.mean()
            return avg_return
        else:
            # Single ticker (unlikely for top 25 but possible for SPY)
            closes = closes.dropna()
            if len(closes) < 2:
                return 0.0
            return (closes.iloc[-1] / closes.iloc[-2]) - 1
            
    except Exception as e:
        logger.error(f"Error calculating returns: {e}")
        return 0.0

def log_metrics_to_db(top_25_ret, spy_ret, alpha):
    date_str = datetime.now().strftime('%Y-%m-%d')
    # SQL statement
    sql = f"INSERT INTO performance_metrics (date, top_25_return, spy_return, alpha) VALUES ('{date_str}', {top_25_ret}, {spy_ret}, {alpha})"
    
    try:
        # Using team-db CLI
        cmd = ["team-db", sql]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0:
            logger.info("Successfully logged metrics to database.")
        else:
            logger.error(f"Failed to log metrics: {result.stderr}")
    except Exception as e:
        logger.error(f"Error running team-db: {e}")

def get_cumulative_metrics():
    try:
        sql = "SELECT top_25_return, spy_return FROM performance_metrics ORDER BY date ASC"
        cmd = ["team-db", sql]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0:
            data = json.loads(result.stdout)
            if not data:
                return 0.0, 0.0, 0.0
            
            cum_top_25 = 1.0
            cum_spy = 1.0
            
            for row in data:
                cum_top_25 *= (1 + row['top_25_return'])
                cum_spy *= (1 + row['spy_return'])
            
            total_top_25 = cum_top_25 - 1
            total_spy = cum_spy - 1
            total_alpha = total_top_25 - total_spy
            
            return total_top_25, total_spy, total_alpha
        else:
            logger.error(f"Failed to fetch historical metrics: {result.stderr}")
            return 0.0, 0.0, 0.0
    except Exception as e:
        logger.error(f"Error calculating cumulative metrics: {e}")
        return 0.0, 0.0, 0.0

def main():
    logger.info("Starting Alpha Tracking service...")
    
    tickers = get_top_25_tickers()
    if not tickers:
        logger.error("No tickers found to track.")
        return
    
    logger.info(f"Tracking performance for: {tickers}")
    
    # Calculate returns for the most recent trading day
    top_25_ret = get_daily_returns(tickers)
    spy_ret = get_daily_returns(['SPY'])
    
    alpha = top_25_ret - spy_ret
    
    logger.info(f"Daily Results - Top 25: {top_25_ret:.4f}, SPY: {spy_ret:.4f}, Alpha: {alpha:.4f}")
    
    log_metrics_to_db(top_25_ret, spy_ret, alpha)
    
    # Calculate and show cumulative metrics
    cum_top_25, cum_spy, cum_alpha = get_cumulative_metrics()
    logger.info(f"Cumulative Results - Top 25: {cum_top_25:.4f}, SPY: {cum_spy:.4f}, Alpha: {cum_alpha:.4f}")

if __name__ == "__main__":
    main()
