import fs from 'fs';
import path from 'path';

type Agent = {
  id: string;
  name: string;
  department: string;
  managerId: string;
  enabled: boolean;
};

function main() {
  const p = path.resolve(__dirname, '../src/agents/definitions/agents.json');
  if (!fs.existsSync(p)) {
    console.error(`Missing agents definition file: ${p}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
  const agents: Agent[] = data.agents ?? [];
  const ids = new Set<string>();
  const errors: string[] = [];

  for (const a of agents) {
    if (!a.id) errors.push('Agent missing id');
    if (ids.has(a.id)) errors.push(`Duplicate agent id: ${a.id}`);
    ids.add(a.id);
    if (!a.name) errors.push(`Agent ${a.id} missing name`);
    if (!a.department) errors.push(`Agent ${a.id} missing department`);
    if (!a.managerId) errors.push(`Agent ${a.id} missing managerId`);
  }

  const departments = new Set(agents.map((a) => a.department));
  const managers = new Set(agents.map((a) => a.managerId));

  console.log(`Agents: ${agents.length}`);
  console.log(`Departments: ${departments.size}`);
  console.log(`Managers: ${Array.from(managers).join(', ')}`);
  console.log(`Enabled: ${agents.filter((a) => a.enabled).length}`);

  if (agents.length !== 500) errors.push(`Expected 500 agents, found ${agents.length}`);
  if (departments.size !== 25) errors.push(`Expected 25 departments, found ${departments.size}`);
  if (managers.size !== 6) errors.push(`Expected 6 managers, found ${managers.size} (${Array.from(managers).join(', ')})`);

  if (errors.length > 0) {
    console.error('Validation errors:');
    for (const e of errors) console.error(`- ${e}`);
    process.exit(1);
  }

  console.log('Agent definitions validation passed.');
}

main();
