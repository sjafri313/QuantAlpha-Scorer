import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { TrendingUp, AlertTriangle, Target, Activity, Gauge, BarChart3, RefreshCw, Clock, ChevronDown, ChevronUp, Info, PieChart, Bell, BellOff, Settings, TrendingDown, DollarSign } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area } from 'recharts';

const StockChart = ({ data }) => {
  return (
    <div style={{ width: '100%', height: 300 }}>
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis 
            dataKey="date" 
            stroke="#94a3b8" 
            fontSize={12}
            tickFormatter={(str) => {
              const date = new Date(str);
              return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            }}
          />
          <YAxis stroke="#94a3b8" fontSize={12} domain={['auto', 'auto']} />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
            itemStyle={{ color: '#f8fafc' }}
          />
          <Legend wrapperStyle={{ paddingTop: '10px' }} />
          <Line type="monotone" dataKey="price" stroke="#38bdf8" strokeWidth={2} dot={false} name="Price" />
          <Line type="monotone" dataKey="sma50" stroke="#fbbf24" strokeWidth={1.5} dot={false} name="SMA 50" />
          <Line type="monotone" dataKey="sma200" stroke="#ef4444" strokeWidth={1.5} dot={false} name="SMA 200" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

const AnalysisView = ({ symbol, stock }) => {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const res = await axios.get(`http://${window.location.hostname}:5000/api/history/${symbol}`);
        setDetails(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [symbol]);

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>Loading deep-dive analysis...</div>;
  if (!details) return <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>Failed to load analysis data.</div>;

  return (
    <div className="analysis-grid">
      <div className="chart-container">
        <h3>6-Month Performance & Technicals</h3>
        <StockChart data={details.history} />
      </div>
      <div className="fundamentals-container">
        <h3>Key Fundamentals</h3>
        <table className="fundamentals-table">
          <tbody>
            <tr>
              <td>Market Cap</td>
              <td>{details.fundamentals.market_cap ? `$${(details.fundamentals.market_cap / 1e12).toFixed(2)}T` : 'N/A'}</td>
            </tr>
            <tr>
              <td>P/E Ratio (TTM)</td>
              <td>{details.fundamentals.pe_ratio?.toFixed(2) || 'N/A'}</td>
            </tr>
            <tr>
              <td>Dividend Yield</td>
              <td>{details.fundamentals.dividend_yield ? `${(details.fundamentals.dividend_yield * 100).toFixed(2)}%` : 'N/A'}</td>
            </tr>
            <tr>
              <td>Next Earnings</td>
              <td>{details.fundamentals.next_earnings || 'N/A'}</td>
            </tr>
            <tr>
              <td>Financial Score</td>
              <td>{stock.fin_score}/100</td>
            </tr>
          </tbody>
        </table>
        <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(56, 189, 248, 0.1)', borderRadius: '8px', fontSize: '0.85rem', color: '#94a3b8', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
          <Info size={14} style={{ marginRight: 6, verticalAlign: 'middle', color: '#38bdf8' }} />
          Our proprietary scoring weights fundamentals (30%), technical momentum (20%), dividends (15%), and macro conditions (35%).
        </div>
      </div>
    </div>
  );
};

const PerformanceView = ({ performanceData }) => {
    if (!performanceData || performanceData.length === 0) return <div className="loading">No performance data available yet.</div>;

    const chartData = [...performanceData].reverse().map(d => ({
        ...d,
        alpha_pct: (d.alpha * 100).toFixed(2),
        top_25_pct: (d.top_25_return * 100).toFixed(2),
        spy_pct: (d.spy_return * 100).toFixed(2)
    }));

    const latest = performanceData[0];

    return (
        <div className="performance-view">
            <div className="performance-header">
                <h2>Live System Performance</h2>
                <div className="performance-summary-cards">
                    <div className="perf-card">
                        <span>Current Alpha</span>
                        <strong className={latest.alpha >= 0 ? 'positive' : 'negative'}>
                            {latest.alpha >= 0 ? '+' : ''}{(latest.alpha * 100).toFixed(2)}%
                        </strong>
                    </div>
                    <div className="perf-card">
                        <span>Top 25 Return</span>
                        <strong>{(latest.top_25_return * 100).toFixed(2)}%</strong>
                    </div>
                    <div className="perf-card">
                        <span>S&P 500 Return</span>
                        <strong>{(latest.spy_return * 100).toFixed(2)}%</strong>
                    </div>
                </div>
            </div>

            <div className="chart-container" style={{ height: 400, marginTop: '2rem' }}>
                <h3>Alpha Generation Over Time (vs S&P 500)</h3>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                        <defs>
                            <linearGradient id="colorAlpha" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                        <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                        <Tooltip 
                            contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                        />
                        <Legend />
                        <Area type="monotone" dataKey="alpha_pct" name="Alpha %" stroke="#6366f1" fillOpacity={1} fill="url(#colorAlpha)" />
                        <Line type="monotone" dataKey="top_25_pct" name="Top 25 %" stroke="#4ade80" dot={true} />
                        <Line type="monotone" dataKey="spy_pct" name="S&P 500 %" stroke="#94a3b8" strokeDasharray="5 5" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            <div className="table-container" style={{ marginTop: '2rem' }}>
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Top 25 Return</th>
                            <th>S&P 500 Return</th>
                            <th>Alpha</th>
                        </tr>
                    </thead>
                    <tbody>
                        {performanceData.map((d, i) => (
                            <tr key={i}>
                                <td>{d.date}</td>
                                <td>{(d.top_25_return * 100).toFixed(2)}%</td>
                                <td>{(d.spy_return * 100).toFixed(2)}%</td>
                                <td className={d.alpha >= 0 ? 'positive' : 'negative'}>
                                    <strong>{d.alpha >= 0 ? '+' : ''}{(d.alpha * 100).toFixed(2)}%</strong>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const SettingsView = ({ settings, onUpdate }) => {
    const [localSettings, setLocalSettings] = useState(settings);
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        if (name.includes('.')) {
            const [parent, child] = name.split('.');
            setLocalSettings(prev => ({
                ...prev,
                [parent]: {
                    ...prev[parent],
                    [child]: type === 'checkbox' ? checked : value
                }
            }));
        } else {
            setLocalSettings(prev => ({
                ...prev,
                [name]: type === 'checkbox' ? checked : value
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await axios.post(`http://${window.location.hostname}:5000/api/settings`, localSettings);
            onUpdate(localSettings);
            alert('Settings saved successfully!');
        } catch (err) {
            console.error(err);
            alert('Failed to save settings.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="settings-view">
            <h2>User Settings & Preferences</h2>
            <form onSubmit={handleSubmit} className="settings-form">
                <div className="settings-section">
                    <h3>Subscription</h3>
                    <div className="form-group">
                        <label>Current Plan</label>
                        <select name="subscription" value={localSettings.subscription} onChange={handleChange}>
                            <option value="Free">Free Tier</option>
                            <option value="Pro">Pro (Top 25 Access)</option>
                            <option value="Elite">Elite (Automated Execution)</option>
                        </select>
                    </div>
                </div>

                <div className="settings-section">
                    <h3>Brokerage API (Alpaca)</h3>
                    <div className="form-group">
                        <label>API Key ID</label>
                        <input type="text" name="alpaca_api_key" value={localSettings.alpaca_api_key} onChange={handleChange} />
                    </div>
                    <div className="form-group">
                        <label>Secret Key</label>
                        <input type="password" name="alpaca_api_secret" value={localSettings.alpaca_api_secret} onChange={handleChange} />
                    </div>
                </div>

                <div className="settings-section">
                    <h3>Notifications</h3>
                    <div className="form-row">
                        <label className="checkbox-label">
                            <input type="checkbox" name="notifications.email" checked={localSettings.notifications.email} onChange={handleChange} />
                            Email Alerts
                        </label>
                        <label className="checkbox-label">
                            <input type="checkbox" name="notifications.sms" checked={localSettings.notifications.sms} onChange={handleChange} />
                            SMS Alerts
                        </label>
                    </div>
                    <div className="form-group">
                        <label>Alert Threshold (Minimum Score)</label>
                        <input type="number" step="0.1" name="notifications.threshold" value={localSettings.notifications.threshold} onChange={handleChange} />
                    </div>
                </div>

                <div className="settings-section">
                    <h3>Strategy Profile</h3>
                    <div className="form-group">
                        <label>Current Profile</label>
                        <select name="strategy" value={localSettings.strategy} onChange={handleChange}>
                            <option value="Conservative">Conservative (Income Focus)</option>
                            <option value="Balanced">Balanced (Standard Scorer)</option>
                            <option value="Aggressive Growth">Aggressive Growth (Momentum Bias)</option>
                        </select>
                    </div>
                </div>

                <button type="submit" className="save-btn" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Settings'}
                </button>
            </form>
        </div>
    );
};

const AlertCenter = ({ alerts, onRead, onDismiss }) => {
    if (!alerts || alerts.length === 0) return <div className="loading">No alerts triggered yet.</div>;

    return (
        <div className="alert-center">
            <h2>Market Awareness: Alert Log</h2>
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Time</th>
                            <th>Symbol</th>
                            <th>Signal</th>
                            <th>Score</th>
                            <th>Price</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {alerts.map((alert) => (
                            <tr key={alert.id} className={alert.status === 'unread' ? 'unread-alert' : ''}>
                                <td>{alert.timestamp}</td>
                                <td><strong>{alert.symbol}</strong></td>
                                <td>
                                    <span className={`badge signal-${alert.signal?.toLowerCase().replace(' ', '-')}`}>
                                        {alert.signal}
                                    </span>
                                </td>
                                <td>{alert.score.toFixed(1)}</td>
                                <td>${alert.price.toFixed(2)}</td>
                                <td>
                                    <span className={`badge status-${alert.status}`}>
                                        {alert.status}
                                    </span>
                                </td>
                                <td>
                                    <div style={{display: 'flex', gap: '0.5rem'}}>
                                        {alert.status === 'unread' && (
                                            <button className="icon-btn" onClick={() => onRead(alert.id)} title="Mark as Read">
                                                <Bell size={16} />
                                            </button>
                                        )}
                                        <button className="icon-btn delete" onClick={() => onDismiss(alert.id)} title="Dismiss">
                                            <TrendingDown size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const Toast = ({ message, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 5000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className="toast">
            <div className="toast-content">
                <Bell size={20} color="#6366f1" />
                <span>{message}</span>
            </div>
            <button className="toast-close" onClick={onClose}>&times;</button>
        </div>
    );
};

function App() {
  const [data, setData] = useState(null)
  const [performance, setPerformance] = useState(null)
  const [portfolio, setPortfolio] = useState(null)
  const [settings, setSettings] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [expandedRows, setExpandedRows] = useState({})
  const [activeTab, setActiveTab] = useState('picks') // 'picks', 'portfolio', 'performance', 'settings', 'alerts'
  const [toast, setToast] = useState(null)
  const [lastSeenAlertId, setLastSeenAlertId] = useState(null)

  const [sortConfig, setSortConfig] = useState({ key: 'score', direction: 'desc' })

  const fetchData = async () => {
    try {
      const [dataRes, perfRes, portfolioRes, settingsRes, alertsRes] = await Promise.all([
        axios.get('http://' + window.location.hostname + ':5000/api/data'),
        axios.get('http://' + window.location.hostname + ':5000/api/performance').catch(() => ({ data: [] })),
        axios.get('http://' + window.location.hostname + ':5000/api/portfolio').catch(() => ({ data: null })),
        axios.get('http://' + window.location.hostname + ':5000/api/settings').catch(() => ({ data: {} })),
        axios.get('http://' + window.location.hostname + ':5000/api/alerts').catch(() => ({ data: [] }))
      ])
      setData(dataRes.data)
      setPerformance(perfRes.data)
      setPortfolio(portfolioRes.data)
      setSettings(settingsRes.data)
      setAlerts(alertsRes.data)
      
      // Check for new alerts to show toast
      if (alertsRes.data && alertsRes.data.length > 0) {
          const latestAlert = alertsRes.data[0];
          if (lastSeenAlertId && latestAlert.id > lastSeenAlertId && latestAlert.status === 'unread') {
              setToast(`New Signal Found! ${latestAlert.signal} for ${latestAlert.symbol}`);
          }
          setLastSeenAlertId(latestAlert.id);
      } else if (alertsRes.data && alertsRes.data.length > 0 && !lastSeenAlertId) {
          setLastSeenAlertId(alertsRes.data[0].id);
      }

      setLoading(false)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError('Failed to fetch data from API')
      setLoading(false)
    }
  }

  const handleReadAlert = async (id) => {
      try {
          await axios.post(`http://${window.location.hostname}:5000/api/alerts/${id}/read`);
          fetchData();
      } catch (err) {
          console.error(err);
      }
  };

  const handleDismissAlert = async (id) => {
      try {
          await axios.post(`http://${window.location.hostname}:5000/api/alerts/${id}/dismiss`);
          fetchData();
      } catch (err) {
          console.error(err);
      }
  };


  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [])

  const triggerRefresh = async () => {
    setRefreshing(true)
    try {
      await axios.post('http://' + window.location.hostname + ':5000/api/refresh')
      alert('Live refresh triggered! Data will update in 1-2 minutes.')
    } catch (err) {
      console.error('Error triggering refresh:', err)
      alert('Failed to trigger refresh.')
    } finally {
      setRefreshing(false)
    }
  }

  const toggleRow = (symbol) => {
    setExpandedRows(prev => ({
      ...prev,
      [symbol]: !prev[symbol]
    }))
  }

  const sortedStocks = data?.stocks ? [...data.stocks].sort((a, b) => {
    if (a[sortConfig.key] < b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? -1 : 1
    }
    if (a[sortConfig.key] > b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? 1 : -1
    }
    return 0
  }) : []

  const requestSort = (key) => {
    let direction = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  if (loading) return <div className="loading">Loading QuantAlpha Dashboard...</div>
  if (error) return <div className="error">{error}</div>

  const latestAlpha = performance && performance.length > 0 ? (performance[0].alpha * 100).toFixed(2) : "0.00";
  
  // Calculate Cumulative Alpha
  let totalAlpha = 0;
  if (performance && performance.length > 0) {
      let cumTop25 = 1.0;
      let cumSpy = 1.0;
      [...performance].reverse().forEach(d => {
          cumTop25 *= (1 + d.top_25_return);
          cumSpy *= (1 + d.spy_return);
      });
      totalAlpha = ((cumTop25 - cumSpy) * 100).toFixed(2);
  }

  const unreadCount = alerts.filter(a => a.status === 'unread').length;

  return (
    <div className="container">
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      
      <header>
        <div className="header-top">
            <h1>QuantAlpha Scorer</h1>
            <div className="header-actions">
                {data?.last_updated && (
                    <div className="last-updated">
                        <Clock size={14} /> 
                        <span>Updated: {data.last_updated}</span>
                    </div>
                )}
                <button 
                    className={`refresh-btn ${refreshing ? 'spinning' : ''}`} 
                    onClick={triggerRefresh}
                    disabled={refreshing}
                >
                    <RefreshCw size={16} />
                    {refreshing ? 'Refreshing...' : 'Live Refresh'}
                </button>
                <button 
                    className={`nav-btn ${activeTab === 'alerts' ? 'active' : ''}`} 
                    onClick={() => setActiveTab('alerts')}
                    style={{position: 'relative'}}
                >
                    <Bell size={18} />
                    {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
                </button>
                <button 
                    className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`} 
                    onClick={() => setActiveTab('settings')}
                >
                    <Settings size={18} />
                </button>
            </div>
        </div>
        
        <div className="macro-cards">
          <div className="card">
            <Gauge size={20} color="#38bdf8" />
            <div className="card-content">
              <span>Fear & Greed</span>
              <strong>{data?.macro?.fear_greed?.toFixed(1)}</strong>
            </div>
          </div>
          <div className="card">
            <Activity size={20} color="#fbbf24" />
            <div className="card-content">
              <span>PMI Index</span>
              <strong>{data?.macro?.pmi}</strong>
            </div>
          </div>
          <div className="card">
            <BarChart3 size={20} color="#4ade80" />
            <div className="card-content">
              <span>CPI Inflation</span>
              <strong>{data?.macro?.cpi}%</strong>
            </div>
          </div>
          <div className="card highlight">
              <PieChart size={20} color="#6366f1" />
              <div className="card-content">
                  <span>Total Alpha</span>
                  <strong className={totalAlpha >= 0 ? 'positive' : 'negative'}>
                      {totalAlpha >= 0 ? '+' : ''}{totalAlpha}%
                  </strong>
              </div>
              <div className="card-badge">LIVE</div>
          </div>
        </div>
      </header>

      <div className="tabs">
        <button className={`tab-btn ${activeTab === 'picks' ? 'active' : ''}`} onClick={() => setActiveTab('picks')}>Picks</button>
        <button className={`tab-btn ${activeTab === 'portfolio' ? 'active' : ''}`} onClick={() => setActiveTab('portfolio')}>Portfolio</button>
        <button className={`tab-btn ${activeTab === 'performance' ? 'active' : ''}`} onClick={() => setActiveTab('performance')}>Performance</button>
      </div>

      {activeTab === 'picks' && (
        <main>
          {alerts.filter(a => a.status === 'unread').length > 0 && (
              <div className="alert-banner" onClick={() => setActiveTab('alerts')}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '1rem'}}>
                      <AlertTriangle size={20} />
                      <span><strong>Critical Signal:</strong> {alerts.filter(a => a.status === 'unread')[0].symbol} identified with {alerts.filter(a => a.status === 'unread')[0].signal} signal (Score: {alerts.filter(a => a.status === 'unread')[0].score.toFixed(1)})</span>
                  </div>
                  <button className="view-btn">View All</button>
              </div>
          )}
          <div className="main-header">
              <h2>Top 25 Quant Picks</h2>
              {settings?.strategy && (
                  <div className="strategy-label">
                      Active Strategy: <strong>{settings.strategy}</strong>
                  </div>
              )}
          </div>
          <div className="table-container">
              <table>
              <thead>
                  <tr>
                  <th></th>
                  <th onClick={() => requestSort('symbol')} style={{cursor: 'pointer'}}>Symbol {sortConfig.key === 'symbol' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('name')} style={{cursor: 'pointer'}}>Name {sortConfig.key === 'name' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('score')} style={{cursor: 'pointer'}}>Score (1-5) {sortConfig.key === 'score' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('rsi')} style={{cursor: 'pointer'}}>RSI {sortConfig.key === 'rsi' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('price')} style={{cursor: 'pointer'}}>Price {sortConfig.key === 'price' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('signal')} style={{cursor: 'pointer'}}>Signal {sortConfig.key === 'signal' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('target')} style={{cursor: 'pointer'}}>Target {sortConfig.key === 'target' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  <th onClick={() => requestSort('stop_loss')} style={{cursor: 'pointer'}}>Stop Loss {sortConfig.key === 'stop_loss' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                  </tr>
              </thead>
              <tbody>
                  {sortedStocks.map((stock) => (
                  <React.Fragment key={stock.symbol}>
                      <tr className={expandedRows[stock.symbol] ? 'expanded' : ''}>
                          <td onClick={() => toggleRow(stock.symbol)} style={{cursor: 'pointer', width: '40px'}}>
                              {expandedRows[stock.symbol] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </td>
                          <td><strong>{stock.symbol}</strong></td>
                          <td>{stock.name}</td>
                          <td>
                          <span className={`badge rating-${Math.floor(stock.score)}`}>
                              {stock.score.toFixed(1)}
                          </span>
                          </td>
                          <td>
                          <span className={`rsi ${stock.rsi > 70 ? 'overbought' : stock.rsi < 30 ? 'oversold' : ''}`}>
                              {stock.rsi}
                          </span>
                          </td>
                          <td>${stock.price.toLocaleString()}</td>
                          <td>
                          <span className={`badge signal-${stock.signal?.toLowerCase().replace(' ', '-')}`}>
                              {(stock.signal === 'Buy' || stock.signal === 'Strong Buy') && <TrendingUp size={14} style={{marginRight: 4}} />}
                              {stock.signal}
                          </span>
                          </td>
                          <td className="target"><Target size={14} /> ${stock.target}</td>
                          <td className="stop-loss"><AlertTriangle size={14} /> ${stock.stop_loss}</td>
                      </tr>
                      {expandedRows[stock.symbol] && (
                          <tr className="detail-row">
                              <td colSpan="9">
                                  <AnalysisView symbol={stock.symbol} stock={stock} />
                              </td>
                          </tr>
                      )}
                  </React.Fragment>
                  ))}
              </tbody>
              </table>
          </div>
        </main>
      )}

      {activeTab === 'portfolio' && (
        <main>
          <div className="main-header">
            <div style={{display: 'flex', alignItems: 'center', gap: '1rem'}}>
              <h2>Portfolio Holdings</h2>
              {portfolio?.source && (
                <span className="source-badge">{portfolio.source}</span>
              )}
            </div>
            {portfolio?.summary && (
              <div className="portfolio-summary-mini">
                Total Value: <strong>${portfolio.summary.total_value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</strong>
                <span className={`pnl-label ${portfolio.summary.total_pnl >= 0 ? 'positive' : 'negative'}`}>
                  ({portfolio.summary.total_pnl >= 0 ? '+' : ''}{portfolio.summary.total_pnl.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}, {portfolio.summary.total_pnl_percent.toFixed(2)}%)
                </span>
              </div>
            )}
          </div>

          <div className="portfolio-grid">
            <div className="table-container portfolio-table">
              <table>
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th>Shares</th>
                    <th>Avg Cost</th>
                    <th>Current Price</th>
                    <th>Total Value</th>
                    <th>Gain/Loss</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio?.holdings?.map((holding) => (
                    <tr key={holding.symbol}>
                      <td><strong>{holding.symbol}</strong></td>
                      <td>{holding.shares}</td>
                      <td>${holding.buy_price.toFixed(2)}</td>
                      <td>${holding.current_price.toFixed(2)}</td>
                      <td>${holding.total_value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                      <td className={holding.pnl >= 0 ? 'positive' : 'negative'}>
                        <div>{holding.pnl >= 0 ? '+' : ''}{holding.pnl.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                        <div style={{fontSize: '0.75rem'}}>({holding.pnl_percent >= 0 ? '+' : ''}{holding.pnl_percent.toFixed(2)}%)</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="portfolio-analytics">
              <div className="card-no-flex">
                <h3><PieChart size={18} style={{marginRight: 8, verticalAlign: 'middle'}} /> Distribution</h3>
                <div className="distribution-chart">
                  {portfolio?.holdings?.map((holding) => {
                    const percent = (holding.total_value / portfolio.summary.total_value) * 100;
                    return (
                      <div key={holding.symbol} className="dist-item">
                        <div className="dist-label">
                          <span>{holding.symbol}</span>
                          <span>{percent.toFixed(1)}%</span>
                        </div>
                        <div className="dist-bar-bg">
                          <div className="dist-bar" style={{width: `${percent}%`, background: percent > 40 ? '#6366f1' : percent > 20 ? '#38bdf8' : '#4ade80'}}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div className="card-no-flex" style={{marginTop: '1rem'}}>
                <h3>Summary</h3>
                <div className="summary-stats">
                  <div className="stat-item">
                    <span>Total Cost:</span>
                    <strong>${portfolio?.summary?.total_cost.toLocaleString(undefined, {minimumFractionDigits: 2})}</strong>
                  </div>
                  <div className="stat-item">
                    <span>Total Gain/Loss:</span>
                    <strong className={portfolio?.summary?.total_pnl >= 0 ? 'positive' : 'negative'}>
                      {portfolio?.summary?.total_pnl >= 0 ? '+' : ''}${portfolio?.summary?.total_pnl.toLocaleString(undefined, {minimumFractionDigits: 2})}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {activeTab === 'performance' && (
          <main>
              <PerformanceView performanceData={performance} />
          </main>
      )}

      {activeTab === 'settings' && (
          <main>
              <SettingsView settings={settings} onUpdate={(s) => setSettings(s)} />
          </main>
      )}

      {activeTab === 'alerts' && (
          <main>
              <AlertCenter alerts={alerts} onRead={handleReadAlert} onDismiss={handleDismissAlert} />
          </main>
      )}
    </div>
  )
}

export default App
