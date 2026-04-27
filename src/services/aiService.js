const axios = require("axios");
const { OPENAI_API_KEY, OPENAI_MODEL } = require("../config/env");

const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

function buildAiInput({ client, anomaly, context }) {
  return [
    {
      role: "system",
      content: [
        {
          type: "input_text",
          text:
            "You are a senior ecommerce analyst for RevenueGuard. Analyze the anomaly context and return JSON only. Focus on likely causes of revenue or order movement, explain clearly for a store owner, and keep recommendations practical and specific."
        }
      ]
    },
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: JSON.stringify(
            {
              site_url: client.site_url,
              platform: anomaly.platform,
              metric_name: anomaly.metric_name,
              severity: anomaly.severity,
              change_percentage: anomaly.change_percentage,
              current_value: anomaly.current_value,
              previous_value: anomaly.previous_value,
              message: anomaly.message,
              context
            },
            null,
            2
          )
        }
      ]
    }
  ];
}

function buildResponseSchema() {
  return {
    type: "json_schema",
    name: "anomaly_report",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        summary: {
          type: "string"
        },
        likely_causes: {
          type: "array",
          items: {
            type: "string"
          }
        },
        recommendations: {
          type: "array",
          items: {
            type: "string"
          }
        }
      },
      required: ["summary", "likely_causes", "recommendations"]
    }
  };
}

function extractResponseText(rawResponse) {
  if (typeof rawResponse.output_text === "string" && rawResponse.output_text.trim() !== "") {
    return rawResponse.output_text;
  }

  if (!Array.isArray(rawResponse.output)) {
    return "";
  }

  const textParts = [];

  for (const item of rawResponse.output) {
    if (!Array.isArray(item.content)) {
      continue;
    }

    for (const content of item.content) {
      if (typeof content.text === "string" && content.text.trim() !== "") {
        textParts.push(content.text);
      }
    }
  }

  return textParts.join("\n").trim();
}

async function generateAnomalyReport({ client, anomaly, context }) {
  if (!OPENAI_API_KEY) {
    return {
      summary: "AI report skipped because OPENAI_API_KEY is not configured.",
      likely_causes: [],
      recommendations: [],
      model_name: OPENAI_MODEL,
      raw_response: null
    };
  }

  const response = await axios.post(
    OPENAI_RESPONSES_URL,
    {
      model: OPENAI_MODEL,
      input: buildAiInput({ client, anomaly, context }),
      reasoning: {
        effort: "low"
      },
      text: {
        format: buildResponseSchema()
      }
    },
    {
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      timeout: 30000
    }
  );

  const rawResponse = response.data;
  const outputText = extractResponseText(rawResponse);

  if (Array.isArray(rawResponse.output)) {
    const refusalItem = rawResponse.output.find((item) => item.type === "refusal");
    if (refusalItem) {
      throw new Error("OpenAI refused to generate the anomaly report");
    }
  }

  if (!outputText) {
    throw new Error(`OpenAI returned an empty response: ${JSON.stringify(rawResponse)}`);
  }

  const parsed = JSON.parse(outputText);

  return {
    summary: parsed.summary,
    likely_causes: Array.isArray(parsed.likely_causes) ? parsed.likely_causes : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    model_name: OPENAI_MODEL,
    raw_response: rawResponse
  };
}

module.exports = { generateAnomalyReport };
