const pool = require("../config/db");
const { sendAlertToWP } = require("../services/alertService");
const { generateAnomalyReport } = require("../services/aiService");
const { SNAPSHOT_WINDOW_MS, FORCE_TEST_AI_ALERT } = require("../config/env");

function buildWindowLabel(windowMs, prefix) {
  const minutes = Math.round(windowMs / (60 * 1000));

  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${prefix} ${hours}h`;
  }

  return `${prefix} ${minutes}m`;
}

function calculateSeverity(changePercent) {
  const absChange = Math.abs(changePercent);

  if (absChange >= 40) return "critical";
  if (absChange >= 25) return "high";
  if (absChange >= 15) return "medium";
  return "low";
}

function calculateChange(current, previous) {
  if (!previous) {
    return null;
  }

  return ((current - previous) / previous) * 100;
}

function buildReasonContext(snapshot) {
  return {
    current_24h_orders: snapshot.windows.current.total_orders,
    previous_24h_orders: snapshot.windows.previous.total_orders,
    current_24h_revenue: snapshot.windows.current.total_revenue,
    previous_24h_revenue: snapshot.windows.previous.total_revenue,
    current_24h_canceled_orders: snapshot.windows.current.canceled_orders,
    previous_24h_canceled_orders: snapshot.windows.previous.canceled_orders,
    current_top_products: snapshot.windows.current.top_products,
    previous_top_products: snapshot.windows.previous.top_products,
    stock_issues: snapshot.inventory,
    windows: {
      current: {
        start: snapshot.windows.current.start,
        end: snapshot.windows.current.end
      },
      previous: {
        start: snapshot.windows.previous.start,
        end: snapshot.windows.previous.end
      }
    }
  };
}

function buildManualTestAnomaly(snapshot) {
  const currentOrders = snapshot.windows.current.total_orders;
  const previousOrders = snapshot.windows.previous.total_orders;
  const currentRevenue = snapshot.windows.current.total_revenue;
  const previousRevenue = snapshot.windows.previous.total_revenue;

  return {
    id: null,
    platform: "woocommerce",
    metric_name: "manual_snapshot_test",
    current_value: currentOrders,
    previous_value: previousOrders,
    change_percentage: previousOrders
      ? ((currentOrders - previousOrders) / previousOrders) * 100
      : 0,
    severity: "medium",
    message: `Manual AI snapshot test using ${currentOrders} current orders, ${previousOrders} previous orders, current revenue ${currentRevenue}, previous revenue ${previousRevenue}, and inventory stock issues for dashboard verification. Focus on sold products and out-of-stock items.`
  };
}

const METRICS = [
  {
    name: "revenue_24h",
    getValues: (snapshot) => ({
      current: snapshot.windows.current.total_revenue,
      previous: snapshot.windows.previous.total_revenue
    })
  },
  {
    name: "orders_24h",
    getValues: (snapshot) => ({
      current: snapshot.windows.current.total_orders,
      previous: snapshot.windows.previous.total_orders
    })
  }
];

async function ensureAiReport({ client, anomalyRow, context }) {
  if (!anomalyRow?.id) {
    return null;
  }

  const existingReport = await pool.query(
    `
      SELECT id, ai_summary, ai_causes, ai_recommendations, model_name
      FROM reports
      WHERE anomaly_id = $1
      LIMIT 1
    `,
    [anomalyRow.id]
  );

  if (existingReport.rows.length > 0) {
    const report = existingReport.rows[0];
    return {
      summary: report.ai_summary,
      likely_causes: Array.isArray(report.ai_causes) ? report.ai_causes : [],
      recommendations: Array.isArray(report.ai_recommendations) ? report.ai_recommendations : [],
      model_name: report.model_name || null,
      raw_response: null
    };
  }

  const aiReport = await generateAnomalyReport({
    client,
    anomaly: anomalyRow,
    context
  });

  await pool.query(
    `
      INSERT INTO reports
      (client_id, anomaly_id, platform, metric_name, ai_summary, ai_causes, ai_recommendations, model_name, raw_response)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `,
    [
      client.id,
      anomalyRow.id,
      anomalyRow.platform,
      anomalyRow.metric_name,
      aiReport.summary,
      JSON.stringify(aiReport.likely_causes),
      JSON.stringify(aiReport.recommendations),
      aiReport.model_name,
      aiReport.raw_response ? JSON.stringify(aiReport.raw_response) : null
    ]
  );

  return aiReport;
}

const detectAnomalies = async (client, snapshot) => {
  try {
    const reasonContext = buildReasonContext(snapshot);
    let alertSent = false;

    for (const metric of METRICS) {
      const { current, previous } = metric.getValues(snapshot);

      console.log(`${client.site_url} ${metric.name} current:`, current);
      console.log(`${client.site_url} ${metric.name} previous:`, previous);

      const change = calculateChange(current, previous);

      if (change === null) {
        console.log(`Not enough data for ${metric.name} on ${client.site_url}`);
        continue;
      }

      const severity = calculateSeverity(change);

      if (severity === "low") {
        console.log(`No anomaly for ${metric.name} on ${client.site_url}`);
        continue;
      }

      const direction = change >= 0 ? "increased" : "dropped";
      const message = `${metric.name} ${direction} by ${change.toFixed(2)}% comparing ${buildWindowLabel(SNAPSHOT_WINDOW_MS, "last")} vs ${buildWindowLabel(SNAPSHOT_WINDOW_MS, "previous")} (${severity})`;

      const existing = await pool.query(
        `
          SELECT id, platform, metric_name, current_value, previous_value, change_percentage, severity, message
          FROM anomalies
          WHERE client_id = $1
            AND metric_name = $2
            AND severity = $3
            AND created_at >= NOW() - INTERVAL '24 hours'
          LIMIT 1
        `,
        [client.id, metric.name, severity]
      );

      if (existing.rows.length > 0) {
        console.log(`Already alerted recently: ${metric.name} for ${client.site_url}`);
        try {
          const aiReport = await ensureAiReport({
            client,
            anomalyRow: existing.rows[0],
            context: reasonContext
          });

          if (aiReport) {
            await sendAlertToWP(client, {
              platform: "woocommerce",
              metric: existing.rows[0].metric_name,
              current: existing.rows[0].current_value,
              previous: existing.rows[0].previous_value,
              change: existing.rows[0].change_percentage,
              severity: existing.rows[0].severity,
              message: existing.rows[0].message,
              context: reasonContext,
              ai_report: {
                summary: aiReport.summary,
                likely_causes: aiReport.likely_causes,
                recommendations: aiReport.recommendations,
                model_name: aiReport.model_name
              }
            });
            alertSent = true;
          }
        } catch (aiError) {
          console.error(`AI backfill failed for ${client.site_url}:`, aiError.message);
        }
        continue;
      }

      const anomalyInsert = await pool.query(
        `
          INSERT INTO anomalies
          (client_id, platform, metric_name, current_value, previous_value, change_percentage, severity, message, context_json)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING id, platform, metric_name, current_value, previous_value, change_percentage, severity, message
        `,
        [
          client.id,
          "woocommerce",
          metric.name,
          current,
          previous,
          change,
          severity,
          message,
          reasonContext
        ]
      );

      let aiReport = null;

      try {
        aiReport = await ensureAiReport({
          client,
          anomalyRow: anomalyInsert.rows[0],
          context: reasonContext
        });
      } catch (aiError) {
        console.error(`AI report failed for ${client.site_url}:`, aiError.message);
      }

      await sendAlertToWP(client, {
        platform: "woocommerce",
        metric: metric.name,
        current,
        previous,
        change,
        severity,
        message,
        context: reasonContext,
        ai_report: aiReport
          ? {
              summary: aiReport.summary,
              likely_causes: aiReport.likely_causes,
              recommendations: aiReport.recommendations,
              model_name: aiReport.model_name
            }
          : null
      });
      alertSent = true;
    }

    if (FORCE_TEST_AI_ALERT && !alertSent) {
      console.log(`Sending manual AI test alert for ${client.site_url}`);

      const testAnomaly = buildManualTestAnomaly(snapshot);
      const aiReport = await generateAnomalyReport({
        client,
        anomaly: testAnomaly,
        context: reasonContext
      });

      await sendAlertToWP(client, {
        platform: "woocommerce",
        metric: testAnomaly.metric_name,
        current: testAnomaly.current_value,
        previous: testAnomaly.previous_value,
        change: testAnomaly.change_percentage,
        severity: testAnomaly.severity,
        message: testAnomaly.message,
        context: reasonContext,
        ai_report: {
          summary: aiReport.summary,
          likely_causes: aiReport.likely_causes,
          recommendations: aiReport.recommendations,
          model_name: aiReport.model_name
        }
      });
    }
  } catch (error) {
    console.error("Anomaly Engine Error:", error.message);
  }
};

module.exports = { detectAnomalies };
