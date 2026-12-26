import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRoles } from '../auth-middleware';
import { pluginRegistry } from '../../plugins/registry';
import { badRequest, notFound } from '../errors';
import * as eco from '../../plugins/ecosystem';

export async function pluginRoutes(app: FastifyInstance): Promise<void> {
  pluginRegistry.discover();
  app.get('/api/v1/plugins', { preHandler: [requireAuth] }, async (_r, reply) =>
    reply.send({ plugins: pluginRegistry.list() }));
  app.post('/api/v1/plugins/discover', { preHandler: [requireAuth, requireRoles(['ADMIN' as any])] },
    async (_r, reply) => reply.send({ plugins: pluginRegistry.discover() }));
  app.get('/api/v1/plugins/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const p = pluginRegistry.get((request.params as any).id);
    if (!p) throw notFound('Plugin not found'); return reply.send({ plugin: p }); });
  for (const action of ['enable', 'disable'] as const)
    app.post(`/api/v1/plugins/:id/${action}`,
      { preHandler: [requireAuth, requireRoles(['ADMIN' as any])] }, async (request, reply) => {
        try { return reply.send({ plugin: await pluginRegistry[action]((request.params as any).id) }); }
        catch (e: any) { throw badRequest(e.message); } });
  app.post('/api/v1/plugins/:id/tools/:tool/invoke', { preHandler: [requireAuth] },
    async (request, reply) => {
      const { id, tool } = request.params as any;
      const body = z.object({ args: z.record(z.any()).default({}),
        approved: z.boolean().default(false) }).parse(request.body ?? {});
      try { return reply.send({ result: await pluginRegistry.invoke(id, tool, body.args,
        { approved: body.approved }) }); }
      catch (e: any) { throw badRequest(e.message); } });

  const uid=(r:any)=>r.user?.id||'default';
  app.get('/api/v1/plugin-store',{preHandler:[requireAuth]},async(r,reply)=>{
    const q:any=r.query;return reply.send({categories:eco.CATEGORIES,plugins:eco.catalog(uid(r),q.q||'',q.category||'')})});
  app.post('/api/v1/plugin-store/:id/install',{preHandler:[requireAuth]},async(r,reply)=>{
    try{return reply.send({plugin:eco.install(uid(r),(r.params as any).id)})}catch(e:any){throw badRequest(e.message)}});
  app.post('/api/v1/plugin-store/:id/uninstall',{preHandler:[requireAuth]},async(r,reply)=>reply.send(await eco.uninstall(uid(r),(r.params as any).id)));
  app.post('/api/v1/plugin-store/:id/connect',{preHandler:[requireAuth]},async(r,reply)=>{
    const b:any=r.body||{};try{return reply.send(eco.connectWithToken(uid(r),(r.params as any).id,b.token,b.account||''))}catch(e:any){throw badRequest(e.message)}});
  app.post('/api/v1/plugin-store/:id/disconnect',{preHandler:[requireAuth]},async(r,reply)=>reply.send(await eco.disconnect(uid(r),(r.params as any).id)));
  app.get('/api/v1/plugin-store/:id/oauth/start',{preHandler:[requireAuth]},async(r,reply)=>{
    try{return reply.send(eco.oauthStart((r.params as any).id,(r.query as any).redirectUri))}catch(e:any){throw badRequest(e.message)}});
  app.post('/api/v1/plugins/recommend',{preHandler:[requireAuth]},async(r,reply)=>reply.send({recommendations:eco.recommend((r.body as any)?.text||'',uid(r))}));
  app.post('/api/v1/plugins/orchestrate',{preHandler:[requireAuth]},async(r,reply)=>reply.send(await eco.orchestrate(uid(r),(r.body as any)?.steps||[])));
  app.get('/api/v1/plugins/logs',{preHandler:[requireAuth,requireRoles(['ADMIN' as any])]},async(_r,reply)=>reply.send({logs:eco.executionLogs()}));
  app.get('/api/v1/plugins/health',{preHandler:[requireAuth]},async(_r,reply)=>reply.send({health:eco.health()}));
  app.post('/api/v1/plugins/submit',{preHandler:[requireAuth]},async(r,reply)=>reply.send({review:eco.submitReview(r.body)}));
  app.get('/api/v1/admin/plugins/reviews',{preHandler:[requireAuth,requireRoles(['ADMIN' as any])]},async(_r,reply)=>reply.send({reviews:eco.reviews()}));
  app.post('/api/v1/admin/plugins/reviews/:i/:decision',{preHandler:[requireAuth,requireRoles(['ADMIN' as any])]},async(r,reply)=>{
    const p:any=r.params;return reply.send({review:eco.reviewDecision(+p.i,p.decision==='approve')})});
}
