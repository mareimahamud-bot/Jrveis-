export interface IntegrationDefinition {
  id: string;
  name: string;
  provider: string;
  category: string;
  description: string;
  authMethod: 'oauth2' | 'api_key' | 'service_account' | 'webhook' | 'none';
  requiredScopes: string[];
  supportedOperations: string[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  status: 'planned' | 'available' | 'requires_configuration';
  docsUrl?: string;
}

const integrations: IntegrationDefinition[] = [
  // Development
  { id: 'github', name: 'GitHub', provider: 'github', category: 'development', description: 'Repositories, issues, PRs, Actions.', authMethod: 'oauth2', requiredScopes: ['repo', 'read:user'], supportedOperations: ['list_repos', 'create_issue', 'create_pr', 'read_file'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://docs.github.com/en/rest' },
  { id: 'gitlab', name: 'GitLab', provider: 'gitlab', category: 'development', description: 'Projects, issues, merge requests, CI.', authMethod: 'oauth2', requiredScopes: ['api'], supportedOperations: ['list_projects', 'create_issue', 'create_mr'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'docker-hub', name: 'Docker Hub', provider: 'docker', category: 'development', description: 'Container image registry.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['pull', 'push', 'list_tags'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },

  // Creative
  { id: 'openai-images', name: 'OpenAI Images', provider: 'openai', category: 'creative', description: 'Image generation/editing via OpenAI.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['generate_image', 'edit_image'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'stability-ai', name: 'Stability AI', provider: 'stability', category: 'creative', description: 'Image generation via Stability AI.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['generate_image'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'runway', name: 'Runway', provider: 'runway', category: 'creative', description: 'Video generation/editing.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['generate_video'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'elevenlabs', name: 'ElevenLabs', provider: 'elevenlabs', category: 'creative', description: 'Text-to-speech and voice.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['tts', 'voices'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },

  // Productivity
  { id: 'gmail', name: 'Gmail', provider: 'google', category: 'productivity', description: 'Read, draft, and send email via Gmail API (OAuth 2.0).', authMethod: 'oauth2', requiredScopes: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.compose'], supportedOperations: ['list_messages', 'read_message', 'draft_message', 'send_message'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://developers.google.com/gmail/api' },
  { id: 'google-drive', name: 'Google Drive', provider: 'google', category: 'productivity', description: 'Access files in Google Drive.', authMethod: 'oauth2', requiredScopes: ['https://www.googleapis.com/auth/drive.file'], supportedOperations: ['list_files', 'upload_file', 'download_file'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'google-calendar', name: 'Google Calendar', provider: 'google', category: 'productivity', description: 'Manage calendar events.', authMethod: 'oauth2', requiredScopes: ['https://www.googleapis.com/auth/calendar.events'], supportedOperations: ['list_events', 'create_event', 'update_event'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'microsoft-365', name: 'Microsoft 365', provider: 'microsoft', category: 'productivity', description: 'Outlook/Calendar/Drive via Microsoft Graph.', authMethod: 'oauth2', requiredScopes: ['Mail.Read', 'Mail.Send', 'Calendars.ReadWrite'], supportedOperations: ['list_messages', 'send_message', 'list_events'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'slack', name: 'Slack', provider: 'slack', category: 'productivity', description: 'Messaging and channels.', authMethod: 'oauth2', requiredScopes: ['channels:read', 'chat:write'], supportedOperations: ['list_channels', 'post_message'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'telegram', name: 'Telegram', provider: 'telegram', category: 'productivity', description: 'Bot messaging.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['send_message'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },

  // Research
  { id: 'google-search', name: 'Google Search / SerpAPI', provider: 'serpapi', category: 'research', description: 'Web search results.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['search'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'semantic-scholar', name: 'Semantic Scholar', provider: 'semantic-scholar', category: 'research', description: 'Scientific paper search and metadata.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['search_papers', 'get_paper'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'pubmed', name: 'PubMed', provider: 'ncbi', category: 'research', description: 'Biomedical literature search.', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['search', 'fetch'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },

  // Automation
  { id: 'playwright', name: 'Playwright', provider: 'local', category: 'automation', description: 'Browser automation engine.', authMethod: 'none', requiredScopes: [], supportedOperations: ['navigate', 'click', 'fill', 'extract', 'screenshot'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },
  { id: 'android-device', name: 'Android Device (JARVIS Client)', provider: 'jarvis-android', category: 'automation', description: 'Authorized Android device actions via the future Kotlin client.', authMethod: 'none', requiredScopes: ['device.permission.granted'], supportedOperations: ['device_status', 'open_app', 'share_file', 'notification_read'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration' },

  // Ten-project company integrations (owner-approved 2026-12-22).
  // Full catalog, licenses, adapters and approval gates: ten-projects.ts
  // and docs/INTEGRATIONS_10.md. Skill packs are referenced, not copied;
  // heavy services run externally and stay disabled until env-configured.
  { id: 'agent-reach', name: 'Agent Reach (Researcher)', provider: 'Panniantong/Agent-Reach', category: 'research', description: 'Read-only CLI search/read across web, X, Reddit, YouTube, GitHub (MIT).', authMethod: 'none', requiredScopes: [], supportedOperations: ['search', 'read'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://github.com/Panniantong/Agent-Reach' },
  { id: 'ui-ux-pro-max', name: 'UI UX Pro Max (Designer)', provider: 'nextlevelbuilder/ui-ux-pro-max-skill', category: 'creative', description: 'Design-intelligence skill pack for coding agents (MIT).', authMethod: 'none', requiredScopes: [], supportedOperations: ['design_system', 'ui_guidance'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/nextlevelbuilder/ui-ux-pro-max-skill' },
  { id: 'impeccable', name: 'Impeccable (Art Director)', provider: 'pbakaus/impeccable', category: 'creative', description: 'Design critique/audit/polish skill for coding agents (Apache-2.0).', authMethod: 'none', requiredScopes: [], supportedOperations: ['critique', 'audit', 'polish'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/pbakaus/impeccable' },
  { id: 'marketing-skills', name: 'Marketing Skills (Marketing)', provider: 'coreyhaines31/marketingskills', category: 'marketing', description: 'CRO, copywriting, SEO, analytics skill pack (MIT).', authMethod: 'none', requiredScopes: [], supportedOperations: ['copywriting', 'seo', 'cro', 'analytics'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/coreyhaines31/marketingskills' },
  { id: 'n8n', name: 'n8n + n8n-mcp (Operations)', provider: 'n8n-io/n8n', category: 'automation', description: 'External workflow automation via webhook; workflows managed via n8n-mcp. n8n fair-code, n8n-mcp MIT.', authMethod: 'webhook', requiredScopes: [], supportedOperations: ['trigger_workflow'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://github.com/n8n-io/n8n' },
  { id: 'anthropic-skills', name: 'Anthropic Skills (Accountant)', provider: 'anthropics/skills', category: 'finance', description: 'Document skills xlsx/docx/pdf/pptx for invoices and reports (Apache-2.0 per skill).', authMethod: 'none', requiredScopes: [], supportedOperations: ['spreadsheet', 'document', 'invoice'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/anthropics/skills' },
  { id: 'openclaw', name: 'OpenClaw (Secretary)', provider: 'openclaw/openclaw', category: 'productivity', description: 'External messaging gateway (WhatsApp etc.), approval-gated sends (MIT).', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['send_message'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://github.com/openclaw/openclaw' },
  { id: 'mempalace', name: 'MemPalace (Memory)', provider: 'MemPalace/mempalace', category: 'memory', description: 'External long-term AI memory service over HTTP (MIT).', authMethod: 'api_key', requiredScopes: [], supportedOperations: ['store', 'search'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'requires_configuration', docsUrl: 'https://github.com/MemPalace/mempalace' },
  { id: 'agency-agents', name: 'Agency Agents (HR)', provider: 'msitarzewski/agency-agents', category: 'hr', description: 'Specialist agent persona catalog used as hiring templates (MIT).', authMethod: 'none', requiredScopes: [], supportedOperations: ['propose_agent'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/msitarzewski/agency-agents' },
  { id: 'agent-floor', name: 'Agent Floor + Three.js (Office)', provider: 'develop212/agent-floor', category: 'interface', description: '3D office visualization pattern for agents (MIT).', authMethod: 'none', requiredScopes: [], supportedOperations: ['visualize_agents'], inputSchema: { type: 'object' }, outputSchema: { type: 'object' }, status: 'available', docsUrl: 'https://github.com/develop212/agent-floor' },
];

export class IntegrationRegistry {
  list(): IntegrationDefinition[] { return integrations; }
  get(id: string): IntegrationDefinition | undefined { return integrations.find((i) => i.id === id); }
  listByCategory(category: string): IntegrationDefinition[] { return integrations.filter((i) => i.category === category); }
  /** Status helper (OAuth): is this catalog entry an OAuth2 integration? */
  isOAuthIntegration(id: string): boolean {
    return this.get(id)?.authMethod === 'oauth2';
  }
  /** Status helper (OAuth): all catalog entries that use OAuth2. */
  listOAuthIntegrations(): IntegrationDefinition[] {
    return integrations.filter((i) => i.authMethod === 'oauth2');
  }
}

export const integrationRegistry = new IntegrationRegistry();
