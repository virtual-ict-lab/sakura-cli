import { chmod, copyFile } from 'node:fs/promises';

await copyFile('src/pages/login.html', 'dist/src/pages/login.html');
await chmod('dist/src/sakura-cli.js', 0o755);
