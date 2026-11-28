// Tests, builds for GitHub Pages and publishes dist/ to the gh-pages branch of origin.
//   npm run deploy
// Use this while the repository has no Actions workflow (see README, Deploy).
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts });
const read = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

const remote = read('git remote get-url origin');
const repo = remote.match(/github\.com[/:](.+?\/.+?)(\.git)?$/)?.[1];
if (!repo) throw new Error(`origin is not a GitHub repository: ${remote}`);
const commit = read('git rev-parse --short HEAD');
const dirty = read('git status --porcelain') ? ' (with uncommitted changes)' : '';

run('npm test');
run('npm run build', { env: { ...process.env, GITHUB_REPOSITORY: repo } });
writeFileSync('dist/.nojekyll', '');

// dist/ is ignored by the main repository; give it a throwaway history of one commit.
const git = (args) => run(`git ${args}`, { cwd: 'dist' });
git('init -q -b gh-pages');
git('add -A');
git(`commit -q -m "Deploy ${commit}${dirty}"`);
// Reuse gh's login for the push when gh is installed; otherwise git's own credentials.
let helper = '';
try {
  read('gh auth status');
  helper = `-c credential.helper= -c "credential.helper=!gh auth git-credential" `;
} catch {}
git(`${helper}push -f ${remote} gh-pages`);
console.log(`\nPublished ${commit}${dirty} to https://${repo.split('/')[0].toLowerCase()}.github.io/${repo.split('/')[1]}/`);
