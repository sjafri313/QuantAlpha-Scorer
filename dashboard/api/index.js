const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { checkAndSendAlerts } = require('./alert_manager');

const app = express();
const PORT = process.env.PORT || 5000;
const LIVE_DATA_PATH = '/home/team/shared/live_data.json';
const BACKTEST_RESULTS_PATH = '/home/team/shared/backtest_results.json';
const HOLDINGS_PATH = '/home/team/shared/holdings.json';
const SCORER_SCRIPT_PATH = '/home/team/shared/quant_scorer.py';

// Alpaca Configuration
const ALPACA_API_KEY = process.env.ALPACA_API_KEY;
const ALPACA_API_SECRET = process.env.ALPACA_API_SECRET;
const ALPACA_BASE_URL = process.env.ALPACA_BASE_URL || 'https://paper-api.alpaca.markets';

const SETTINGS_PATH = '/home/team/shared/settings.json';

app.use(cors());
app.use(express.json());

app.get('/api/performance', (req, res) => {
  exec('team-db "SELECT * FROM performance_metrics ORDER BY date DESC"', (error, stdout, stderr) => {
    if (error) {
      console.error(`Error fetching performance: ${error}`);
      return res.status(500).json({ error: 'Failed to fetch performance metrics' });
    }
    try {
      const data = JSON.parse(stdout);
      res.json(data);
    } catch (parseErr) {
      res.status(500).json({ error: 'Failed to parse performance data' });
    }
  });
});

app.get('/api/settings', (req, res) => {
  fs.readFile(SETTINGS_PATH, 'utf8', (err, data) => {
    if (err) {
      return res.status(404).json({ error: 'Settings not found' });
    }
    res.json(JSON.parse(data));
  });
});

app.post('/api/settings', (req, res) => {
  const newSettings = req.body;
  fs.writeFile(SETTINGS_PATH, JSON.stringify(newSettings, null, 4), (err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to save settings' });
    }
    res.json({ message: 'Settings updated successfully' });
  });
});

app.get('/api/data', (req, res) => {
  fs.readFile(LIVE_DATA_PATH, 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading live data file:', err);
      const SAMPLE_DATA_PATH = '/home/team/shared/sample_data.json';
      return fs.readFile(SAMPLE_DATA_PATH, 'utf8', (err2, data2) => {
        if (err2) {
            return res.status(500).json({ error: 'Failed to read data' });
        }
        res.json(JSON.parse(data2));
      });
    }
    try {
      const jsonData = JSON.parse(data);
      res.json(jsonData);
    } catch (parseErr) {
      console.error('Error parsing JSON:', parseErr);
      res.status(500).json({ error: 'Failed to parse data' });
    }
  });
});

app.get('/api/portfolio', async (req, res) => {
  // Try Alpaca first if keys are provided
  if (ALPACA_API_KEY && ALPACA_API_KEY !== 'PKXXXXXXXXXXXXXXXXXX') {
    try {
      const response = await fetch(`${ALPACA_BASE_URL}/v2/positions`, {
        headers: {
          'APCA-API-KEY-ID': ALPACA_API_KEY,
          'APCA-API-SECRET-KEY': ALPACA_API_SECRET
        }
      });
      
      if (response.ok) {
        const positions = await response.json();
        const holdings = positions.map(p => ({
          symbol: p.symbol,
          name: p.symbol, 
          shares: parseFloat(p.qty),
          buy_price: parseFloat(p.avg_entry_price),
          current_price: parseFloat(p.current_price),
          total_value: parseFloat(p.market_value),
          pnl: parseFloat(p.unrealized_pl),
          pnl_percent: parseFloat(p.unrealized_plpc) * 100
        }));

        const summary = {
          total_value: holdings.reduce((sum, h) => sum + h.total_value, 0),
          total_cost: holdings.reduce((sum, h) => sum + (h.buy_price * h.shares), 0),
          total_pnl: holdings.reduce((sum, h) => sum + h.pnl, 0),
        };
        summary.total_pnl_percent = summary.total_cost !== 0 ? (summary.total_pnl / summary.total_cost) * 100 : 0;

        return res.json({ holdings, summary, source: 'Alpaca Live' });
      }
    } catch (error) {
      console.error('Error fetching Alpaca positions:', error);
    }
  }

  // Fallback to local holdings.json
  fs.readFile(HOLDINGS_PATH, 'utf8', (holdingsErr, holdingsData) => {
    if (holdingsErr) {
      return res.status(404).json({ error: 'Holdings file not found' });
    }
    
    fs.readFile(LIVE_DATA_PATH, 'utf8', (liveErr, liveData) => {
      let liveStocks = [];
      if (!liveErr) {
        try {
          liveStocks = JSON.parse(liveData).stocks;
        } catch (e) {}
      }

      try {
        const holdings = JSON.parse(holdingsData);
        const portfolio = holdings.map(holding => {
          const currentStock = liveStocks.find(s => s.symbol === holding.symbol);
          const currentPrice = currentStock ? currentStock.price : holding.buy_price; 
          const value = currentPrice * holding.shares;
          const cost = holding.buy_price * holding.shares;
          const pnl = value - cost;
          const pnlPercent = cost !== 0 ? (pnl / cost) * 100 : 0;
          
          return {
            ...holding,
            current_price: currentPrice,
            total_value: value,
            pnl: pnl,
            pnl_percent: pnlPercent
          };
        });

        const total_cost = portfolio.reduce((sum, h) => sum + (h.buy_price * h.shares), 0);
        const total_pnl = portfolio.reduce((sum, h) => sum + h.pnl, 0);
        
        const summary = {
          total_value: portfolio.reduce((sum, h) => sum + h.total_value, 0),
          total_cost: total_cost,
          total_pnl: total_pnl,
          total_pnl_percent: total_cost !== 0 ? (total_pnl / total_cost) * 100 : 0
        };

        res.json({ holdings: portfolio, summary, source: 'Simulated' });
      } catch (parseErr) {
        res.status(500).json({ error: 'Failed to parse holdings data' });
      }
    });
  });
});

