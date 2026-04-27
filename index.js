const express = require("express");
const { PORT } = require("./src/config/env");
const { initDb } = require("./src/config/initDb");
const { startPipelineScheduler, runPipelineSafely } = require("./src/server");

const app = express();

app.use(express.json());

const registerClientRoute = require("./src/api/registerClient");
app.use("/api", registerClientRoute);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

async function startApp() {
  await initDb();

  app.listen(PORT, async () => {
    console.log(`API Server running on port ${PORT}`);
    startPipelineScheduler();
    await runPipelineSafely();
  });
}

startApp().catch((error) => {
  console.error("Startup error:", error.message);
  process.exit(1);
});
