import React, { useState, useEffect, useRef } from 'react';
import './Dashboard.css';

const API_BASE = 'http://localhost:5000/api';
const WS_BASE = 'ws://localhost:5000';

export default function Dashboard() {
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [stats, setStats] = useState({
    totalProcessed: 0,
    totalBlocked: 0,
    totalWarnings: 0,
    avgThreatScore: 0,
    quantumExfiltrationEvents: 0,
    systemStatus: 'NORMAL'
  });
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const wsRef = useRef(null);

  // 1. Fetch initial historical events and global stats
  const fetchStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/stats`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (err) {
      console.warn('Failed to fetch stats from gateway:', err);
    }
  };

  const fetchAlerts = async () => {
    try {
      const response = await fetch(`${API_BASE}/alerts`);
      if (response.ok) {
        const data = await response.json();
        setEvents(data);
        if (data.length > 0 && !selectedEvent) {
          setSelectedEvent(data[0]);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch alerts from gateway:', err);
    }
  };

  // 2. Initialize WebSocket Real-Time Connection
  useEffect(() => {
    fetchAlerts();
    fetchStats();

    const connectWebSocket = () => {
      setWsStatus('CONNECTING');
      console.log(`Connecting to WebSocket at ${WS_BASE}`);
      
      const ws = new WebSocket(WS_BASE);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket Connected');
        setWsStatus('CONNECTED');
      };

      ws.onmessage = (messageEvent) => {
        try {
          const payload = JSON.parse(messageEvent.data);
          
          if (payload.type === 'NEW_ALERT') {
            const newEvent = payload.data;
            
            // Prepend new event to state list
            setEvents((prev) => {
              const updated = [newEvent, ...prev];
              // Keep maximum 50 events
              return updated.slice(0, 50);
            });
            
            // Auto-select the incoming high threat event
            if (newEvent.classification !== 'SAFE') {
              setSelectedEvent(newEvent);
            }

            // Immediately update metrics
            fetchStats();
          }
        } catch (err) {
          console.error('Error parsing WebSocket message:', err);
        }
      };

      ws.onclose = () => {
        console.log('WebSocket Connection Closed. Attempting reconnect in 5s...');
        setWsStatus('DISCONNECTED');
        setTimeout(connectWebSocket, 5000);
      };

      ws.onerror = (err) => {
        console.error('WebSocket Error:', err);
        ws.close();
      };
    };

    connectWebSocket();

    // Stats polling fallback
    const statsInterval = setInterval(fetchStats, 5000);

    return () => {
      if (wsRef.current) wsRef.current.close();
      clearInterval(statsInterval);
    };
  }, []);

  // 3. User Simulation Mocks Triggers
  const triggerSimulation = async (type) => {
    // Generate realistic telemetry
    const transactionId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
    const timestamp = new Date().toISOString();
    let payload = {};

    switch (type) {
      case 'SAFE':
        payload = {
          transactionId,
          timestamp,
          userId: 'USER-1102',
          userName: 'Marcus Aurelius',
          amount: parseFloat((10 + Math.random() * 300).toFixed(2)),
          destination: 'ACCNT-203918 (Standard Savings)',
          ipAddress: '192.168.1.45',
          location: 'Italy',
          vpnActive: false,
          remoteAccessActive: false,
          biometricAnomalyIndex: parseFloat((Math.random() * 0.1).toFixed(3)),
          quantumExfiltrationSize: parseFloat((Math.random() * 0.5).toFixed(3)),
          threatScore: 4.2,
          classification: 'SAFE',
          explanation: 'Transaction processed normally. Telemetry patterns align with baseline authorization profile.'
        };
        break;

      case 'SOCIAL_ENGINEERING':
        payload = {
          transactionId,
          timestamp,
          userId: 'USER-3042',
          userName: 'David Miller',
          amount: parseFloat((4000 + Math.random() * 5000).toFixed(2)),
          destination: 'ACCNT-990823 (Crypto Vault)',
          ipAddress: '99.82.112.4',
          location: 'United States',
          vpnActive: true,
          remoteAccessActive: true,
          biometricAnomalyIndex: parseFloat((0.75 + Math.random() * 0.2).toFixed(3)),
          quantumExfiltrationSize: parseFloat((0.5 + Math.random() * 2).toFixed(3)),
          threatScore: 88.5,
          classification: 'BLOCKED',
          explanation: 'Zero-Trust dynamic intervention triggered: BLOCKED (88.5% threat index). Detected flags: Active Remote Access tool (AnyDesk/TeamViewer); Highly anomalous behavioral biometrics; VPN routing detected; High-velocity transfer value.'
        };
        break;

      case 'ACCOUNT_TAKEOVER':
        payload = {
          transactionId,
          timestamp,
          userId: 'USER-9281',
          userName: 'Elena Rostova',
          amount: parseFloat((1500 + Math.random() * 3000).toFixed(2)),
          destination: 'ACCNT-110283 (Shell Corporation Inc.)',
          ipAddress: '45.12.98.22',
          location: 'Seychelles',
          vpnActive: true,
          remoteAccessActive: false,
          biometricAnomalyIndex: parseFloat((0.50 + Math.random() * 0.15).toFixed(3)),
          quantumExfiltrationSize: parseFloat((0.1 + Math.random() * 1).toFixed(3)),
          threatScore: 42.0,
          classification: 'WARNING',
          explanation: 'Zero-Trust dynamic intervention triggered: WARNING (42.0% threat index). Detected flags: VPN routing detected via high-risk region: Seychelles; Moderate biometric/device interaction drift.'
        };
        break;

      case 'QUANTUM_EXFILTRATION':
        payload = {
          transactionId,
          timestamp,
          userId: 'USER-7719',
          userName: 'Yuki Tanaka',
          amount: parseFloat((5 + Math.random() * 100).toFixed(2)),
          destination: 'ACCNT-772918 (Online Merchant)',
          ipAddress: '185.112.144.9',
          location: 'Eastern Europe',
          vpnActive: true,
          remoteAccessActive: false,
          biometricAnomalyIndex: parseFloat((Math.random() * 0.2).toFixed(3)),
          quantumExfiltrationSize: parseFloat((150 + Math.random() * 400).toFixed(2)),
          threatScore: 92.5,
          classification: 'BLOCKED',
          explanation: 'Zero-Trust dynamic intervention triggered: BLOCKED (92.5% threat index). Detected flags: Concurrent quantum exfiltration indicator: massive bulk encrypted transfer (greater than 50 MB); VPN routing detected.'
        };
        break;

      default:
        return;
    }

    try {
      const response = await fetch(`${API_BASE}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        console.log(`Simulation trigger success: ${type}`);
      }
    } catch (err) {
      console.error('Failed to post simulation trigger event:', err);
    }
  };

  // 4. Incident Actions
  const handleAcknowledge = () => {
    alert(`Alert for ${selectedEvent?.transactionId} has been acknowledged and filed.`);
    // Optionally change card borders or status in UI
  };

  const handleFreeze = () => {
    alert(`CRITICAL ACTION SENT: Account of User ${selectedEvent?.userName} (${selectedEvent?.userId}) has been suspended. Destination address locked.`);
  };

  // 5. SVG Timeline calculations (recent 10 alerts threat indices)
  const getSvgCoordinates = () => {
    const recentAlerts = [...events].slice(0, 10).reverse();
    if (recentAlerts.length === 0) return '';
    
    const width = 500;
    const height = 120;
    const padding = 10;
    const totalPoints = Math.max(recentAlerts.length, 2);
    
    const points = recentAlerts.map((alert, index) => {
      const x = padding + (index * (width - 2 * padding)) / (totalPoints - 1);
      // SVG 0 is at top, so flip Y axis
      const y = height - padding - (alert.threatScore / 100) * (height - 2 * padding);
      return `${x},${y}`;
    });

    return points.join(' ');
  };

  const getSvgGlowLine = () => {
    const coordinates = getSvgCoordinates();
    return coordinates ? `M ${coordinates}` : '';
  };

  return (
    <div className="soc-container">
      {/* Header Panel */}
      <header className="soc-header">
        <div className="logo-section">
          <h1>SentinelFlow AI <span>SOC Gateway v2.6</span></h1>
        </div>
        <div className="header-status">
          <div className="status-indicator">
            <div className={`pulse-dot ${wsStatus === 'CONNECTED' ? 'connected' : 'disconnected'}`}></div>
            <span>SOC CHANNEL: {wsStatus}</span>
          </div>
          <div className={`system-state ${stats.systemStatus.toLowerCase()}`}>
            SYSTEM METRIC: {stats.systemStatus}
          </div>
        </div>
      </header>

      {/* Stats Counter Section */}
      <section className="stats-grid">
        <div className="stat-card processed">
          <span className="stat-label">Total Processed</span>
          <span className="stat-value">{stats.totalProcessed}</span>
        </div>
        <div className="stat-card blocked">
          <span className="stat-label">Blocked (Zero-Trust)</span>
          <span className="stat-value" style={{ color: 'var(--color-blocked)' }}>{stats.totalBlocked}</span>
        </div>
        <div className="stat-card warnings">
          <span className="stat-label">Telemetry Warnings</span>
          <span className="stat-value" style={{ color: 'var(--color-warning)' }}>{stats.totalWarnings}</span>
        </div>
        <div className="stat-card quantum">
          <span className="stat-label">Quantum Exfil Blocks</span>
          <span className="stat-value" style={{ color: 'var(--color-quantum)' }}>{stats.quantumExfiltrationEvents}</span>
        </div>
      </section>

      {/* Main Panel Layout */}
      <main className="soc-workspace">
        {/* Left: Stream Monitor */}
        <section className="panel">
          <div className="panel-header">
            <h2>Live Telemetry Stream</h2>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              Showing last {events.length} logs
            </span>
          </div>
          <div className="event-list">
            {events.length === 0 ? (
              <div className="details-placeholder">
                <div className="radar-icon"></div>
                <p>Awaiting incoming real-time telemetry stream...</p>
                <p style={{ fontSize: '12px' }}>Start the Python analytics engine or click mock triggers below.</p>
              </div>
            ) : (
              events.map((evt) => {
                const isSelected = selectedEvent?.transactionId === evt.transactionId;
                const classification = evt.classification.toLowerCase();
                const scoreColor = evt.threatScore > 60 ? 'high' : evt.threatScore > 25 ? 'mid' : 'low';
                
                return (
                  <div
                    key={evt.transactionId}
                    className={`event-card ${classification} ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedEvent(evt)}
                  >
                    <div className="event-card-header">
                      <span className="event-id">{evt.transactionId}</span>
                      <span className="event-time">
                        {new Date(evt.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="event-card-body">
                      <span className="event-user">{evt.userName}</span>
                      <span className="event-amount">${evt.amount.toLocaleString()}</span>
                    </div>
                    <div className="event-card-footer">
                      <span className={`event-badge ${classification}`}>
                        {evt.classification}
                      </span>
                      <span className={`threat-score-pill ${scoreColor}`}>
                        THREAT: {evt.threatScore}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Detailed Analysis Panel */}
        <section className="panel">
          <div className="panel-header">
            <h2>Correlation Investigation</h2>
          </div>
          {selectedEvent ? (
            <div className="details-content">
              {/* Event Header Status */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 700 }}>{selectedEvent.transactionId}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Triggered: {new Date(selectedEvent.timestamp).toLocaleString()}
                  </p>
                </div>
                <span className={`event-badge ${selectedEvent.classification.toLowerCase()}`} style={{ padding: '6px 12px', fontSize: '13px' }}>
                  {selectedEvent.classification}
                </span>
              </div>

              {/* Core Telemetry Meta */}
              <h4 className="details-section-title">Telemetry Metadata</h4>
              <div className="meta-grid">
                <div className="meta-item">
                  <span className="meta-label">User Target</span>
                  <span className="meta-value">{selectedEvent.userName} ({selectedEvent.userId})</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Source IP Address</span>
                  <span className="meta-value">{selectedEvent.ipAddress}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Destination Address</span>
                  <span className="meta-value">{selectedEvent.destination}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Network Geolocation</span>
                  <span className="meta-value">{selectedEvent.location || 'Local Net'}</span>
                </div>
              </div>

              {/* Telemetry Index Bars */}
              <h4 className="details-section-title">Ingested Vector Signals</h4>
              <div className="metrics-list">
                {/* Fraud Risk Threat Index */}
                <div className="metric-bar-container">
                  <div className="metric-bar-header">
                    <span className="metric-bar-label">Dynamic Threat Index</span>
                    <span className="metric-bar-value" style={{ color: selectedEvent.threatScore > 60 ? 'var(--color-blocked)' : selectedEvent.threatScore > 25 ? 'var(--color-warning)' : 'var(--color-safe)' }}>
                      {selectedEvent.threatScore}%
                    </span>
                  </div>
                  <div className="metric-bar-bg">
                    <div
                      className={`metric-bar-fill ${selectedEvent.threatScore > 60 ? 'critical' : selectedEvent.threatScore > 25 ? 'warning' : 'normal'}`}
                      style={{ width: `${selectedEvent.threatScore}%` }}
                    ></div>
                  </div>
                </div>

                {/* Biometric Hesitation Index */}
                <div className="metric-bar-container">
                  <div className="metric-bar-header">
                    <span className="metric-bar-label">Biometric Mouse/Typing Anomaly Index</span>
                    <span className="metric-bar-value">{selectedEvent.biometricAnomalyIndex}</span>
                  </div>
                  <div className="metric-bar-bg">
                    <div
                      className={`metric-bar-fill ${selectedEvent.biometricAnomalyIndex > 0.70 ? 'critical' : selectedEvent.biometricAnomalyIndex > 0.40 ? 'warning' : 'normal'}`}
                      style={{ width: `${selectedEvent.biometricAnomalyIndex * 100}%` }}
                    ></div>
                  </div>
                </div>

                {/* Quantum Data Exfiltration size */}
                <div className="metric-bar-container">
                  <div className="metric-bar-header">
                    <span className="metric-bar-label">Background Network Encrypted Transfer</span>
                    <span className="metric-bar-value">{selectedEvent.quantumExfiltrationSize} MB</span>
                  </div>
                  <div className="metric-bar-bg">
                    <div
                      className="metric-bar-fill quantum"
                      style={{ width: `${Math.min((selectedEvent.quantumExfiltrationSize / 600) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Telemetry Status Grid */}
                <div style={{ display: 'flex', gap: '16px', fontSize: '12px', marginTop: '4px' }}>
                  <div style={{ color: selectedEvent.remoteAccessActive ? 'var(--color-blocked)' : 'var(--text-muted)' }}>
                    ● REMOTE ACCESS: {selectedEvent.remoteAccessActive ? 'ACTIVE' : 'INACTIVE'}
                  </div>
                  <div style={{ color: selectedEvent.vpnActive ? 'var(--color-warning)' : 'var(--text-muted)' }}>
                    ● VPN TUNNEL: {selectedEvent.vpnActive ? 'ACTIVE' : 'INACTIVE'}
                  </div>
                </div>
              </div>

              {/* Explainable AI block */}
              <h4 className="details-section-title">Explainable Correlation Logic (AI Report)</h4>
              <div className="xai-card">
                <p>{selectedEvent.explanation}</p>
              </div>

              {/* Action Buttons */}
              <div className="action-area">
                <button className="btn btn-secondary" onClick={handleAcknowledge}>
                  Acknowledge Incident
                </button>
                {selectedEvent.classification !== 'SAFE' && (
                  <button className="btn btn-danger" onClick={handleFreeze}>
                    Freeze Account & Wallet
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="details-placeholder">
              <div className="radar-icon"></div>
              <p>Select a transaction log from the feed to view real-time explainable intelligence report.</p>
            </div>
          )}
        </section>
      </main>

      {/* Bottom section: Real-time charts + Simulator triggers console */}
      <section className="bottom-grid">
        {/* SVG Metrics Chart */}
        <article className="panel console-panel">
          <div className="panel-header">
            <h2>Real-Time Threat Score Timeline (Last 10 Logs)</h2>
          </div>
          <div className="chart-container">
            {events.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Awaiting data to generate graph...</p>
            ) : (
              <svg className="chart-svg" viewBox="0 0 500 130">
                {/* Horizontal reference lines */}
                <line x1="10" y1="10" x2="490" y2="10" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                <line x1="10" y1="60" x2="490" y2="60" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                <line x1="10" y1="110" x2="490" y2="110" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                
                {/* Reference values */}
                <text x="475" y="20" fill="var(--color-blocked)" fontSize="8" fontFamily="var(--font-mono)">60%</text>
                <text x="475" y="70" fill="var(--color-warning)" fontSize="8" fontFamily="var(--font-mono)">25%</text>
                <text x="475" y="120" fill="var(--color-safe)" fontSize="8" fontFamily="var(--font-mono)">0%</text>

                {/* Sparkline gradient fill */}
                <path
                  d={getSvgGlowLine()}
                  fill="none"
                  stroke="var(--color-purple)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </article>

        {/* Live Attack Simulator Controller */}
        <article className="panel console-panel">
          <div className="panel-header">
            <h2>SOC Interactive Simulation Console</h2>
          </div>
          <div className="console-grid">
            <button className="console-btn trigger-safe" onClick={() => triggerSimulation('SAFE')}>
              <div className="console-btn-title">
                <span className="pulse-dot"></span> Safe User Profile
              </div>
              <div className="console-btn-desc">
                Simulates standard checkout transfer. Low amount, normal IP/fingerprint.
              </div>
            </button>

            <button className="console-btn trigger-se" onClick={() => triggerSimulation('SOCIAL_ENGINEERING')}>
              <div className="console-btn-title" style={{ color: 'var(--color-warning)' }}>
                <span className="pulse-dot" style={{ backgroundColor: 'var(--color-warning)', boxShadow: '0 0 10px var(--color-warning)' }}></span> Social Eng. Threat
              </div>
              <div className="console-btn-desc">
                Simulates voice cloning scam. Remote access active, biometric jitter.
              </div>
            </button>

            <button className="console-btn trigger-ato" onClick={() => triggerSimulation('ACCOUNT_TAKEOVER')}>
              <div className="console-btn-title" style={{ color: 'var(--color-blocked)' }}>
                <span className="pulse-dot" style={{ backgroundColor: 'var(--color-blocked)', boxShadow: '0 0 10px var(--color-blocked)' }}></span> Account Takeover
              </div>
              <div className="console-btn-desc">
                Simulates VPN IP change with keyboard biometric speed shift.
              </div>
            </button>

            <button className="console-btn trigger-quantum" onClick={() => triggerSimulation('QUANTUM_EXFILTRATION')}>
              <div className="console-btn-title" style={{ color: 'var(--color-quantum)' }}>
                <span className="pulse-dot" style={{ backgroundColor: 'var(--color-quantum)', boxShadow: '0 0 10px var(--color-quantum)' }}></span> Quantum Exfiltration
              </div>
              <div className="console-btn-desc">
                Simulates bulk encrypted payloads transfers (harvest-now-decrypt-later).
              </div>
            </button>
          </div>
        </article>
      </section>
    </div>
  );
}
