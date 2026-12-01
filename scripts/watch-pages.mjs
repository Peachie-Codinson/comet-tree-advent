// Republishes the site whenever main on GitHub moves, for example after editing a day on github.com.
//   npm run pages:watch    keep checking, every minute (stop with Ctrl+C)
//   npm run pages:sync     check once, publish if needed, and stop
// It publishes exactly what is on GitHub's main, built in a separate checkout in the temp folder, so
// work that is only on this computer never goes live by accident.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// Outside the project, so the dev server, tests and lint never see a second copy.
const work = path.join(tmpdir(), 'comet-tree-advent-deploy');
const once = process.argv.includes('--once');
const every = Number(process.env.PAGES_WATCH_SECONDS ?? 60) * 1000;

const sh = (cmd, cwd = root) => execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });
const time = () => new Date().toLocaleTimeString();

// Reuse gh's login when gh is installed; otherwise git's own credentials.
let auth = '';
try {
  sh('gh auth status');
  auth = '-c credential.helper= -c "credential.helper=!gh auth git-credential" ';
} catch {}

/** The commit the live site was built from, read from the gh-pages commit message ("Deploy abc1234"). */
function published() {
  try {
    sh(`git ${auth}fetch -q origin gh-pages`);
    return /Deploy ([0-9a-f]{7,})/.exec(sh('git log -1 --format=%s FETCH_HEAD'))?.[1];
  } catch {
    return undefined; // no gh-pages yet
  }
}

function checkout(commit) {
  run('git worktree prune'); // forget the checkout if the temp folder was cleaned
  if (!existsSync(work)) run(`git worktree add -q --detach "${work}" ${commit}`);
  else run(`git -C "${work}" checkout -q --detach --force ${commit}`);
  // Share this checkout's packages while the lockfiles match; install separately when they do not.
  const modules = path.join(work, 'node_modules');
  const same = readFileSync(path.join(root, 'package-lock.json'), 'utf8') === readFileSync(path.join(work, 'package-lock.json'), 'utf8');
  if (same && !existsSync(modules)) symlinkSync(path.join(root, 'node_modules'), modules, 'junction');
  if (!same) {
    rmSync(modules, { recursive: true, force: true });
    run('npm ci', work);
  }
}

/** A commit whose build failed is not retried until main moves again. */
let failed = '';

function check() {
  sh(`git ${auth}fetch -q origin main`);
  const head = sh('git rev-parse origin/main');
  if (head === failed) return;
  const live = published();
  if (live && head.startsWith(live)) {
    if (once) console.log(`${time()}  The site is up to date with main (${live}).`);
    return;
  }
  const changed = live ? sh(`git diff --name-only ${live} ${head}`).split('\n').filter(Boolean) : [];
  console.log(`\n${time()}  main moved to ${head.slice(0, 7)}${live ? ` from ${live}` : ''}. Changed:`);
  for (const file of changed.slice(0, 20)) console.log(`    ${file}`);
  if (changed.length > 20) console.log(`    and ${changed.length - 20} more`);
  try {
    checkout(head);
    run('node scripts/deploy-pages.mjs', work);
  } catch (e) {
    failed = head;
    throw e;
  }
}

function tick() {
  try {
    check();
  } catch (e) {
    // A build that fails names the file; the next change on main tries again.
    console.error(`${time()}  Not published: ${(e.stderr?.toString() || e.message).trim().split('\n').slice(-6).join('\n')}`);
    if (once) process.exitCode = 1;
  }
}

tick();
if (!once) {
  console.log(`Watching GitHub's main every ${every / 1000} s. Ctrl+C to stop.`);
  setInterval(tick, every);
}
