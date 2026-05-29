from curl_cffi import requests as curl_requests
import yfinance as yf
import pandas as pd
import pandas_ta as ta
import requests
from bs4 import BeautifulSoup
import time
import numpy as np
import warnings
import io
import json
import sys
import json
import os
from datetime import datetime

# Suppress some yfinance warnings
warnings.filterwarnings("ignore")

def get_sp500_tickers():
    try:
        # Use requests with headers to avoid 403 Forbidden
        url = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
        response = requests.get(url, headers=headers, timeout=10)
        tables = pd.read_html(response.text)
        df = tables[0]
        tickers = df['Symbol'].tolist()
        tickers = [str(t).replace('.', '-') for t in tickers]
        return tickers
    except Exception as e:
        # Expanded fallback list
        return ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "BRK-B", "TSLA", "JNJ", "V", 
                "UNH", "LLY", "XOM", "JPM", "PG", "MA", "AVGO", "HD", "CVX", "MRK", 
                "ABBV", "COST", "PEP", "ADBE", "WMT", "KO", "TMO", "CSCO", "BAC", "ACN",
                "ORCL", "LIN", "MCD", "DIS", "ABT", "CRM", "WFC", "PM", "AMD", "VZ",
                "TXN", "DHR", "NFLX", "INTC", "CAT", "RTX", "INTU", "NEE", "QCOM", "PFE"]

def get_fred_data(series_id):
    url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
    try:
        response = curl_requests.get(url, impersonate="chrome", timeout=10)
        if response.status_code == 200:
            df = pd.read_csv(io.StringIO(response.text))
            return df
        else:
            return None
    except Exception:
        return None

def get_macro_indicators():
    # Fetch CPI (CPIAUCSL) from FRED
    cpi_yoy = 3.0 # Default fallback
    cpi_df = get_fred_data("CPIAUCSL")
    if cpi_df is not None:
        try:
            cpi_df['VALUE'] = pd.to_numeric(cpi_df['CPIAUCSL'], errors='coerce')
            cpi_df = cpi_df.dropna()
            if len(cpi_df) >= 13:
                cpi_yoy = (cpi_df['VALUE'].iloc[-1] / cpi_df['VALUE'].iloc[-13] - 1) * 100
        except Exception:
            pass

    # Fetch Industrial Production: Manufacturing (IPMAN) as a proxy for PMI momentum
    pmi_proxy = 50.0 # Default fallback
    ip_df = get_fred_data("IPMAN")
    if ip_df is not None:
        try:
            ip_df['VALUE'] = pd.to_numeric(ip_df['IPMAN'], errors='coerce')
            ip_df = ip_df.dropna()
            if len(ip_df) >= 2:
                mom_growth = (ip_df['VALUE'].iloc[-1] / ip_df['VALUE'].iloc[-2] - 1) * 100
                pmi_proxy = 50 + (mom_growth * 20) 
                pmi_proxy = min(70, max(30, pmi_proxy))
        except Exception:
            pass
            
    return {"pmi": round(float(pmi_proxy), 1), "cpi": round(float(cpi_yoy), 1)}

def get_fear_greed_index():
    url = "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
        "Accept": "application/json",
        "Accept-Language": "en-US,en;q=0.9",
        "Origin": "https://www.cnn.com",
        "Referer": "https://www.cnn.com/",
    }
    try:
        response = curl_requests.get(url, headers=headers, impersonate="chrome", timeout=10)
        if response.status_code == 200:
            data = response.json()
            return float(data['fear_and_greed']['score'])
        else:
            return 50.0
    except Exception:
        return 50.0

