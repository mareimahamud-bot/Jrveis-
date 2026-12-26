import { describe, it, expect } from 'vitest';
import { TOOLS500_FIVE, tools500Command } from '../src/integrations/tools500-five';
describe('tools500 five', () => {
  it('has five unique tools', () => { expect(TOOLS500_FIVE).toHaveLength(5); expect(new Set(TOOLS500_FIVE.map(t=>t.id)).size).toBe(5); });
  it('builds commands with env override', () => { expect(tools500Command('trivy',['fs','.'],{TRIVY_BIN:'/opt/trivy'})).toEqual(['/opt/trivy','fs','.']); });
  it('moviepy runs as module', () => { expect(tools500Command('moviepy',['--help'],{})[1]).toBe('-m'); });
});
