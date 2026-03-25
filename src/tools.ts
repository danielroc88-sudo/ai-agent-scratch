// Each tool has a name, description, parameters schema, and an execute function.
// The agent uses the description and parameters to let the LLM decide when and how to use each tool.

export type ToolParam = {
  type: string;
  description: string;
};

export type Tool = {
  name: string;
  description: string;
  parameters: Record<string, ToolParam>;
  execute: (params: Record<string, string>) => Promise<string>;
};

export const tools: Tool[] = [
  {
    name: "calculate",
    description: "Evaluates a basic math expression and returns the result.",
    parameters: {
      expression: {
        type: "string",
        description: "A math expression to evaluate, e.g. '(12 * 8) / 3 + 100'",
      },
    },
    execute: async ({ expression }) => {
      // Only allow digits, operators and parentheses — no code injection possible
      if (!/^[\d\s+\-*/().]+$/.test(expression)) {
        return "Error: only basic math expressions are allowed (digits and + - * / . ())";
      }
      try {
        const result = Function(`"use strict"; return (${expression})`)();
        return String(result);
      } catch {
        return "Error: could not evaluate the expression";
      }
    },
  },

  {
    name: "get_current_time",
    description: "Returns the current date and time in ISO format.",
    parameters: {},
    execute: async () => new Date().toISOString(),
  },

  {
    name: "search_wikipedia",
    description:
      "Searches Wikipedia for a topic and returns a short summary. Useful for general knowledge questions.",
    parameters: {
      topic: {
        type: "string",
        description: "The topic or concept to look up on Wikipedia.",
      },
    },
    execute: async ({ topic }) => {
      const slug = encodeURIComponent(topic.replace(/ /g, "_"));
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`;
      const res = await fetch(url);
      if (!res.ok) return `No Wikipedia article found for: "${topic}"`;
      const data = (await res.json()) as { extract?: string; title?: string };
      return data.extract ?? "No summary available.";
    },
  },
];
