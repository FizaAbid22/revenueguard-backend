const pool = require("../config/db");
const { METRIC_BUCKET_MODE } = require("../config/env");

function getBucketStart() {
  const bucketStart = new Date();

  if (METRIC_BUCKET_MODE === "minute") {
    bucketStart.setSeconds(0, 0);
    return bucketStart;
  }

  bucketStart.setMinutes(0, 0, 0);
  return bucketStart;
}

const saveMetrics = async (client, snapshot) => {
  try {
    const bucketStart = getBucketStart();
    const bucketISO = bucketStart.toISOString();
    const currentWindow = snapshot.windows.current;
    const previousWindow = snapshot.windows.previous;
    const inventory = snapshot.inventory;

    const metricList = [
      { name: "orders_24h_current", value: currentWindow.total_orders },
      { name: "revenue_24h_current", value: currentWindow.total_revenue },
      { name: "orders_24h_previous", value: previousWindow.total_orders },
      { name: "revenue_24h_previous", value: previousWindow.total_revenue },
      { name: "canceled_orders_24h_current", value: currentWindow.canceled_orders },
      { name: "canceled_orders_24h_previous", value: previousWindow.canceled_orders },
      { name: "out_of_stock_products", value: inventory.out_of_stock_count },
      { name: "low_stock_products", value: inventory.low_stock_count }
    ];

    console.log(`Saving metrics for ${client.site_url}:`, metricList);

    for (const metric of metricList) {
      await pool.query(
        `
          INSERT INTO metrics
          (client_id, metric_name, metric_value, source_platform, timestamp, bucket_start)
          VALUES ($1, $2, $3, $4, NOW(), $5)
          ON CONFLICT (client_id, metric_name, source_platform, bucket_start)
          DO UPDATE SET metric_value = EXCLUDED.metric_value
        `,
        [client.id, metric.name, metric.value, "woocommerce", bucketISO]
      );
    }
  } catch (error) {
    console.error(`Metrics Error for ${client.site_url}:`, error.message);
  }
};

module.exports = { saveMetrics };
