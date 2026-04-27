const express = require("express");
const router = express.Router();
const pool = require("../config/db");

function normalizeSiteUrl(url = "") {
  return String(url).trim().replace(/\/$/, "");
}

router.post("/register-client", async (req, res) => {
  try {
    const siteUrl = normalizeSiteUrl(req.body.site_url);
    const webhookUrl = normalizeSiteUrl(req.body.webhook_url);
    const {
      consumer_key,
      consumer_secret,
      webhook_secret
    } = req.body;

    if (!siteUrl || !webhookUrl || !consumer_key || !consumer_secret || !webhook_secret) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const result = await pool.query(
      `
        INSERT INTO clients (
          site_url,
          webhook_url,
          consumer_key,
          consumer_secret,
          webhook_secret,
          status,
          last_error,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, 'active', NULL, NOW())
        ON CONFLICT (site_url)
        DO UPDATE SET
          webhook_url = EXCLUDED.webhook_url,
          consumer_key = EXCLUDED.consumer_key,
          consumer_secret = EXCLUDED.consumer_secret,
          webhook_secret = EXCLUDED.webhook_secret,
          status = 'active',
          last_error = NULL,
          updated_at = NOW()
        RETURNING id, site_url, webhook_url, status, last_checked_at, last_error, updated_at
      `,
      [siteUrl, webhookUrl, consumer_key, consumer_secret, webhook_secret]
    );

    console.log("Client registered:", siteUrl);

    res.json({
      status: "success",
      message: "Store connected. Monitoring is active and will run on the backend schedule.",
      client: result.rows[0]
    });
  } catch (error) {
    console.error("Register Client Error:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/disconnect-client", async (req, res) => {
  try {
    const siteUrl = normalizeSiteUrl(req.body.site_url);
    const { webhook_secret } = req.body;

    if (!siteUrl || !webhook_secret) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const result = await pool.query(
      `
        UPDATE clients
        SET status = 'inactive',
            updated_at = NOW()
        WHERE site_url = $1
          AND webhook_secret = $2
        RETURNING id, site_url, status, last_checked_at, last_error, updated_at
      `,
      [siteUrl, webhook_secret]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Client not found" });
    }

    console.log("Client disconnected:", siteUrl);

    res.json({
      status: "success",
      message: "Store disconnected. Monitoring is paused until you connect again.",
      client: result.rows[0]
    });
  } catch (error) {
    console.error("Disconnect Client Error:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/client-status", async (req, res) => {
  try {
    const siteUrl = normalizeSiteUrl(req.query.site_url);

    if (!siteUrl) {
      return res.status(400).json({ error: "site_url is required" });
    }

    const result = await pool.query(
      `
        SELECT
          id,
          site_url,
          status,
          webhook_url,
          last_checked_at,
          last_error,
          updated_at
        FROM clients
        WHERE site_url = $1
        LIMIT 1
      `,
      [siteUrl]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Client not found" });
    }

    res.json({
      status: "success",
      client: result.rows[0]
    });
  } catch (error) {
    console.error("Client Status Error:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
