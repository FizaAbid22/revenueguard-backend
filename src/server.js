const { runPipeline } = require("./pipeline/runPipeline");
const { PIPELINE_INTERVAL_MS } = require("./config/env");

let pipelineTimer = null;
let pipelineInProgress = false;

const runPipelineSafely = async () => {
  if (pipelineInProgress) {
    console.log("Pipeline already running. Skipping this cycle.");
    return;
  }

  console.log("Pipeline trigger fired");
  pipelineInProgress = true;

  try {
    await runPipeline();
    console.log("Pipeline completed");
  } catch (err) {
    console.error("Pipeline error:", err.message);
  } finally {
    pipelineInProgress = false;
  }
};

const startPipelineScheduler = () => {
  if (pipelineTimer) {
    return pipelineTimer;
  }

  pipelineTimer = setInterval(runPipelineSafely, PIPELINE_INTERVAL_MS);
  console.log(`Pipeline scheduler started (${PIPELINE_INTERVAL_MS}ms)`);

  return pipelineTimer;
};

module.exports = { startPipelineScheduler, runPipelineSafely };
