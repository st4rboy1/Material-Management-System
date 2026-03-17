import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_DIR = join(process.cwd(), 'src');
const UI_DIR_SEGMENT = join('src', 'components', 'ui') + '\\';
const EXTENSIONS = new Set(['.ts', '.tsx']);

function walk(dir) {
    const entries = readdirSync(dir);
    const files = [];

    for (const entry of entries) {
        const fullPath = join(dir, entry);
        const stat = statSync(fullPath);

        if (stat.isDirectory()) {
            files.push(...walk(fullPath));
            continue;
        }

        const dot = entry.lastIndexOf('.');
        const ext = dot >= 0 ? entry.slice(dot) : '';
        if (EXTENSIONS.has(ext)) files.push(fullPath);
    }

    return files;
}

const offenders = [];
for (const file of walk(SRC_DIR)) {
    const normalized = file.replace(/\//g, '\\\\');
    const inUiLayer = normalized.includes(UI_DIR_SEGMENT);
    if (inUiLayer) continue;

    const content = readFileSync(file, 'utf8');
    if (content.includes('@radix-ui/')) {
        offenders.push(relative(process.cwd(), file).replace(/\\/g, '/'));
    }
}

if (offenders.length > 0) {
    console.error('Direct @radix-ui imports are only allowed inside src/components/ui.');
    for (const file of offenders) {
        console.error(` - ${file}`);
    }
    process.exit(1);
}

console.log('UI import guard passed. No direct @radix-ui imports outside src/components/ui.');
