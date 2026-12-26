import { z } from 'zod';
/** JRVEIS plugin system (Muse-like connectors/skills): drop a folder in
 * plugins/<id>/ with plugin.json + entry module; enable/disable at runtime;
 * permissions declared in manifest and enforced on tool invocation. */
export const PERMISSIONS = ['network','browser','email.read','email.send','fs.read','fs.write','exec','secrets'] as const;
export type Permission = typeof PERMISSIONS[number];
export const DANGEROUS: Permission[] = ['email.send','fs.write','exec','secrets'];
export const manifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1), version: z.string().regex(/^\d+\.\d+\.\d+$/),
  description: z.string().default(''), author: z.string().default(''),
  entry: z.string().default('index.mjs'),
  permissions: z.array(z.enum(PERMISSIONS)).default([]),
  env: z.array(z.string()).default([]),
  tools: z.array(z.object({ id: z.string(), description: z.string().default(''),
    approval: z.boolean().default(false) })).default([]),
  hooks: z.array(z.string()).default([]),
  category: z.string().default('Personal Assistant'), icon: z.string().default(''),
  developer: z.string().default('JRVEIS'), authType: z.enum(['none','oauth','api_key']).default('none'),
  featured: z.boolean().default(false), keywords: z.array(z.string()).default([]),
  oauth: z.object({authUrl:z.string(),tokenUrl:z.string(),scopes:z.array(z.string()).default([]),
    clientIdEnv:z.string(),clientSecretEnv:z.string()}).optional(),
});
export type PluginManifest = z.infer<typeof manifestSchema>;
export interface PluginContext { pluginId: string; env: NodeJS.ProcessEnv;
  log: (msg: string) => void; }
export interface PluginModule {
  activate?: (ctx: PluginContext) => Promise<void> | void;
  deactivate?: () => Promise<void> | void;
  tools?: Record<string, (args: any, ctx: PluginContext) => Promise<any>>;
  hooks?: Record<string, (payload: any, ctx: PluginContext) => Promise<any>>;
}
export interface PluginRecord { manifest: PluginManifest; dir: string;
  enabled: boolean; loaded: boolean; error?: string; missingEnv: string[]; }
