import { existsSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

// Only modify the disposable Render checkout, never the developer's public folder.
if (process.env.RENDER === 'true' && process.env.RENDER_GIT_COMMIT) {
  // An incomplete legacy manifest would shadow the verified V5 runtime bundle.
  const legacy = 'public/assets/aistudio';
  if (existsSync(legacy)) {
    renameSync(legacy, '.arcana-legacy-aistudio');
    console.log('Legacy AI Studio attachments excluded from the public build.');
  }
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  console.log('Google Web client configured:', Boolean(clientId?.endsWith('.apps.googleusercontent.com')));
  // Local HTTP tests use test identities and never inherit database/provider credentials.
  execFileSync(process.execPath, ['--import', 'tsx', '--test', 'server/oneTapAuth.test.ts', 'server/commerce/mb.test.ts'], {
    stdio: 'inherit',
    env: { PATH: process.env.PATH, NODE_ENV: 'test' },
  });
}
