import OpenAI from "openai";
import { tools, Tool } from "./tools.js";

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Converts our Tool format into the schema OpenAI's API expects */
function toOpenAITools(toolList: Tool[]): OpenAI.Chat.ChatCompletionTool[] {
  return toolList.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: "object",
        properties: tool.parameters,
        required: Object.keys(tool.parameters),
      },
    },
  }));
}

function log(prefix: string, message: string) {
  console.log(`\x1b[36m[${prefix}]\x1b[0m ${message}`);
}

// ─── Agent loop ─────────────────────────────────────────────────────────────

/**
 * Runs the agent loop:
 *  1. Sends the current message history to the LLM.
 *  2. If the LLM calls a tool → execute it, append the result, loop again.
 *  3. If the LLM replies without a tool call → we're done, return the answer.
 *
 * No framework, no magic — just the OpenAI chat API + a while loop.
 */
export async function runAgent(task: string): Promise<string> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("Missing OPENAI_API_KEY — copy .env.example to .env and fill it in.");
  }

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  // The conversation history the LLM will see on every iteration
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: [
        "You are a helpful assistant that can use tools to answer questions.",
        "Think step by step.",
        "Use tools whenever they are the best way to get accurate information.",
        "When you have a final answer, respond in plain text without calling any tool.",
      ].join(" "),
    },
    { role: "user", content: task },
  ];

  const openAITools = toOpenAITools(tools);
  const MAX_ITERATIONS = 10; // safety net — prevents infinite loops

  log("Agent", `Starting task: "${task}"\n`);

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    log("LLM", "Thinking...");

    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      tools: openAITools,
    });

    const assistantMessage = response.choices[0].message;
    messages.push(assistantMessage); // keep history up to date

    // ── Case 1: the LLM wants to use one or more tools ──────────────────────
    if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      for (const toolCall of assistantMessage.tool_calls) {
        const toolName = toolCall.function.name;
        const toolArgs = JSON.parse(toolCall.function.arguments) as Record<string, string>;

        log("Tool", `Calling "${toolName}" with args: ${JSON.stringify(toolArgs)}`);

        const tool = tools.find((t) => t.name === toolName);
        const result = tool
          ? await tool.execute(toolArgs)
          : `Error: tool "${toolName}" not found.`;

        log("Tool", `Result → ${result}\n`);

        // Feed the tool result back so the LLM can use it next iteration
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
      }
      continue; // loop again — let the LLM decide the next step
    }

    // ── Case 2: no tool calls → the LLM has its final answer ────────────────
    const finalAnswer = assistantMessage.content ?? "";
    log("Agent", `Done!\n`);
    return finalAnswer;
  }

  throw new Error(`Agent stopped after ${MAX_ITERATIONS} iterations without a final answer.`);
}
