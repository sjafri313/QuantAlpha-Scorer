import yfinance as yf
import pandas as pd
import pandas_ta as ta
import numpy as np
from datetime import datetime, timedelta
import time
import warnings
import os
import json

warnings.filterwarnings("ignore")

# Comprehensive list of top 100 large-cap stocks
BACKTEST_TICKERS = [
    "MSFT", "AAPL", "NVDA", "AMZN", "META", "GOOGL", "GOOG", "BRK-B", "LLY", "AVGO",
    "V", "JPM", "TSLA", "UNH", "MA", "XOM", "PG", "COST", "HD", "JNJ",
    "ORCL", "ABBV", "BAC", "MRK", "NFLX", "CRM", "CVX", "WMT", "ADBE", "KO",
    "AMD", "PEP", "TMO", "LIN", "WFC", "CSCO", "DIS", "ACN", "PM", "ABT",
    "QCOM", "INTU", "GE", "TXN", "DHR", "CAT", "AMAT", "NEE", "VZ", "PFE",
    "LOW", "UNP", "AMGN", "IBM", "ISRG", "AXP", "HON", "COP", "GS", "MS",
    "RTX", "INTC", "SYK", "TJX", "NOW", "VRTX", "LMT", "DE", "ELV", "BKNG",
    "PLD", "SPGI", "ADI", "MDLZ", "C", "REGN", "BSX", "ABNB", "PGR", "HCA",
    "MMC", "MU", "PANW", "GILD", "AMT", "CB", "LRCX", "CI", "ADP", "ETN",
    "MELI", "FI", "T", "BA", "BKR", "CDNS", "DUK", "CVS", "EOG", "WELL"
]

def get_historical_data(tickers, start_date, end_date):
    print(f"Fetching historical price data for {len(tickers)} tickers...")
    data = yf.download(tickers, start=start_date, end=end_date, group_by='ticker')
    return data

def get_financials_cached(ticker):
    try:
        t = yf.Ticker(ticker)
        return t.quarterly_financials
    except:
        return None

def get_fundamental_metrics(financials, target_date):
    """
    Get fundamental metrics available on target_date.
    Uses a 45-day lag to avoid look-ahead bias.
    """
    if financials is None or financials.empty:
        return 0, 0, 0
    
    # Filing date estimation: end of quarter + 45 days
    available_dates = [d for d in financials.columns if d + timedelta(days=45) <= target_date]
    if not available_dates:
        return 0, 0, 0
    
    latest_date = max(available_dates)
    
    # Try to find date from 1 year ago for growth calculation
    one_year_ago_target = latest_date - timedelta(days=365)
    past_dates = [d for d in financials.columns if abs((d - one_year_ago_target).days) < 45]
    
    try:
        current_rev = financials.loc['Total Revenue', latest_date]
        current_ni = financials.loc['Net Income', latest_date]
        current_eps = financials.loc['Diluted EPS', latest_date]
        
        profit_margin = current_ni / current_rev if current_rev != 0 else 0
        
        rev_growth = 0
        eps_growth = 0
        
        if past_dates:
            past_date = min(past_dates, key=lambda d: abs((d - one_year_ago_target).days))
            past_rev = financials.loc['Total Revenue', past_date]
            past_eps = financials.loc['Diluted EPS', past_date]
            
            if past_rev != 0:
                rev_growth = (current_rev / past_rev) - 1
            if past_eps != 0:
                eps_growth = (current_eps / past_eps) - 1
                
        return rev_growth, profit_margin, eps_growth
    except:
        return 0, 0, 0

