require("dotenv").config();

module.exports = {
  PORT: parseInt(process.env.PORT || "3000", 10),
  PIPELINE_INTERVAL_MS: parseInt(
    process.env.PIPELINE_INTERVAL_MS || String(60 * 60 * 1000),
    10
  ),
  SNAPSHOT_WINDOW_MS: parseInt(
    process.env.SNAPSHOT_WINDOW_MS || String(24 * 60 * 60 * 1000),
    10
  ),
  FORCE_TEST_AI_ALERT: process.env.FORCE_TEST_AI_ALERT === "true",
  METRIC_BUCKET_MODE: process.env.METRIC_BUCKET_MODE || "hour",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-5.4-mini",
  WOO_URL: process.env.WOO_URL,
  WOO_CONSUMER_KEY: process.env.WOO_CONSUMER_KEY,
  WOO_CONSUMER_SECRET: process.env.WOO_CONSUMER_SECRET,
  WP_API_KEY: process.env.WP_API_KEY || "secret123"
};
