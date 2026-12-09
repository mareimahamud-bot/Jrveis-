export interface ToolDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  authType: 'none' | 'api_key' | 'oauth2' | 'service_account' | 'device_permission';
  requiredScopes: string[];
  supportedOperations: string[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  status: 'available' | 'planned' | 'requires_configuration';
  rateLimit?: string;
  notes?: string;
}

const tools: ToolDefinition[] = [
  { id: 'workspace', name: 'Project Workspace', category: 'files', description: 'Read/write/list project files in isolated workspace.', authType: 'none', requiredScopes: [], supportedOperations: ['read', 'write', 'list', 'delete', 'export'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available' },
  { id: 'sandbox-runner', name: 'Sandbox Runner', category: 'execution', description: 'Execute code in isolated sandbox (Docker).', authType: 'none', requiredScopes: [], supportedOperations: ['run', 'test', 'build'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', notes: 'Docker executor via the Engine API over the unix socket (SANDBOX_DOCKER_SOCKET). Runs node/python/shell code in an isolated, network-disabled container with memory/CPU limits, read-only rootfs and no privileges. A live Docker daemon is required — execution fails with docker_unavailable (503) when the daemon is unreachable.' },
  { id: 'web-search', name: 'Web Search', category: 'research', description: 'Search the web via configured provider.', authType: 'api_key', requiredScopes: [], supportedOperations: ['search'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'browser-automation', name: 'Browser Automation', category: 'automation', description: 'Automate browser flows via Playwright.', authType: 'none', requiredScopes: [], supportedOperations: ['navigate', 'click', 'fill', 'screenshot', 'extract'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'git', name: 'Git', category: 'development', description: 'Git operations in workspace.', authType: 'none', requiredScopes: [], supportedOperations: ['clone', 'commit', 'branch', 'diff'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available' },
  { id: 'docker', name: 'Docker', category: 'development', description: 'Container build/run operations.', authType: 'none', requiredScopes: [], supportedOperations: ['build', 'run', 'compose'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'image-generation', name: 'Image Generation', category: 'creative', description: 'Generate/edit images via configured provider.', authType: 'api_key', requiredScopes: [], supportedOperations: ['generate', 'edit', 'variation'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'video-generation', name: 'Video Generation', category: 'creative', description: 'Generate/edit video via configured provider.', authType: 'api_key', requiredScopes: [], supportedOperations: ['generate', 'edit', 'caption'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'stt', name: 'Speech-to-Text', category: 'voice', description: 'Transcribe audio via configured provider.', authType: 'api_key', requiredScopes: [], supportedOperations: ['transcribe'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'tts', name: 'Text-to-Speech', category: 'voice', description: 'Synthesize speech via configured provider.', authType: 'api_key', requiredScopes: [], supportedOperations: ['synthesize'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'email-api', name: 'Email API', category: 'communication', description: 'Read/draft/send email via connected provider (OAuth).', authType: 'oauth2', requiredScopes: ['email.read', 'email.send'], supportedOperations: ['list', 'read', 'draft', 'send'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'calendar-api', name: 'Calendar API', category: 'communication', description: 'Manage calendar events via connected provider.', authType: 'oauth2', requiredScopes: ['calendar.read', 'calendar.write'], supportedOperations: ['list', 'create', 'update'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'android-device-gateway', name: 'Android Device Gateway', category: 'device', description: 'Authorized Android device actions via registered device.', authType: 'device_permission', requiredScopes: ['device.registered'], supportedOperations: ['status', 'notify', 'open_app', 'share'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
];

export class ToolRegistry {
  list(): ToolDefinition[] { return tools; }
  get(id: string): ToolDefinition | undefined { return tools.find((t) => t.id === id); }
  listByCategory(category: string): ToolDefinition[] { return tools.filter((t) => t.category === category); }
}

export const toolRegistry = new ToolRegistry();
