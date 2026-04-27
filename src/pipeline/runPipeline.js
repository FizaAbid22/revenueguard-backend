const pool = require("../config/db");
const { fetchWooCommerceSnapshot } = require("../services/woocommerce");
const { saveMetrics } = require("../services/metrics");
const { detectAnomalies } = require("../services/anomaly");

async function markClientChecked(clientId, lastError = null) {
  await pool.query(
    `
      UPDATE clients
      SET last_checked_at = NOW(),
          last_error = $2,
          updated_at = NOW()
      WHERE id = $1
    `,
    [clientId, lastError]
  );
}

const runPipeline = async () => {
  console.log("Running full pipeline...");

  const clientsRes = await pool.query(`
    SELECT id, site_url, webhook_url, consumer_key, consumer_secret, webhook_secret
    FROM clients
    WHERE status = 'active'
    ORDER BY id ASC
  `);

  if (clientsRes.rows.length === 0) {
    console.log("No active clients registered");
    return;
  }

  for (const client of clientsRes.rows) {
    const snapshot = await fetchWooCommerceSnapshot(client);

    if (!snapshot) {
      console.log(`Snapshot failed for ${client.site_url}`);
      await markClientChecked(client.id, "Snapshot fetch failed");
      continue;
    }

    try {
      await pool.query(
        `
          INSERT INTO raw_data (client_id, platform, data_type, raw_json)
          VALUES ($1, $2, $3, $4)
        `,
        [client.id, snapshot.source, "snapshot", snapshot]
      );

      console.log(`Raw data saved for ${client.site_url}`);

      await saveMetrics(client, snapshot);
      console.log(`Metrics saved for ${client.site_url}`);

      await detectAnomalies(client, snapshot);
      await markClientChecked(client.id, null);
    } catch (error) {
      console.error(`Pipeline client error for ${client.site_url}:`, error.message);
      await markClientChecked(client.id, error.message);
    }
  }
};

module.exports = { runPipeline };
