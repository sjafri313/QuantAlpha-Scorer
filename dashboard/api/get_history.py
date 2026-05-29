import yfinance as yf
import sys
import json
import pandas as pd
import pandas_ta as ta
from datetime import datetime

def get_history(symbol):
    try:
        stock = yf.Ticker(symbol)
        hist = stock.history(period="6mo")
        if hist.empty:
            return {"error": "No data found for symbol " + symbol}
        
        # Calculate SMA-50 and SMA-200
        hist['SMA50'] = ta.sma(hist['Close'], length=50)
        hist['SMA200'] = ta.sma(hist['Close'], length=200)
        
        # Format data for chart
        data = []
        for date, row in hist.iterrows():
            data.append({
                "date": date.strftime("%Y-%m-%d"),
                "price": round(row['Close'], 2),
                "sma50": round(row['SMA50'], 2) if not pd.isna(row['SMA50']) else None,
                "sma200": round(row['SMA200'], 2) if not pd.isna(row['SMA200']) else None
            })
        
        # Get fundamentals
        info = stock.info
        
        # Try to get next earnings date from calendar if available
        next_earnings = "N/A"
        try:
            calendar = stock.calendar
            if calendar is not None and not calendar.empty:
                # Depending on yfinance version, calendar structure varies
                # Usually it has 'Earnings Date' or similar
                if 'Earnings Date' in calendar.index:
                    ed = calendar.loc['Earnings Date']
                    if isinstance(ed, list) or isinstance(ed, pd.Series):
                        next_earnings = ed[0].strftime("%Y-%m-%d")
                    else:
                        next_earnings = ed.strftime("%Y-%m-%d")
        except:
            pass

        fundamentals = {
            "market_cap": info.get('marketCap'),
            "pe_ratio": info.get('trailingPE'),
            "dividend_yield": info.get('dividendYield'),
            "next_earnings": next_earnings if next_earnings != "N/A" else info.get('nextEarningsDate')
        }
        
        return {"history": data, "fundamentals": fundamentals}
    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    if len(sys.argv) > 1:
        symbol = sys.argv[1]
        print(json.dumps(get_history(symbol)))
    else:
        print(json.dumps({"error": "No symbol provided"}))