app.get('/api/backtest', (req, res) => {
  fs.readFile(BACKTEST_RESULTS_PATH, 'utf8', (err, data) => {
    if (err) {
      return res.status(404).json({ error: 'Backtest results not found' });
    }
    try {
      res.json(JSON.parse(data));
    } catch (parseErr) {
      res.status(500).json({ error: 'Failed to parse backtest data' });
    }
  });
});

app.get('/api/alerts', (req, res) => {
  exec('team-db "SELECT * FROM alerts_history ORDER BY timestamp DESC"', (error, stdout, stderr) => {
    if (error) {
      console.error(`Error fetching alerts: ${error}`);
      return res.status(500).json({ error: 'Failed to fetch alerts' });
    }
    try {
      const data = JSON.parse(stdout);
      res.json(data);
    } catch (parseErr) {
      res.status(500).json({ error: 'Failed to parse alerts data' });
    }
  });
});

app.post('/api/alerts/:id/read', (req, res) => {
  const id = req.params.id;
  exec(`team-db "UPDATE alerts_history SET status = 'read' WHERE id = ${id}"`, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: 'Failed to update alert' });
    }
    res.json({ message: 'Alert marked as read' });
  });
});

app.post('/api/alerts/:id/dismiss', (req, res) => {
  const id = req.params.id;
  exec(`team-db "DELETE FROM alerts_history WHERE id = ${id}"`, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: 'Failed to dismiss alert' });
    }
    res.json({ message: 'Alert dismissed' });
  });
});

app.post('/api/refresh', (req, res) => {
  console.log('Triggering live data refresh...');
  exec(`python3 ${SCORER_SCRIPT_PATH}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error executing scorer script: ${error}`);
      return;
    }
    console.log('Live data refresh complete.');
    // Trigger notification engine
    exec('python3 /home/team/shared/notifier.py', (nError, nStdout, nStderr) => {
      if (nError) {
        console.error(`Error executing notifier: ${nError}`);
      } else {
        console.log('Notifier execution complete:', nStdout);
      }
    });
  });
  res.json({ message: 'Refresh triggered successfully. Live data will be updated shortly.' });
});

app.get('/api/history/:symbol', (req, res) => {
  const symbol = req.params.symbol;
  exec(`python3 /home/team/shared/dashboard/api/get_history.py ${symbol}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error executing get_history script: ${error}`);
      return res.status(500).json({ error: 'Failed to fetch history' });
    }
    try {
      const jsonData = JSON.parse(stdout);
      if (jsonData.error) {
          return res.status(404).json({ error: jsonData.error });
      }
      res.json(jsonData);
    } catch (parseErr) {
      console.error('Error parsing JSON:', parseErr);
      res.status(500).json({ error: 'Failed to parse history data' });
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