def analyze_stock(ticker):
    try:
        stock = yf.Ticker(ticker)
        info = stock.info
        hist = stock.history(period="1y")
        
        if hist.empty or len(hist) < 30:
            return None

        # 1. Financial Scorecard
        rev_growth = info.get('revenueGrowth', 0) or 0
        profit_margin = info.get('profitMargins', 0) or 0
        eps_growth = info.get('earningsGrowth', 0) or 0
        
        fin_score = (
            min(1.0, max(-0.5, rev_growth)) * 30 + 
            min(1.0, max(0, profit_margin)) * 40 + 
            min(1.0, max(-0.5, eps_growth)) * 30
        )
        fin_score = max(0, fin_score)

        # 2. Dividend Trend
        div_yield = info.get('dividendYield', 0) or 0
        div_score = min(100, div_yield * 2000) 
        
        # 3. RSI
        rsi_series = ta.rsi(hist['Close'], length=14)
        if rsi_series is None or rsi_series.empty:
            return None
        rsi = float(rsi_series.iloc[-1])
        
        rsi_score = 0
        if rsi < 30: rsi_score = 100 
        elif rsi < 40: rsi_score = 80
        elif rsi > 70: rsi_score = 10 
        elif rsi > 60: rsi_score = 30
        else: rsi_score = 55
        
        # Volatility for Stop Loss/Target
        atr_series = ta.atr(hist['High'], hist['Low'], hist['Close'], length=14)
        atr = float(atr_series.iloc[-1]) if not (atr_series is None or atr_series.empty) else (float(hist['Close'].iloc[-1]) * 0.02)
        
        current_price = float(hist['Close'].iloc[-1])
        
        return {
            'symbol': ticker,
            'name': info.get('shortName', ticker),
            'price': current_price,
            'fin_score': fin_score,
            'div_score': div_score,
            'rsi': rsi,
            'rsi_score': rsi_score,
            'atr': atr,
            'sector': info.get('sector', 'N/A')
        }
    except Exception:
        return None

def score_and_rank(data_list, macro, fear_greed):
    results = []
    for d in data_list:
        fg_contrarian_score = (100 - fear_greed) 
        
        macro_val = 0
        if macro['pmi'] > 50: macro_val += 50
        if macro['cpi'] < 3.5: macro_val += 50
        
        total_score = (
            d['fin_score'] * 0.30 +
            d['div_score'] * 0.15 +
            d['rsi_score'] * 0.20 +
            fg_contrarian_score * 0.15 +
            macro_val * 0.20
        )
        
        rating = min(5.0, max(1.0, (total_score / 20)))
        
        # Signal Prices
        buy_price = d['price']
        stop_loss = min(d['price'] * 0.93, d['price'] - (1.5 * d['atr']))
        target_price = max(d['price'] * 1.15, d['price'] + (3 * d['atr']))
        
        # Signal determination
        signal = "Hold"
        if rating >= 4.0:
            signal = "Strong Buy"
        elif rating >= 3.5 and d['rsi'] < 60:
            signal = "Buy"
        elif rating >= 3.0 and d['rsi'] < 40:
            signal = "Buy"

        results.append({
            'symbol': d['symbol'],
            'name': d['name'],
            'score': round(rating, 1),
            'price': round(d['price'], 2),
            'rsi': round(d['rsi'], 1),
            'signal': signal,
            'target': round(target_price, 2),
            'stop_loss': round(stop_loss, 2),
            'sector': d['sector'], 'fin_score': round(d['fin_score'], 1), 'div_score': round(d['div_score'], 1), 'rsi_score': round(d['rsi_score'], 1)
        })
        
    return sorted(results, key=lambda x: (x['score'], -x['rsi']), reverse=True)[:25]

def run_engine(sample_size=100):
    print(f"[{datetime.now()}] Starting QuantAlpha Scorer Engine...")
    tickers = get_sp500_tickers()
    
    stock_data = []
    processed = 0
    for t in tickers[:sample_size]:
        res = analyze_stock(t)
        if res:
            stock_data.append(res)
        processed += 1
        if processed % 20 == 0:
            print(f"Processed {processed}/{sample_size} stocks...")
            
    macro = get_macro_indicators()
    fear_greed = get_fear_greed_index()
    
    top_25 = score_and_rank(stock_data, macro, fear_greed)
    
    output = {
        "macro": {
            "pmi": macro['pmi'],
            "cpi": macro['cpi'],
            "fear_greed": fear_greed
        },
        "stocks": top_25,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    return output

if __name__ == "__main__":
    data = run_engine(sample_size=100)
    
    # Write to shared directory for dashboard integration
    output_path = '/home/team/shared/live_data.json'
    with open(output_path, 'w') as f:
        json.dump(data, f, indent=4)
    
    print(f"\nEngine execution complete. Results saved to {output_path}")
    print("\nTop 5 Recommendations:")
    for s in data['stocks'][:5]:
        print(f"{s['symbol']} - Rating: {s['score']}, Price: {s['price']}, Signal: {s['signal']}")
