const pool = require("./db");

const statements = [
  `
    CREATE TABLE IF NOT EXISTS clients (
      id SERIAL PRIMARY KEY,
      site_url TEXT NOT NULL UNIQUE,
      webhook_url TEXT NOT NULL,
      consumer_key TEXT,
      consumer_secret TEXT,
      webhook_secret TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `,
  `
    ALTER TABLE clients
    ADD COLUMN IF NOT EXISTS webhook_secret TEXT
  `,
  `
    ALTER TABLE clients
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active'
  `,
  `
    ALTER TABLE clients
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  `,
  `
    ALTER TABLE clients
    ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMP
  `,
  `
    ALTER TABLE clients
    ADD COLUMN IF NOT EXISTS last_error TEXT
  `,
  `
    CREATE TABLE IF NOT EXISTS raw_data (
      id SERIAL PRIMARY KEY,
      client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
      platform VARCHAR(50) NOT NULL,
      data_type VARCHAR(50) NOT NULL,
      raw_json JSONB NOT NULL,
      fetched_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `,
  `
    ALTER TABLE raw_data
    ADD COLUMN IF NOT EXISTS client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE
  `,
  `
    CREATE TABLE IF NOT EXISTS metrics (
      id SERIAL PRIMARY KEY,
      client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
      metric_name VARCHAR(100) NOT NULL,
      metric_value NUMERIC(20, 4) NOT NULL DEFAULT 0,
      source_platform VARCHAR(50) NOT NULL,
      timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
      bucket_start TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `,
  `
    ALTER TABLE metrics
    ADD COLUMN IF NOT EXISTS client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE
  `,
  `
    ALTER TABLE metrics
    ADD COLUMN IF NOT EXISTS bucket_start TIMESTAMP NOT NULL DEFAULT NOW()
  `,
  `
    ALTER TABLE metrics
    DROP CONSTRAINT IF EXISTS unique_metric_bucket
  `,
  `
    DROP INDEX IF EXISTS unique_metric_bucket
  `,
  `
    CREATE UNIQUE INDEX IF NOT EXISTS metrics_client_metric_bucket_key
    ON metrics (client_id, metric_name, source_platform, bucket_start)
  `,
  `
    CREATE TABLE IF NOT EXISTS anomalies (
      id SERIAL PRIMARY KEY,
      client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
      platform VARCHAR(50) NOT NULL,
      metric_name VARCHAR(100) NOT NULL,
      current_value NUMERIC(20, 4) NOT NULL DEFAULT 0,
      previous_value NUMERIC(20, 4) NOT NULL DEFAULT 0,
      change_percentage NUMERIC(10, 2) NOT NULL DEFAULT 0,
      severity VARCHAR(20) NOT NULL DEFAULT 'low',
      message TEXT NOT NULL,
      context_json JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `,
  `
    ALTER TABLE anomalies
    ADD COLUMN IF NOT EXISTS client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE
  `,
  `
    ALTER TABLE anomalies
    ADD COLUMN IF NOT EXISTS context_json JSONB
  `,
  `
    CREATE TABLE IF NOT EXISTS reports (
      id SERIAL PRIMARY KEY,
      client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
      anomaly_id INTEGER REFERENCES anomalies(id) ON DELETE CASCADE,
      platform VARCHAR(50) NOT NULL,
      metric_name VARCHAR(100) NOT NULL,
      ai_summary TEXT NOT NULL,
      ai_causes JSONB,
      ai_recommendations JSONB,
      model_name VARCHAR(100),
      raw_response JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS anomaly_id INTEGER REFERENCES anomalies(id) ON DELETE CASCADE
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS platform VARCHAR(50)
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS metric_name VARCHAR(100)
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS ai_summary TEXT
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS ai_causes JSONB
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS ai_recommendations JSONB
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS model_name VARCHAR(100)
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS raw_response JSONB
  `,
  `
    ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW()
  `,
  `
    CREATE UNIQUE INDEX IF NOT EXISTS reports_anomaly_id_key
    ON reports (anomaly_id)
  `
];

async function initDb() {
  for (const statement of statements) {
    await pool.query(statement);
  }
}

module.exports = { initDb };
