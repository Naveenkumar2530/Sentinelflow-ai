const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const { MongoClient } = require('mongodb');
const redis = require('redis');

// Server Configuration
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const app = express();
app.use(cors());
app.use(bodyParser.json());

// In-Memory Database Fallbacks (If MongoDB/Redis are not running locally)
const localEventsDb = [];
let localStats = {
  totalProcessed: 0,
  totalBlocked: 0,
  totalWarnings: 0,
  threatScoreSum: 0,
  quantumExfiltrationEvents: 0
};
const localCache = {};

let dbClient = null;
let db = null;
let useMongoFallback = false;

let redisClient = null;
let useRedisFallback = false;

// 1. Establish MongoDB Connection
async function connectMongo() {
  try {
    console.log(`[Database] Attempting connection to MongoDB at: ${MONGO_URI}`);
    dbClient = new MongoClient(MONGO_URI, { connectTimeoutMS: 5000, serverSelectionTimeoutMS: 5000 });
    await dbClient.connect();
    db = dbClient.db('sentinelflow');
    console.log('[Database] MongoDB connection established successfully.');
  } catch (err) {
    useMongoFallback = true;
    console.warn(`\n[Database WARNING] Could not connect to local MongoDB. Falling back to robust in-memory database storage.\nError: ${err.message}\n`);
  }
}

// 2. Establish Redis Connection
async function connectRedis() {
  try {
    console.log(`[Cache] Attempting connection to Redis at: ${REDIS_URL}`);
    redisClient = redis.createClient({ 
      url: REDIS_URL,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 1) {
            return new Error('Redis connection failed');
          }
          return 500; // retry once after 500ms
        }
      }
    });
    
    redisClient.on('error', (err) => {
      console.warn(`[Cache WARNING] Redis Error: ${err.message}`);
      useRedisFallback = true;
    });

    await redisClient.connect();
    console.log('[Cache] Redis connection established successfully.');
  } catch (err) {
    useRedisFallback = true;
    console.warn(`\n[Cache WARNING] Could not connect to local Redis. Falling back to robust in-memory caching.\nError: ${err.message}\n`);
  }
}

// Initialize server dependencies
const server = http.createServer(app);

// 3. Set Up WebSockets Server
const wss = new WebSocket.Server({ server });
const connectedClients = new Set();

wss.on('connection', (ws) => {
  console.log(`[WebSocket] New SOC Client connected. Active clients: ${connectedClients.size + 1}`);
  connectedClients.add(ws);

  // Send system confirmation
  ws.send(JSON.stringify({
    type: 'SYSTEM_STATUS',
    data: { message: 'Connected to SentinelFlow AI Orchestration Core' }
  }));

  ws.on('close', () => {
    connectedClients.delete(ws);
    console.log(`[WebSocket] Client disconnected. Active clients: ${connectedClients.size}`);
  });
});

