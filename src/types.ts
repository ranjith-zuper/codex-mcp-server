import { z } from 'zod';

// Tool constants
export const TOOLS = {
  CODEX: 'codex',
  REVIEW: 'review',
  PING: 'ping',
  HELP: 'help',
  LIST_SESSIONS: 'listSessions',
  WEBSEARCH: 'websearch',
} as const;

export type ToolName = typeof TOOLS[keyof typeof TOOLS];

// Codex model constants
export const CODEX_DEFAULT_MODEL_ENV_VAR = 'CODEX_DEFAULT_MODEL' as const;

// Default model used when the caller does not specify one and no
// CODEX_DEFAULT_MODEL env var is set. gpt-5.6-sol is OpenAI's current flagship
// and, unlike the old `-codex` default, is compatible with ChatGPT-account
// authentication (see tuannvm/codex-mcp-server#192).
export const DEFAULT_CODEX_MODEL = 'gpt-5.6-sol' as const;

// Sentinel value (usable as the `model` argument or CODEX_DEFAULT_MODEL) that
// tells the server to omit the model flag entirely and defer to the user's
// ~/.codex/config.toml default. Useful for ChatGPT accounts without access to
// the default model above.
export const CONFIG_MODEL_SENTINEL = 'config' as const;

// Available model options (advisory only). The `model` argument accepts ANY
// string, so newer models work without a code change; this list is surfaced in
// the tool description to help clients pick a value.
export const AVAILABLE_CODEX_MODELS = [
  'gpt-5.6',
  'gpt-5.6-sol',
  'gpt-5.6-terra',
  'gpt-5.6-luna',
  'gpt-5.5',
  'gpt-5.3-codex',
  'gpt-5.2-codex',
  'gpt-5.1-codex',
  'gpt-5.1-codex-max',
  'gpt-5-codex',
  'gpt-4o',
  'o3',
  'o4-mini',
] as const;

/**
 * Resolve the model to pass to the Codex CLI.
 * Priority: explicit argument > CODEX_DEFAULT_MODEL env var > DEFAULT_CODEX_MODEL.
 *
 * Returns undefined only when the caller opts out via the `config` sentinel; in
 * that case callers MUST omit the model flag entirely so the Codex CLI falls
 * back to the user's `~/.codex/config.toml` default. This escape hatch matters
 * for ChatGPT accounts that reject certain models with HTTP 400
 * (see tuannvm/codex-mcp-server#192).
 */
export const resolveModel = (model?: string): string | undefined => {
  const requested = (model ?? process.env[CODEX_DEFAULT_MODEL_ENV_VAR])?.trim();
  // Explicit opt-out: defer to the user's ~/.codex/config.toml default.
  if (requested === CONFIG_MODEL_SENTINEL) return undefined;
  return requested ? requested : DEFAULT_CODEX_MODEL;
};

// Helper function to generate model description
export const getModelDescription = (toolType: 'codex' | 'review') => {
  const modelList = AVAILABLE_CODEX_MODELS.join(', ');
  const subject =
    toolType === 'codex'
      ? 'Specify which model to use'
      : 'Specify which model to use for the review';
  return `${subject}. Any Codex-supported model string is accepted (defaults to ${DEFAULT_CODEX_MODEL}). Pass "${CONFIG_MODEL_SENTINEL}" to defer to your ~/.codex/config.toml default (e.g. for ChatGPT accounts without access to the default model). Common options: ${modelList}`;
};

// Tool annotations for MCP 2025-11-25 spec
export interface ToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

// Tool definition interface
export interface ToolDefinition {
  name: ToolName;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
  };
  outputSchema?: {
    type: 'object';
    properties?: Record<string, unknown>;
    required?: string[];
  };
  annotations?: ToolAnnotations;
}

// Tool result interface matching MCP SDK expectations
export interface ToolResult {
  content: Array<{
    type: 'text';
    text: string;
    _meta?: Record<string, unknown>;
  }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
  _meta?: Record<string, unknown>;
}

// Server configuration
export interface ServerConfig {
  name: string;
  version: string;
}

// Sandbox mode enum
export const SandboxMode = z.enum([
  'read-only',
  'workspace-write',
  'danger-full-access',
]);

// Zod schemas for tool arguments
export const CodexToolSchema = z.object({
  prompt: z.string(),
  sessionId: z
    .string()
    .max(256, { error: 'Session ID must be 256 characters or fewer' })
    .regex(/^[a-zA-Z0-9_-]+$/, {
      error: 'Session ID can only contain letters, numbers, hyphens, and underscores',
    })
    .optional(),
  resetSession: z.boolean().optional(),
  model: z.string().optional(),
  reasoningEffort: z.enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh']).optional(),
  sandbox: SandboxMode.optional(),
  fullAuto: z.boolean().optional(),
  workingDirectory: z.string().optional(),
  callbackUri: z.string().optional(),
});

// Review tool schema
export const ReviewToolSchema = z.object({
  prompt: z.string().optional(),
  uncommitted: z.boolean().optional(),
  base: z.string().optional(),
  commit: z.string().optional(),
  title: z.string().optional(),
  model: z.string().optional(),
  workingDirectory: z.string().optional(),
});

export const PingToolSchema = z.object({
  message: z.string().optional(),
});

export const HelpToolSchema = z.object({});

export const ListSessionsToolSchema = z.object({});

// Web search tool schema
export const WebSearchToolSchema = z.object({
  query: z.string().min(1, 'Search query cannot be empty'),
  numResults: z.number().int().min(1).max(50).optional().default(10),
  searchDepth: z.enum(['basic', 'full']).optional().default('basic'),
});

export type CodexToolArgs = z.infer<typeof CodexToolSchema>;
export type ReviewToolArgs = z.infer<typeof ReviewToolSchema>;
export type PingToolArgs = z.infer<typeof PingToolSchema>;
export type ListSessionsToolArgs = z.infer<typeof ListSessionsToolSchema>;
export type WebSearchToolArgs = z.infer<typeof WebSearchToolSchema>;

// Command execution result
export interface CommandResult {
  stdout: string;
  stderr: string;
}

// Progress token from MCP request metadata
export type ProgressToken = string | number;

// Context passed to tool handlers for sending progress notifications
export interface ToolHandlerContext {
  progressToken?: ProgressToken;
  sendProgress: (message: string, progress?: number, total?: number) => Promise<void>;
}
