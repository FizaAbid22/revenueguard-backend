const axios = require("axios");

const sendAlertToWP = async (client, payload) => {
  try {
    const response = await axios.post(client.webhook_url, payload, {
      headers: {
        "Content-Type": "application/json",
        "x-api-key": client.webhook_secret
      }
    });

    console.log("Alert sent to:", client.site_url);
    return response;
  } catch (error) {
    console.error(
      "Alert Service Error:",
      client?.site_url || "unknown client",
      error.response?.data || error.message
    );
    throw error;
  }
};

module.exports = { sendAlertToWP };
