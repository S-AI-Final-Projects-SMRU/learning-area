// Independent validation of exit codes and resource cleanup in isolated copies.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createConnection } from 'node:net';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const output = resolve(repo, 'work/R18-T001');
const example = 'accessibility/assessment-start/assessment-files';
const test = 'tests/course/r18-t001.mjs';
const sourceFiles = ['index.html', 'main.js', 'style.css'];
const hashSources = async () => Object.fromEntries(await Promise.all(sourceFiles.map(async name => [name, createHash('sha256').update(await readFile(resolve(repo, example, name))).digest('hex')])));
const before = await hashSources();
const temporary = await mkdtemp(resolve(tmpdir(), 'r18-t001-validation-'));
const report = { startedAt: new Date().toISOString(), cases: [], before };
async function portIsOpen(port) {
  return new Promise((done, reject) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.setTimeout(1000);
    socket.once('connect', () => { socket.destroy(); done(true); });
    socket.once('error', error => { socket.destroy(); error.code === 'ECONNREFUSED' ? done(false) : reject(error); });
    socket.once('timeout', () => { socket.destroy(); reject(new Error('Cleanup probe timed out')); });
  });
}
async function run(name, root, expectedStatus, expectedMessage, cwd = root) {
  const args = [resolve(root, test)];
  let log = '';
  const child = spawn(process.execPath, args, { cwd, timeout: 60000 });
  child.stdout.on('data', bytes => { log += bytes; });
  child.stderr.on('data', bytes => { log += bytes; });
  const result = await new Promise((done, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => done({ status, signal }));
  });
  await writeFile(resolve(output, `stage5-${name}.log`), log);
  assert.equal(result.signal, null, `${name}: no forced termination`);
  assert.equal(result.status, expectedStatus, `${name}: exit status; see saved log`);
  assert.ok(log.includes(expectedMessage), `${name}: expected diagnostic; see saved log`);
  const port = Number(log.match(/RESOURCE server (\d+)/)?.[1]);
  const pid = Number(log.match(/RESOURCE browser (\d+)/)?.[1]);
  assert.ok(port && pid, `${name}: both resources started`);
  assert.equal(await portIsOpen(port), false, `${name}: server port independently closed`);
  let browserExists = true;
  try { process.kill(pid, 0); } catch (error) { assert.equal(error.code, 'ESRCH'); browserExists = false; }
  assert.equal(browserExists, false, `${name}: browser PID independently gone`);
  assert.ok(log.includes('"serverClosed":true,"browserClosed":true'), `${name}: internal cleanup checks`);
  report.cases.push({ name, command: [process.execPath, ...args], cwd, expectedStatus, actualStatus: result.status, signal: result.signal, expectedMessage, port, browserPid: pid, serverPortClosed: true, browserPidGone: true });
  console.log(`PASS ${name}: exit ${result.status}; server port closed; browser PID gone.`);
}
try {
  await run('success', repo, 0, 'PASS R18-T001');
  await run('different-cwd', repo, 0, 'PASS R18-T001', resolve(repo, 'tests/course'));
  for (const scenario of ['controlled-assertion', 'page-error', 'stale-aria', 'original-main', 'original-html']) {
    const root = resolve(temporary, scenario);
    await mkdir(resolve(root, 'tests/course'), { recursive: true });
    await cp(resolve(repo, example), resolve(root, example), { recursive: true });
    await cp(resolve(repo, test), resolve(root, test));
    await symlink(resolve(repo, 'tests/course/node_modules'), resolve(root, 'tests/course/node_modules'), 'dir');
    let expected;
    if (scenario === 'controlled-assertion') {
      const code = await readFile(resolve(root, test), 'utf8');
      await writeFile(resolve(root, test), code.replace("  console.log('PASS related links", "  assert.fail('Controlled failure after behavioral checks');\n  console.log('PASS related links"));
      expected = 'Controlled failure after behavioral checks';
    } else if (scenario === 'page-error') {
      const path = resolve(root, example, 'main.js');
      await writeFile(path, (await readFile(path, 'utf8')) + "\nthrow new Error('Injected unexpected page error');\n");
      expected = 'FAIL unexpected page errors:';
    } else if (scenario === 'stale-aria') {
      const path = resolve(root, example, 'main.js');
      const code = await readFile(path, 'utf8');
      await writeFile(path, code.replaceAll(/showHideBtn\.setAttribute\('aria-expanded', '(true|false)'\);/g, ''));
      expected = 'Expanded attribute agrees with expected state';
    } else {
      const names = scenario === 'original-main' ? sourceFiles : ['index.html'];
      for (const name of names) await writeFile(resolve(root, example, name), execFileSync('git', ['show', `21973263ba859ff3477919087b488157f9d618a6:${example}/${name}`], { cwd: repo }));
      expected = scenario === 'original-main' ? 'Authored focus width' : 'Audio traversal must reach the comments button';
    }
    await run(scenario, root, 1, expected);
  }
} catch (error) {
  report.failure = error.stack;
  process.exitCode = 1;
  console.error(error);
} finally {
  report.after = await hashSources();
  await rm(temporary, { recursive: true, force: true });
  await writeFile(resolve(output, 'stage5-validation.json'), JSON.stringify(report, null, 2) + '\n');
  assert.deepEqual(report.after, report.before, 'Working source files preserved');
  console.log('PASS working HTML, JavaScript, and CSS hashes unchanged.');
}