def run_backtest(start_date_str, end_date_str):
    start_date = datetime.strptime(start_date_str, "%Y-%m-%d")
    end_date = datetime.strptime(end_date_str, "%Y-%m-%d")
    
    # Prepare rebalance dates (first day of each month)
    rebalance_dates = pd.date_range(start=start_date, end=end_date, freq='MS')
    
    # Fetch all price data at once to be efficient
    price_data = get_historical_data(BACKTEST_TICKERS + ["SPY"], 
                                     start_date - timedelta(days=400), 
                                     end_date + timedelta(days=32))
    
    # Fetch all financials
    print("Fetching quarterly financials...")
    ticker_financials = {}
    for t in BACKTEST_TICKERS:
        ticker_financials[t] = get_financials_cached(t)
        time.sleep(0.05)
        
    portfolio_returns = []
    spy_returns = []
    signal_results = [] 
    
    for i in range(len(rebalance_dates) - 1):
        current_date = rebalance_dates[i]
        next_date = rebalance_dates[i+1]
        print(f"Rebalancing on {current_date.date()}...")
        
        scores = []
        for ticker in BACKTEST_TICKERS:
            try:
                if ticker not in price_data: continue
                hist = price_data[ticker].loc[:current_date].tail(252)
                if len(hist) < 30: continue
                
                # Technicals
                rsi_series = ta.rsi(hist['Close'], length=14)
                if rsi_series is None or rsi_series.empty: continue
                rsi = rsi_series.iloc[-1]
                
                atr_series = ta.atr(hist['High'], hist['Low'], hist['Close'], length=14)
                atr = atr_series.iloc[-1] if (not atr_series is None and not atr_series.empty) else (hist['Close'].iloc[-1] * 0.02)
                
                # Fundamentals
                rev_growth, profit_margin, eps_growth = get_fundamental_metrics(ticker_financials[ticker], current_date)
                
                # Scoring logic
                fin_score = (
                    min(1.0, max(-0.5, rev_growth)) * 30 + 
                    min(1.0, max(0, profit_margin)) * 40 + 
                    min(1.0, max(-0.5, eps_growth)) * 30
                )
                
                rsi_score = 0
                if rsi < 30: rsi_score = 100
                elif rsi < 40: rsi_score = 80
                elif rsi > 70: rsi_score = 10
                elif rsi > 60: rsi_score = 30
                else: rsi_score = 55
                
                total_score = fin_score * 0.5 + rsi_score * 0.5
                
                scores.append({
                    'ticker': ticker,
                    'score': total_score,
                    'price': hist['Close'].iloc[-1],
                    'atr': atr,
                    'rsi': rsi
                })
            except:
                continue
        
        # Pick top 25 (like the real engine)
        top_picks = sorted(scores, key=lambda x: (x['score'], -x['rsi']), reverse=True)[:25]
        if not top_picks: continue
        
        period_returns = []
        for pick in top_picks:
            ticker = pick['ticker']
            buy_price = pick['price']
            
            future_hist = price_data[ticker].loc[current_date:next_date]
            if future_hist.empty: continue
            
            final_price = future_hist['Close'].iloc[-1]
            ret = (final_price / buy_price) - 1
            period_returns.append(ret)
            
            # Dynamic Signal Accuracy
            stop_loss = min(buy_price * 0.93, buy_price - (1.5 * pick['atr']))
            target_price = max(buy_price * 1.15, buy_price + (3 * pick['atr']))
            
            hit_target = False
            hit_stop = False
            for idx, row in future_hist.iterrows():
                if row['Low'] <= stop_loss:
                    hit_stop = True
                    break
                if row['High'] >= target_price:
                    hit_target = True
                    break
            
            if hit_target or hit_stop:
                signal_results.append(1 if hit_target else 0)
        
        avg_ret = np.mean(period_returns) if period_returns else 0
        portfolio_returns.append(avg_ret)
        
        # SPY Return
        try:
            spy_start = price_data['SPY']['Close'].asof(current_date)
            spy_end = price_data['SPY']['Close'].asof(next_date)
            spy_ret = (spy_end / spy_start) - 1
            spy_returns.append(spy_ret)
        except:
            spy_returns.append(0)
        
    # Analysis
    cum_port = np.prod([1 + r for r in portfolio_returns]) - 1
    cum_spy = np.prod([1 + r for r in spy_returns]) - 1
    alpha = cum_port - cum_spy
    
    accuracy = np.mean(signal_results) if signal_results else 0
    
    print("\n" + "="*40)
    print(" BACKTEST RESULTS ")
    print("="*40)
    print(f"Period: {start_date_str} to {end_date_str}")
    print(f"Cumulative Portfolio Return: {cum_port*100:.2f}%")
    print(f"Cumulative SPY Return: {cum_spy*100:.2f}%")
    print(f"Alpha Generation: {alpha*100:.2f}%")
    print(f"Signal Accuracy: {accuracy*100:.2f}%")
    print("="*40)
    
    # Save results to JSON
    results_dict = {
        "period": f"{start_date_str} to {end_date_str}",
        "cumulative_portfolio_return": round(float(cum_port), 4),
        "cumulative_spy_return": round(float(cum_spy), 4),
        "alpha_generation": round(float(alpha), 4),
        "signal_accuracy": round(float(accuracy), 4),
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    
    with open('/home/team/shared/backtest_results.json', 'w') as f:
        json.dump(results_dict, f, indent=4)
    print(f"Results saved to /home/team/shared/backtest_results.json")

if __name__ == "__main__":
    end_date = datetime.now().strftime("%Y-%m-%d")
    start_date = (datetime.now() - timedelta(days=730)).strftime("%Y-%m-%d")
    run_backtest(start_date, end_date)
