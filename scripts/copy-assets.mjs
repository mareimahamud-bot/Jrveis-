import fs from 'fs';
import path from 'path';

const root = process.cwd();
const copies = [
  {
    from: path.join(root, 'src/agents/definitions/agents.json'),
    to: path.join(root, 'dist/agents/definitions/agents.json'),
  },
  {
    from: path.join(root, 'src/agents/innovation/innovation-agents.json'),
    to: path.join(root, 'dist/agents/innovation/innovation-agents.json'),
  },
  {
    from: path.join(root, 'src/agents/definitions/index.json'),
    to: path.join(root, 'dist/agents/definitions/index.json'),
  },
];

for (const { from, to } of copies) {
  if (!fs.existsSync(from)) {
    console.warn(`[copy-assets] source missing: ${from}`);
    continue;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log(`[copy-assets] copied ${path.relative(root, from)} -> ${path.relative(root, to)}`);
}
