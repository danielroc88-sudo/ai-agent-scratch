import "dotenv/config";
import { runAgent } from "./agent.js";

// You can change this or pass a task as a CLI argument:
//   npm start "What is the capital of Japan and what's 123 * 456?"
const task =
  process.argv[2] ??
  "What is 1337 multiplied by 42? Also, give me a short summary of what a neural network is.";

runAgent(task)
  .then((answer) => {
    console.log("\n─────────────────────────────────────────");
    console.log("FINAL ANSWER:\n");
    console.log(answer);
    console.log("─────────────────────────────────────────\n");
  })
  .catch((err: Error) => {
    console.error("\x1b[31m[Error]\x1b[0m", err.message);
    process.exit(1);
  });