// Helper: Broadcast payload to all connected WebSocket clients
function broadcast(type, data) {
  const payload = JSON.stringify({ type, data });
  for (const client of connectedClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// Helper: Write cache
async function cacheSet(key, value, expireSec = 3600) {
  if (useRedisFallback) {
    localCache[key] = value;
    return;
  }
  try {
    await redisClient.set(key, JSON.stringify(value), { EX: expireSec });
  } catch (err) {
    localCache[key] = value;
  }
}

// Helper: Get cache
async function cacheGet(key) {
  if (useRedisFallback) {
    return localCache[key] ? localCache[key] : null;
  }
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    return localCache[key] ? localCache[key] : null;
  }
}

// 4. Ingestion Endpoint: Correlated Cyber-Telemetry & Financial Transactions
app.post('/api/events', async (req, res) => {
  const event = req.body;
  
  // Basic validation
  if (!event.transactionId || event.amount === undefined || event.threatScore === undefined) {
    return res.status(400).json({ error: 'Invalid telemetry or transactional payload structure' });
  }

  // Ensure fields are populated
  const timestamp = event.timestamp || new Date().toISOString();
  const enrichedEvent = {
    ...event,
    timestamp,
    processedAt: new Date().toISOString()
  };

  console.log(`[Telemetry Ingestion] Received event ${event.transactionId}. Threat Score: ${event.threatScore}%. Classification: ${event.classification}`);

  // Save Event to DB
  if (!useMongoFallback) {
    try {
      const collection = db.collection('events');
      await collection.insertOne(enrichedEvent);
    } catch (err) {
      console.error('[Database Error] Failed to write event to MongoDB. Storing in memory instead.');
      localEventsDb.push(enrichedEvent);
    }
  } else {
    localEventsDb.push(enrichedEvent);
    // Keep in-memory DB size in check
    if (localEventsDb.length > 500) {
      localEventsDb.shift();
    }
  }

  // Update aggregated statistics
  const isBlocked = enrichedEvent.classification === 'BLOCKED';
  const isWarning = enrichedEvent.classification === 'WARNING';
  const hasQuantumRisk = enrichedEvent.quantumExfiltrationSize > 50.0; // Over 50MB is quantum alert

  if (!useMongoFallback) {
    try {
      const statsCol = db.collection('stats');
      await statsCol.updateOne(
        { _id: 'global_counters' },
        { 
          $inc: { 
            totalProcessed: 1, 
            totalBlocked: isBlocked ? 1 : 0, 
            totalWarnings: isWarning ? 1 : 0,
            threatScoreSum: enrichedEvent.threatScore,
            quantumExfiltrationEvents: hasQuantumRisk ? 1 : 0
          } 
        },
        { upsert: true }
      );
    } catch (err) {
      console.error('[Database Error] Failed to update stats in MongoDB.');
    }
  }

  // Update local stats anyway to keep memory-based readings quick
  localStats.totalProcessed += 1;
  if (isBlocked) localStats.totalBlocked += 1;
  if (isWarning) localStats.totalWarnings += 1;
  localStats.threatScoreSum += enrichedEvent.threatScore;
  if (hasQuantumRisk) localStats.quantumExfiltrationEvents += 1;

  // Cache latest alert for the dashboard quick read
  await cacheSet('latest_ingested_event', enrichedEvent, 600);

  // Broadcast to all active WebSocket clients in the SOC
  broadcast('NEW_ALERT', enrichedEvent);

  res.status(201).json({
    success: true,
    message: 'Telemetry logged and correlated successfully',
    transactionId: enrichedEvent.transactionId,
    riskVerdict: enrichedEvent.classification
  });
});

// 5. REST Endpoint: Retrieve recent alerts
app.get('/api/alerts', async (req, res) => {
  if (!useMongoFallback) {
    try {
      const collection = db.collection('events');
      const alerts = await collection.find({}).sort({ timestamp: -1 }).limit(50).toArray();
      return res.json(alerts);
    } catch (err) {
      console.error('[Database Error] Failed to fetch events from MongoDB. Using local fallback.');
    }
  }
  
  // Fallback to memory DB sorted by time (descending)
  const memoryAlerts = [...localEventsDb].reverse().slice(0, 50);
  res.json(memoryAlerts);
});

// 6. REST Endpoint: Retrieve SOC metrics
app.get('/api/stats', async (req, res) => {
  let statsObj = { ...localStats };

  if (!useMongoFallback) {
    try {
      const statsCol = db.collection('stats');
      const mongoStats = await statsCol.findOne({ _id: 'global_counters' });
      if (mongoStats) {
        statsObj = {
          totalProcessed: mongoStats.totalProcessed,
          totalBlocked: mongoStats.totalBlocked,
          totalWarnings: mongoStats.totalWarnings,
          threatScoreSum: mongoStats.threatScoreSum,
          quantumExfiltrationEvents: mongoStats.quantumExfiltrationEvents
        };
      }
    } catch (err) {
      console.error('[Database Error] Failed to fetch stats from MongoDB. Using local.');
    }
  }

  const avgThreat = statsObj.totalProcessed > 0 
    ? Math.round(statsObj.threatScoreSum / statsObj.totalProcessed) 
    : 0;

  // Determine system status
  let systemStatus = 'NORMAL';
  if (avgThreat > 55 || (statsObj.totalBlocked / statsObj.totalProcessed) > 0.25) {
    systemStatus = 'CRITICAL';
  } else if (avgThreat > 25 || (statsObj.totalBlocked / statsObj.totalProcessed) > 0.08) {
    systemStatus = 'ELEVATED';
  }

  res.json({
    totalProcessed: statsObj.totalProcessed,
    totalBlocked: statsObj.totalBlocked,
    totalWarnings: statsObj.totalWarnings,
    avgThreatScore: avgThreat,
    quantumExfiltrationEvents: statsObj.quantumExfiltrationEvents,
    systemStatus
  });
});

// Initialize connection and start listening
async function bootstrap() {
  await connectMongo();
  await connectRedis();

  server.listen(PORT, () => {
    console.log(`===========================================================`);
    console.log(`   SENTINELFLOW AI - ORCHESTRATION GATEWAY RUNNING`);
    console.log(`   HTTP Endpoint: http://localhost:${PORT}`);
    console.log(`   WebSocket URL: ws://localhost:${PORT}`);
    console.log(`===========================================================`);
  });
}

bootstrap();
