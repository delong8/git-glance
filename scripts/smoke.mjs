/**
 * End-to-end smoke test against the built Electron app.
 *
 * It creates a temporary Git repository and a throwaway Electron profile,
 * launches GitGlance, then verifies the project list, file preview, and the
 * three-column chat workspace. Nothing in your real config or repositories is touched.
 */
import { _electron as electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const projectRoot = path.resolve(import.meta.dirname, '..');
const distEntry = path.join(projectRoot, 'dist', 'index.html');
const electronEntry = path.join(projectRoot, 'dist-electron', 'main.cjs');
const preloadEntry = path.join(projectRoot, 'dist-electron', 'preload.cjs');
const repoDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-repo-'));
const worktreeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-worktree-'));
const submoduleSourceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-sub-src-'));
const submoduleRemoteDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-sub-remote-'));
const remoteOriginDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-remote-example.com-'));
const remoteMirrorDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-remote-mirror-'));
const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitglance-smoke-profile-'));
const gitConfigPath = path.join(userDataDir, 'gitconfig');
const piArgsPath = path.join(userDataDir, 'pi-args.txt');
const piStubPath = path.join(userDataDir, 'pi-stub.sh');

function git(args, options = {}) {
  return execFileSync('git', args, {
    cwd: options.cwd || repoDir,
    env: { ...process.env, GIT_CONFIG_GLOBAL: gitConfigPath, GIT_CONFIG_NOSYSTEM: '1', ...(options.env || {}) },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
}

let app = null;
let passed = false;

try {
  await fs.access(distEntry).catch(() => {
    throw new Error('dist/index.html is missing. Run `npm run build` first (or use `npm run smoke`).');
  });
  await Promise.all([electronEntry, preloadEntry].map((entry) => fs.access(entry).catch(() => {
    throw new Error('Compiled Electron files are missing. Run `npm run build` first (or use `npm run smoke`).');
  })));

  git(['config', '--file', gitConfigPath, 'user.name', 'Smoke Test']);
  git(['config', '--file', gitConfigPath, 'user.email', 'smoke@example.com']);
  git(['init', '-b', 'main']);
  git(['config', 'filter.lfs.clean', 'cat']);
  git(['config', 'filter.lfs.smudge', 'cat']);
  git(['config', 'filter.lfs.required', 'false']);
  await fs.writeFile(path.join(repoDir, 'README.md'), '# Smoke repository\n\nThis repository was created by GitGlance’s smoke test.\n');
  await fs.mkdir(path.join(repoDir, 'src'));
  await fs.writeFile(path.join(repoDir, 'src', 'app.js'), 'export const ready = true;\n');
  await fs.writeFile(path.join(repoDir, 'asset.bin'), `version https://git-lfs.github.com/spec/v1\noid sha256:${'a'.repeat(64)}\nsize 123456\n`);
  await fs.writeFile(path.join(repoDir, 'large.dat'), Buffer.alloc(5.5 * 1024 * 1024, 0x61));
  git(['add', '.']);
  git(['-c', 'user.name=Smoke Test', '-c', 'user.email=smoke@example.com', 'commit', '-m', 'Initial commit']);
  await fs.writeFile(path.join(repoDir, '.gitattributes'), '*.bin filter=lfs diff=lfs merge=lfs -text\n');
  git(['add', '.gitattributes']);
  git(['-c', 'user.name=Smoke Test', '-c', 'user.email=smoke@example.com', 'commit', '-m', 'Configure LFS']);

  const submoduleRemote = path.join(submoduleRemoteDir, 'sub.git');
  git(['init', '--bare', '-b', 'main', submoduleRemote]);
  git(['init', '-b', 'main'], { cwd: submoduleSourceDir });
  git(['config', 'user.name', 'Smoke Test'], { cwd: submoduleSourceDir });
  git(['config', 'user.email', 'smoke@example.com'], { cwd: submoduleSourceDir });
  await fs.writeFile(path.join(submoduleSourceDir, 'README.md'), '# Smoke submodule\n');
  git(['add', '.'], { cwd: submoduleSourceDir });
  git(['commit', '-m', 'Initial submodule commit'], { cwd: submoduleSourceDir });
  git(['remote', 'add', 'origin', submoduleRemote], { cwd: submoduleSourceDir });
  git(['push', 'origin', 'main'], { cwd: submoduleSourceDir });
  git(['config', 'protocol.file.allow', 'always']);
  git(['-c', 'protocol.file.allow=always', 'submodule', 'add', submoduleRemote, 'vendor/sub']);
  git(['commit', '-m', 'Add submodule']);
  // A committed README revision gives the Chat commit preview a snapshot that
  // differs from the working tree later in the run (see "Uncommitted…" below).
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nCommitted for the chat commit preview.\n');
  git(['add', 'README.md']);
  git(['commit', '-m', 'Document chat preview']);

  // Build an older side branch with enough commits to exercise Chat history paging.
  // Plumbing keeps the working tree untouched, and 2020 dates keep these commits
  // behind the main-branch commits in the newest-first history page.
  let bulkTip = git(['rev-list', '--max-parents=0', 'HEAD']);
  for (let index = 1; index <= 90; index += 1) {
    const stamp = new Date(Date.UTC(2020, 0, 1, 0, index)).toISOString();
    bulkTip = git([
      '-c', 'user.name=Smoke Test',
      '-c', 'user.email=smoke@example.com',
      'commit-tree', `${bulkTip}^{tree}`,
      '-p', bulkTip,
      '-m', `Bulk commit ${String(index).padStart(2, '0')}`
    ], { env: { GIT_AUTHOR_DATE: stamp, GIT_COMMITTER_DATE: stamp } });
  }
  git(['branch', 'smoke-bulk', bulkTip]);

  git(['tag', 'v1.0.0']);
  git(['tag', '-a', 'v1.1.0', '-m', 'Smoke release']);
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nStash me.\n');
  await fs.writeFile(path.join(repoDir, 'stash-only.txt'), 'Saved untracked file.\n');
  git(['stash', 'push', '-u', '-m', 'Smoke stash']);
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nUncommitted for the working tree.\n');
  await fs.mkdir(path.join(repoDir, 'docs'), { recursive: true });
  await fs.writeFile(path.join(repoDir, 'docs', 'notes.txt'), '# Notes\n\nChanged for the chat tree.\n');
  await fs.writeFile(path.join(repoDir, 'src', 'notes.ts'), 'export const notes = true;\n');
  git(['worktree', 'add', '-b', 'smoke-worktree', worktreeDir]);
  git(['init', '--bare', '-b', 'main', remoteOriginDir]);
  git(['init', '--bare', '-b', 'main', remoteMirrorDir]);
  git(['remote', 'add', 'origin', remoteOriginDir]);
  git(['remote', 'add', 'mirror', remoteMirrorDir]);
  git(['update-ref', 'refs/remotes/origin/main', git(['rev-parse', 'HEAD'])]);
  git(['update-ref', 'refs/remotes/origin/remote-only', git(['rev-parse', 'HEAD'])]);
  git(['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main']);

  // Pi stub: records its argv so the smoke can verify the system prompt flags,
  // then exits. The app still treats the binary as available.
  await fs.writeFile(piStubPath, `#!/bin/sh\nprintf '%s\\n' "$@" > '${piArgsPath}'\nmkdir -p '${repoDir}/docs'\nprintf 'Written by the Pi stub.\\n' > '${repoDir}/docs/pi-note.txt'\nexit 1\n`, { mode: 0o755 });

  app = await electron.launch({
    args: ['.'],
    cwd: projectRoot,
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: gitConfigPath,
      GIT_CONFIG_NOSYSTEM: '1',
      GITGLANCE_USER_DATA: userDataDir,
      GITGLANCE_REPO: repoDir,
      GITGLANCE_DISABLE_SINGLE_INSTANCE: '1',
      PI_BIN: piStubPath
    },
    timeout: 30_000
  });

  const window = await app.firstWindow();
  const pageErrors = [];
  window.on('pageerror', (error) => pageErrors.push(error.message));
  window.on('console', (message) => {
    if (message.type() === 'error') console.log(`[renderer] ${message.text()}`);
  });

  await window.waitForLoadState('domcontentloaded');
  await window.waitForSelector('#bootSplash.is-hidden', { state: 'attached', timeout: 20_000 });
  await window.waitForSelector('.project .proj-name', { timeout: 15_000 });

  const projectName = await window.locator('.project .proj-name').first().innerText();
  const projectCount = await window.locator('.project').count();
  if (projectName !== path.basename(repoDir) || projectCount !== 1) {
    throw new Error(`Unexpected project list: ${projectCount} entries, first is “${projectName}”`);
  }
  const removeButtons = await window.locator('.project-remove').count();
  if (removeButtons !== projectCount) {
    throw new Error(`Expected ${projectCount} project remove actions, found ${removeButtons}.`);
  }
  await window.evaluate(() => {
    window.confirm = () => false;
  });
  await window.locator('.project-remove').first().click();
  if (await window.locator('.project').count() !== projectCount) {
    throw new Error('Dismissing the remove confirmation still removed the project.');
  }

  const heading = await window.locator('.title-row h1').innerText();
  if (!heading.includes(path.basename(repoDir))) {
    throw new Error(`Summary did not switch to the test repository (heading: ${heading})`);
  }

  const openGroup = window.locator('.summary-group .btn.icon-only');
  if (await openGroup.count() !== 2) {
    throw new Error(`Expected 2 project open actions, found ${await openGroup.count()}.`);
  }
  if (!(await window.locator('[data-action="open-folder"]').getAttribute('title'))?.includes('Open folder')) {
    throw new Error('Open folder action is missing its label.');
  }
  if (!(await window.locator('[data-action="open-terminal"]').getAttribute('title'))?.includes('Open terminal')) {
    throw new Error('Open terminal action is missing its label.');
  }

  const titlebarPath = await window.locator('#windowContext .wc-path-text').innerText();
  if (!titlebarPath.includes(path.basename(repoDir))) {
    throw new Error(`Title bar did not show the repository path (got “${titlebarPath}”)`);
  }
  if (await window.locator('#summaryRoot .path-line').count()) {
    throw new Error('The repository path is still rendered in the summary header.');
  }
  if (await window.locator('#summaryRoot .title-row > #sidebarToggle').count() !== 1) {
    throw new Error('The projects toggle is missing from the summary title row.');
  }
  if (await window.locator('.tabs-bar #sidebarToggle').count() !== 0) {
    throw new Error('The projects toggle is still in the tab bar.');
  }
  if (await window.locator('#summaryRoot .title-row .remote').count() !== 0) {
    throw new Error('The upstream tag is still rendered in the summary title row.');
  }
  if (await window.locator('#summaryRoot .title-row .chip').count() !== 0) {
    throw new Error('The Remote/Local chip is still rendered in the summary title row.');
  }

  const sidebarToggle = window.locator('#sidebarToggle');
  await sidebarToggle.click();
  await window.waitForFunction(() => document.querySelector('.app')?.classList.contains('is-sidebar-hidden'), null, { timeout: 5_000 });
  await window.waitForFunction(() => {
    const sidebar = document.querySelector('#projectSidebar');
    if (!sidebar) return false;
    const box = sidebar.getBoundingClientRect();
    return box.right <= 1 && box.x < 0;
  }, null, { timeout: 5_000 });
  if ((await sidebarToggle.getAttribute('aria-pressed')) !== 'true') {
    throw new Error('Sidebar toggle did not report its hidden state.');
  }
  if (!(await sidebarToggle.getAttribute('title'))?.includes('Show projects')) {
    throw new Error('Sidebar toggle title did not switch to “Show projects”.');
  }
  await sidebarToggle.click();
  await window.waitForFunction(() => !document.querySelector('.app')?.classList.contains('is-sidebar-hidden'), null, { timeout: 5_000 });
  await window.waitForFunction(() => {
    const sidebar = document.querySelector('#projectSidebar');
    return !!sidebar && Math.round(sidebar.getBoundingClientRect().x) === 0;
  }, null, { timeout: 5_000 });
  if ((await sidebarToggle.getAttribute('aria-pressed')) !== 'false') {
    throw new Error('Sidebar toggle did not report its visible state.');
  }

  await window.waitForSelector('#chatPanel.is-active .chat-welcome', { timeout: 10_000 });
  await window.waitForSelector('#chatHistoryList .chat-history-row[data-commit-sha]', { timeout: 10_000 });
  const historyTotal = Number(git(['rev-list', '--count', '--branches', '--remotes', '--tags']));
  if (historyTotal <= 80) throw new Error(`Smoke repo history is too small to page (${historyTotal} commits).`);
  const chatHistoryRows = await window.locator('#chatHistoryList .chat-history-row[data-commit-sha]').count();
  if (chatHistoryRows !== 80) throw new Error(`Chat history first page rendered ${chatHistoryRows} commits instead of 80.`);
  await window.waitForFunction(() => document.querySelector('#chatHistoryList .chat-history-row[data-commit-sha]')?.querySelectorAll('.ref-pill').length === 6, null, { timeout: 5_000 });
  const headRow = window.locator('#chatHistoryList .chat-history-row[data-commit-sha]').first();
  const headRefs = await headRow.locator('.ref-pill').allInnerTexts();
  const expectedHeadRefs = ['main', 'smoke-worktree', 'v1.0.0', 'v1.1.0', 'origin/main', 'origin/remote-only'];
  if (headRefs.length !== expectedHeadRefs.length || expectedHeadRefs.some((ref) => !headRefs.includes(ref))) {
    throw new Error(`Multi-ref commit rendered ${JSON.stringify(headRefs)} instead of all of ${JSON.stringify(expectedHeadRefs)}.`);
  }
  const headRemotePills = await headRow.locator('.ref-pill.ref-remote').allInnerTexts();
  if (!['origin/main', 'origin/remote-only'].every((ref) => headRemotePills.includes(ref))) {
    throw new Error(`Remote-tracking branches did not use the remote pill style (got ${JSON.stringify(headRemotePills)}).`);
  }
  if (await headRow.locator('.ref-pill.ref-branch', { hasText: 'main' }).count() !== 1) {
    throw new Error('The local main branch is missing its branch pill style.');
  }
  if (await headRow.locator('.chat-history-refs-line').count() !== 1) {
    throw new Error('Multi-ref commit did not use the wrapping refs line.');
  }
  const refTitles = await headRow.locator('.ref-pill').evaluateAll((pills) => pills.map((pill) => pill.getAttribute('title')));
  if (refTitles.some((title) => !title)) throw new Error('Ref pills are missing their full-name title.');
  const chatHistorySub = await window.locator('#chatHistorySub').innerText();
  if (!chatHistorySub.includes(`80 of ${historyTotal}`)) {
    throw new Error(`Chat history subheader did not report the loaded window (got “${chatHistorySub}”).`);
  }
  await window.locator('#chatHistoryList').evaluate((list) => { list.scrollTop = list.scrollHeight; });
  await window.waitForFunction((total) => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === total, historyTotal, { timeout: 15_000 });
  const loadedHistorySub = await window.locator('#chatHistorySub').innerText();
  if (!loadedHistorySub.includes(`${historyTotal} commits`)) {
    throw new Error(`Chat history did not settle on the full count (got “${loadedHistorySub}”).`);
  }

  // History search filters by ref, SHA, and author, and restores the graph when cleared.
  const historySearch = window.locator('#chatHistorySearch');
  const firstCommitShort = await window.locator('#chatHistoryList .chat-history-row[data-commit-sha]').first().getAttribute('data-commit-short');
  await historySearch.fill(firstCommitShort);
  await window.waitForFunction(() => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === 1, null, { timeout: 5_000 });
  if (!(await window.locator('#chatHistoryList').evaluate((list) => list.classList.contains('is-filtering')))) {
    throw new Error('History search did not switch the list into filtered mode.');
  }
  if (await window.locator('#chatHistoryList .chat-history-graph').count() !== 0) {
    throw new Error('History search kept the graph column for filtered rows.');
  }
  const hashFilteredSub = await window.locator('#chatHistorySub').innerText();
  if (!hashFilteredSub.startsWith('1 match ·')) {
    throw new Error(`History search did not report one SHA match (got “${hashFilteredSub}”).`);
  }
  await historySearch.fill('smoke-bulk');
  await window.waitForFunction(() => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === 1, null, { timeout: 5_000 });
  await historySearch.fill('v1.1.0');
  await window.waitForFunction(() => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === 1, null, { timeout: 5_000 });
  await historySearch.fill('Smoke Test');
  await window.waitForFunction((total) => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === total, historyTotal, { timeout: 5_000 });
  await historySearch.fill('zzzz-no-such-commit');
  await window.waitForFunction(() => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === 0, null, { timeout: 5_000 });
  const searchEmpty = await window.locator('#chatHistoryList .chat-history-empty').innerText();
  if (!searchEmpty.includes('No commits match')) {
    throw new Error(`History search empty state is missing (got “${searchEmpty}”).`);
  }
  await window.locator('#chatHistorySearchClear').click();
  await window.waitForFunction((total) => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === total, historyTotal, { timeout: 5_000 });
  if (await window.locator('#chatHistoryList .chat-history-graph').count() === 0) {
    throw new Error('Clearing the history search did not restore the graph column.');
  }
  const restoredHistorySub = await window.locator('#chatHistorySub').innerText();
  if (!restoredHistorySub.includes(`${historyTotal} commits`)) {
    throw new Error(`Clearing the history search did not restore the subheader (got “${restoredHistorySub}”).`);
  }
  const chatTreeFolders = await window.locator('#chatChanges .tree-row.folder').count();
  const chatTreeFiles = await window.locator('#chatChanges .tree-row.file').count();
  if (chatTreeFolders < 2 || chatTreeFiles < 2) {
    throw new Error(`Changed file tree rendered ${chatTreeFolders} folders and ${chatTreeFiles} files.`);
  }
  if (!(await window.locator('#chatPanel').evaluate((panel) => panel.classList.contains('is-preview-closed')))) {
    throw new Error('Chat preview did not start closed.');
  }
  if (await window.locator('#chatDetail').isVisible()) throw new Error('Closed chat preview is still visible.');
  if (await window.locator('#chatChanges .tree-row.file.is-selected').count()) {
    throw new Error('A changed file is highlighted before the preview is opened.');
  }
  await window.locator('#chatChanges [data-chat-file="docs/notes.txt"]').click();
  await window.waitForFunction(() => !document.querySelector('#chatPanel')?.classList.contains('is-preview-closed'), null, { timeout: 10_000 });
  await window.waitForSelector('#chatDetail .diff-file', { timeout: 15_000 });
  const initialChatPreview = (await window.locator('#chatDetail .diff-file').innerText()).replace(/\s+/g, '');
  if (!initialChatPreview.includes('docs/notes.txt')) {
    throw new Error(`Chat preview did not open the clicked file (got “${initialChatPreview}”).`);
  }
  await window.locator('[data-action="hide-chat-preview"]').click();
  await window.waitForFunction(() => document.querySelector('#chatPanel')?.classList.contains('is-preview-closed'), null, { timeout: 10_000 });
  if (await window.locator('#chatDetail').isVisible()) throw new Error('Chat preview did not hide.');
  await window.locator('#chatChanges [data-chat-file="src/notes.ts"]').click();
  await window.waitForFunction(() => !document.querySelector('#chatPanel')?.classList.contains('is-preview-closed'), null, { timeout: 10_000 });
  await window.waitForFunction(() => document.querySelector('#chatDetail .diff-file')?.textContent?.includes('src/notes.ts'), null, { timeout: 10_000 });

  // Clicking a history commit loads that commit's changed files into the tree,
  // and clicking a file previews the commit's snapshot instead of the working copy.
  const worktreeNode = window.locator('#chatHistoryList [data-worktree-node]');
  if (await worktreeNode.count() !== 1) {
    throw new Error('The dirty repository is missing the working-tree history node.');
  }
  if (!(await worktreeNode.evaluate((el) => el.classList.contains('is-selected')))) {
    throw new Error('The working-tree node is not selected while the working tree is shown.');
  }
  const worktreeNodeText = (await worktreeNode.innerText()).replace(/\s+/g, ' ');
  if (!worktreeNodeText.includes('Uncommitted changes') || !worktreeNodeText.includes('3 changed files')) {
    throw new Error(`The working-tree node reads “${worktreeNodeText}”.`);
  }
  const previewCommit = window.locator('#chatHistoryList .chat-history-row[data-commit-sha][data-commit-message="Document chat preview"]');
  const previewCommitSha = await previewCommit.getAttribute('data-commit-sha');
  const previewCommitShort = (previewCommitSha || '').slice(0, 7);
  await previewCommit.click();
  await window.waitForSelector('#chatSideHead .csh-sha', { timeout: 10_000 });
  if (await worktreeNode.evaluate((el) => el.classList.contains('is-selected'))) {
    throw new Error('The working-tree node stayed selected in commit mode.');
  }
  const commitSideSha = await window.locator('#chatSideHead .csh-sha').innerText();
  if (commitSideSha !== previewCommitShort) {
    throw new Error(`Commit tree header shows “${commitSideSha}” instead of ${previewCommitShort}.`);
  }
  await window.waitForFunction(() => document.querySelectorAll('#chatChanges .tree-row.file').length === 1, null, { timeout: 10_000 });
  const commitSideFiles = window.locator('#chatChanges .tree-row.file');
  const commitSidePath = await commitSideFiles.first().getAttribute('data-chat-file');
  if (commitSidePath !== 'README.md') {
    throw new Error(`Commit tree listed “${commitSidePath}” instead of README.md.`);
  }
  if (await window.locator('#chatChanges .stage-check').count() !== 0) {
    throw new Error('Commit mode still renders stage checkboxes.');
  }
  if (!(await previewCommit.evaluate((row) => row.classList.contains('is-selected')))) {
    throw new Error('The clicked commit is not highlighted in the history column.');
  }
  await commitSideFiles.first().click();
  await window.waitForSelector('#chatDetail .diff-body .diff-line.add', { timeout: 15_000 });
  await window.locator('#chatDetail [data-pane-mode="preview"]').click();
  await window.waitForSelector('#chatDetail .text-code', { timeout: 15_000 });
  const commitPreviewText = await window.locator('#chatDetail .text-code').innerText();
  if (!commitPreviewText.includes('Committed for the chat commit preview.')) {
    throw new Error('Commit preview did not show the clicked commit’s README content.');
  }
  if (commitPreviewText.includes('Uncommitted for the working tree.')) {
    throw new Error('Commit preview read the working copy instead of the commit snapshot.');
  }
  const commitModeChip = await window.locator('#chatDetail .diff-mode').evaluate((el) => el.textContent || '');
  if (!commitModeChip.includes(previewCommitShort)) {
    throw new Error(`Commit preview mode chip is “${commitModeChip}” instead of Commit ${previewCommitShort}.`);
  }
  const commitContextLabel = await window.locator('#chatDetail .meta-context').evaluate((el) => el.textContent || '');
  if (commitContextLabel !== 'content at this commit') {
    throw new Error(`Commit preview context is “${commitContextLabel}” instead of “content at this commit”.`);
  }
  await window.locator('#chatDetail [data-pane-mode="diff"]').click();
  await window.waitForSelector('#chatDetail .diff-body .diff-line.add', { timeout: 10_000 });
  const commitDiffText = await window.locator('#chatDetail .diff-body').innerText();
  if (!commitDiffText.includes('Committed for the chat commit preview.')) {
    throw new Error('Commit diff did not include the committed README line.');
  }
  if (commitDiffText.includes('Uncommitted for the working tree.')) {
    throw new Error('Commit diff included uncommitted working-tree content.');
  }
  await window.locator('#chatHistoryList .chat-history-row[data-commit-sha][data-commit-message="Configure LFS"]').click();
  await window.waitForFunction(() => document.querySelector('#chatChanges [data-chat-file=".gitattributes"]') !== null, null, { timeout: 10_000 });
  if (await window.locator('#chatChanges .tree-row.file').count() !== 1) {
    throw new Error('Switching commits did not replace the changed file tree.');
  }
  await window.locator('[data-action="show-worktree"]').click();
  await window.waitForFunction(() => document.querySelector('#chatSideHead .csh-sha') === null, null, { timeout: 10_000 });
  if (await window.locator('#chatChanges .stage-check').count() < 1) {
    throw new Error('Returning to the working tree did not restore the stage checkboxes.');
  }
  if (await window.locator('#chatHistoryList .chat-history-row[data-commit-sha].is-selected').count() !== 0) {
    throw new Error('The history selection survived leaving commit mode.');
  }
  if (!(await worktreeNode.evaluate((el) => el.classList.contains('is-selected')))) {
    throw new Error('Returning to the working tree did not select the working-tree node.');
  }
  await previewCommit.click();
  await window.waitForFunction((short) => document.querySelector('#chatSideHead .csh-sha')?.textContent === short, previewCommitShort, { timeout: 10_000 });
  await worktreeNode.click();
  await window.waitForFunction(() => document.querySelector('#chatSideHead .csh-sha') === null, null, { timeout: 10_000 });
  if (await window.locator('#chatChanges .stage-check').count() < 1) {
    throw new Error('Clicking the working-tree node did not restore the stage checkboxes.');
  }
  if (!(await worktreeNode.evaluate((el) => el.classList.contains('is-selected')))) {
    throw new Error('Clicking the working-tree node did not select it.');
  }
  await window.locator('#chatChanges [data-chat-file="README.md"]').click();
  await window.waitForFunction(() => document.querySelector('#chatDetail .diff-body')?.textContent?.includes('Uncommitted for the working tree.'), null, { timeout: 15_000 });

  // Chat splitters: history | changed files | preview and changed files / AI chat.
  async function dragInApp(selector, dx, dy = 0) {
    const box = await window.locator(selector).boundingBox();
    if (!box) throw new Error(`Splitter ${selector} is missing.`);
    const x = box.x + box.width / 2;
    const y = box.y + Math.min(box.height / 2, 200);
    await window.mouse.move(x, y);
    await window.mouse.down();
    await window.mouse.move(x + dx, y + dy, { steps: 6 });
    await window.mouse.up();
  }
  const historyBefore = await window.locator('#chatHistory').evaluate((el) => el.getBoundingClientRect().width);
  await dragInApp('#chatHistoryResizer', 70);
  const historyAfter = await window.locator('#chatHistory').evaluate((el) => el.getBoundingClientRect().width);
  if (!(historyAfter > historyBefore + 30)) {
    throw new Error(`Dragging the chat history splitter did not resize it (${historyBefore} → ${historyAfter}).`);
  }
  const previewBefore = await window.locator('#chatDetail').evaluate((el) => el.getBoundingClientRect().width);
  const previewDividerBefore = await window.locator('#chatPreviewResizer').evaluate((el) => el.getBoundingClientRect().x);
  await dragInApp('#chatPreviewResizer', 60);
  const previewAfter = await window.locator('#chatDetail').evaluate((el) => el.getBoundingClientRect().width);
  const previewDividerAfter = await window.locator('#chatPreviewResizer').evaluate((el) => el.getBoundingClientRect().x);
  if (!(previewAfter < previewBefore - 30)) {
    throw new Error(`Dragging the chat preview splitter did not resize it (${previewBefore} → ${previewAfter}).`);
  }
  if (!(previewDividerAfter > previewDividerBefore + 30)) {
    throw new Error(`Dragging the chat preview splitter moved it the wrong way (${previewDividerBefore} → ${previewDividerAfter}).`);
  }
  const sideBefore = await window.locator('#chatSide').evaluate((el) => el.getBoundingClientRect().height);
  await dragInApp('#chatResizer', 0, -50);
  const sideAfter = await window.locator('#chatSide').evaluate((el) => el.getBoundingClientRect().height);
  if (!(sideAfter < sideBefore - 20)) {
    throw new Error(`Dragging the changed-file/chat splitter did not resize it (${sideBefore} → ${sideAfter}).`);
  }

  await window.locator('#tabFiles').click();
  await window.waitForSelector('#filesPanel.is-active', { timeout: 10_000 });
  await window.locator('[data-file="README.md"]').click();
  await window.waitForSelector('#diffPane [data-pane-mode="diff"].is-active', { timeout: 10_000 });
  if (!(await window.locator('#diffPane .diff-body').count())) {
    throw new Error('Selecting a changed file did not open the Changes view by default.');
  }
  const splitBefore = await window.locator('#changesPane').evaluate((el) => el.getBoundingClientRect().width);
  const splitBox = await window.locator('#filesResizer').boundingBox();
  if (!splitBox) throw new Error('The file tree splitter is missing.');
  await window.mouse.move(splitBox.x + splitBox.width / 2, splitBox.y + 200);
  await window.mouse.down();
  await window.mouse.move(splitBox.x + splitBox.width / 2 + 80, splitBox.y + 200, { steps: 6 });
  await window.mouse.up();
  const splitAfter = await window.locator('#changesPane').evaluate((el) => el.getBoundingClientRect().width);
  if (!(splitAfter > splitBefore + 40)) {
    throw new Error(`Dragging the file tree splitter did not resize the repository pane (${splitBefore} → ${splitAfter}).`);
  }
  await window.locator('#diffPane [data-pane-mode="preview"]').click();
  await window.waitForSelector('#diffPane .text-code', { timeout: 15_000 });
  const previewText = await window.locator('#diffPane .text-code').innerText();
  if (!previewText.includes('Smoke repository')) throw new Error('README preview did not load.');

  await window.locator('#tabChat').click();
  await window.waitForSelector('#chatPanel.is-active .chat-welcome', { timeout: 10_000 });
  await window.locator('#tabWorktrees').click();
  await window.waitForSelector('#worktreesPanel.is-active .worktree-row', { timeout: 10_000 });
  const worktreeCount = await window.locator('#worktreesList .worktree-row').count();
  if (worktreeCount !== 2) throw new Error(`Expected 2 worktrees, found ${worktreeCount}.`);
  const worktreeText = (await window.locator('#worktreesList').innerText()).toLowerCase();
  if (!worktreeText.includes('smoke-worktree')) throw new Error('Linked worktree was not listed.');
  if (!worktreeText.includes('main worktree')) throw new Error('Main worktree badge is missing.');
  if (!worktreeText.includes('current')) throw new Error('Current worktree badge is missing.');

  await window.locator('#tabSearch').fill('smoke-worktree');
  const filteredWorktrees = await window.locator('#worktreesList .worktree-row').count();
  if (filteredWorktrees !== 1) throw new Error(`Worktree filter did not narrow the list (found ${filteredWorktrees}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#worktreesList .worktree-row').length === 2, null, { timeout: 5_000 });

  await window.locator('#tabRemotes').click();
  await window.waitForSelector('#remotesPanel.is-active .remote-row', { timeout: 10_000 });
  const remoteCount = await window.locator('#remotesList .remote-row').count();
  if (remoteCount !== 2) throw new Error(`Expected 2 remotes, found ${remoteCount}.`);
  const remoteText = (await window.locator('#remotesList').innerText()).toLowerCase();
  if (!remoteText.includes('origin')) throw new Error('Remote name was not listed.');
  if (!remoteText.includes('mirror')) throw new Error('Second remote name was not listed.');
  if (!remoteText.includes('example.com')) throw new Error('Remote fetch URL was not listed.');
  if (!remoteText.includes('main')) throw new Error('Remote default branch was not listed.');
  if (!remoteText.includes('remote-only')) throw new Error('Remote-only branch was not listed.');
  if (!remoteText.includes('2 branches')) throw new Error('Remote branch count was not listed.');

  await window.locator('#tabSearch').fill('example.com');
  const filteredRemotes = await window.locator('#remotesList .remote-row').count();
  if (filteredRemotes !== 1) throw new Error(`Remote filter did not match the URL (found ${filteredRemotes}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#remotesList .remote-row').length === 2, null, { timeout: 5_000 });

  await window.locator('#tabBranches').click();
  await window.waitForSelector('#branchesPanel.is-active .branch-row', { timeout: 10_000 });
  const branchCount = await window.locator('#branchesList .branch-row').count();
  if (branchCount !== 5) throw new Error(`Expected 5 branches, found ${branchCount}.`);
  const branchText = (await window.locator('#branchesList').innerText()).toLowerCase();
  if (!branchText.includes('smoke-worktree')) throw new Error('Local branch was not listed.');
  if (!branchText.includes('origin/main')) throw new Error('Remote-tracking branch was not listed.');
  if (!branchText.includes('origin/remote-only')) throw new Error('Remote-only branch was not listed.');
  if (!branchText.includes('current')) throw new Error('Current branch badge is missing.');
  if (!branchText.includes('remote')) throw new Error('Remote branch badge is missing.');

  await window.locator('#tabSearch').fill('smoke-worktree');
  const filteredBranches = await window.locator('#branchesList .branch-row').count();
  if (filteredBranches !== 1) throw new Error(`Branch filter did not narrow the list (found ${filteredBranches}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#branchesList .branch-row').length === 5, null, { timeout: 5_000 });

  // Summary buttons: Stash and Branch.
  await window.locator('[data-action="branches"]').click();
  await window.waitForSelector('#branchBackdrop.is-open');
  const modalBranchCount = await window.locator('#branchPickList .branch-pick-row').count();
  if (modalBranchCount !== 5) throw new Error(`Branch modal listed ${modalBranchCount} branches, expected 5.`);
  await window.locator('[data-branch-base="origin/remote-only"]').click();
  await window.locator('#branchNameInput').fill('smoke-modal');
  await window.locator('#branchCreateBtn').click();
  await window.waitForFunction(() => !document.querySelector('#branchBackdrop')?.classList.contains('is-open'), null, { timeout: 15_000 });
  await window.waitForFunction(() => document.querySelector('.branch-pill')?.textContent?.includes('smoke-modal'), null, { timeout: 10_000 });
  if (git(['branch', '--show-current']) !== 'smoke-modal') {
    throw new Error('Creating a branch from the modal did not switch the repository.');
  }
  if (git(['rev-parse', '--abbrev-ref', 'smoke-modal@{upstream}']) !== 'origin/remote-only') {
    throw new Error('The branch created from a remote branch did not track it.');
  }

  // Switching to a remote-only branch creates a local tracking branch.
  await window.locator('[data-action="branches"]').click();
  await window.waitForSelector('#branchBackdrop.is-open');
  await window.locator('[data-branch-switch="origin/remote-only"]').click();
  await window.waitForFunction(() => !document.querySelector('#branchBackdrop')?.classList.contains('is-open'), null, { timeout: 15_000 });
  await window.waitForFunction(() => document.querySelector('.branch-pill')?.textContent?.trim() === 'remote-only', null, { timeout: 10_000 });
  if (git(['branch', '--show-current']) !== 'remote-only') {
    throw new Error('Switching to a remote branch did not create and check out the local branch.');
  }
  if (git(['rev-parse', '--abbrev-ref', 'remote-only@{upstream}']) !== 'origin/remote-only') {
    throw new Error('The local branch created for a remote branch does not track it.');
  }

  // Branch actions: Push on local branches, Remove on non-current local branches.
  await window.locator('#tabBranches').click();
  await window.waitForSelector('#branchesPanel.is-active .branch-row', { timeout: 10_000 });
  const branchRows = await window.locator('#branchesList .branch-row').count();
  const branchPushButtons = await window.locator('#branchesList [data-branch-push]').count();
  const branchRemoveButtons = await window.locator('#branchesList [data-branch-remove]').count();
  if (branchPushButtons !== branchRows || branchRemoveButtons !== branchRows) {
    throw new Error(`Branch actions are incomplete: ${branchRows} rows, ${branchPushButtons} push, ${branchRemoveButtons} remove.`);
  }
  if (await window.locator('#branchesList .branch-row.is-current [data-branch-remove]').isDisabled() === false) {
    throw new Error('The current branch Remove button is enabled.');
  }
  if (await window.locator('#branchesList .branch-row.is-current [data-branch-push]').isDisabled()) {
    throw new Error('The current branch Push button is disabled.');
  }
  if (await window.locator('[data-branch-push="origin/main"]').isDisabled() === false) {
    throw new Error('A remote-tracking branch Push button is enabled.');
  }

  // Two remotes: the picker defaults to all checked and creates missing branches.
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-branch-push="smoke-bulk"]');
    return button && !button.disabled;
  }, null, { timeout: 10_000 });
  await window.locator('[data-branch-push="smoke-bulk"]').click();
  await window.waitForSelector('#branchRemoteBackdrop.is-open', { timeout: 5_000 });
  if (await window.locator('#branchRemoteList input[type=checkbox]').count() !== 2) {
    throw new Error('Branch push dialog did not list both remotes.');
  }
  if (await window.locator('#branchRemoteList input[type=checkbox]:checked').count() !== 2) {
    throw new Error('Branch push dialog did not check all remotes by default.');
  }
  if ((await window.locator('#branchRemoteConfirm').innerText()) !== 'Push branch') {
    throw new Error('Branch push dialog has the wrong confirm label.');
  }
  await window.locator('#branchRemoteList input[data-branch-remote="mirror"]').uncheck();
  if (await window.locator('#branchRemoteConfirm').isDisabled()) {
    throw new Error('Branch push confirm disabled with one remote selected.');
  }
  await window.locator('#branchRemoteList input[data-branch-remote="mirror"]').check();
  await window.locator('#branchRemoteConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Pushed smoke-bulk to origin, mirror')), null, { timeout: 20_000 });
  if (git(['rev-parse', '--abbrev-ref', 'smoke-bulk@{upstream}']) !== 'origin/smoke-bulk') {
    throw new Error('Pushing a branch did not set upstream tracking.');
  }
  for (const remote of ['origin', 'mirror']) {
    if (!git(['ls-remote', '--heads', remote]).includes('refs/heads/smoke-bulk')) {
      throw new Error(`Branch smoke-bulk was not created on ${remote}.`);
    }
  }
  await window.waitForFunction(() => document.querySelector('[data-branch-push="origin/smoke-bulk"]')
    && document.querySelector('[data-branch-push="mirror/smoke-bulk"]'), null, { timeout: 15_000 });
  if (await window.locator('[data-branch-push="origin/smoke-bulk"]').isDisabled() === false) {
    throw new Error('The new remote-tracking branch Push button is enabled.');
  }

  // Remove: cancel first, then delete a disposable local branch.
  git(['branch', 'smoke-remove']);
  await window.locator('[data-action="refresh-branches"]').click();
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-branch-remove="smoke-remove"]');
    return button && !button.disabled;
  }, null, { timeout: 15_000 });
  await window.evaluate(() => {
    window.confirm = () => false;
  });
  await window.locator('[data-branch-remove="smoke-remove"]').click();
  if (git(['branch', '--list', 'smoke-remove']) === '') {
    throw new Error('Dismissing the Remove confirmation deleted the branch.');
  }
  await window.evaluate(() => {
    window.confirm = () => true;
  });
  await window.locator('[data-branch-remove="smoke-remove"]').click();
  await window.waitForFunction(() => !document.querySelector('[data-branch-remove="smoke-remove"]'), null, { timeout: 20_000 });
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Removed branch smoke-remove')), null, { timeout: 20_000 });
  if (git(['branch', '--list', 'smoke-remove']) !== '') {
    throw new Error('Removing a branch left it in the repository.');
  }
  await window.evaluate(() => {
    window.confirm = () => false;
  });

  await window.locator('#tabTags').click();
  await window.waitForSelector('#tagsPanel.is-active .tag-row', { timeout: 10_000 });
  const tagCount = await window.locator('#tagsList .tag-row').count();
  if (tagCount !== 2) throw new Error(`Expected 2 tags, found ${tagCount}.`);
  const tagText = (await window.locator('#tagsList').innerText()).toLowerCase();
  if (!tagText.includes('v1.0.0')) throw new Error('Lightweight tag was not listed.');
  if (!tagText.includes('v1.1.0')) throw new Error('Annotated tag was not listed.');
  if (!tagText.includes('annotated')) throw new Error('Annotated tag badge is missing.');
  if (!tagText.includes('lightweight')) throw new Error('Lightweight tag badge is missing.');
  if (!tagText.includes('smoke release')) throw new Error('Tag annotation was not listed.');
  if (!tagText.includes('head')) throw new Error('HEAD tag badge is missing.');

  await window.locator('#tabSearch').fill('v1.1');
  const filteredTags = await window.locator('#tagsList .tag-row').count();
  if (filteredTags !== 1) throw new Error(`Tag filter did not narrow the list (found ${filteredTags}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#tagsList .tag-row').length === 2, null, { timeout: 5_000 });

  // Tag push: two remotes, dialog defaults to all checked.
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-tag-push="v1.1.0"]');
    return button && !button.disabled;
  }, null, { timeout: 10_000 });
  await window.locator('[data-tag-push="v1.1.0"]').click();
  await window.waitForSelector('#tagRemoteBackdrop.is-open', { timeout: 5_000 });
  if (await window.locator('#tagRemoteList input[type=checkbox]').count() !== 2) {
    throw new Error('Tag push dialog did not list both remotes.');
  }
  if (await window.locator('#tagRemoteList input[type=checkbox]:checked').count() !== 2) {
    throw new Error('Tag push dialog did not check all remotes by default.');
  }
  if ((await window.locator('#tagRemoteConfirm').innerText()) !== 'Push tag') {
    throw new Error('Tag push dialog has the wrong confirm label.');
  }
  await window.locator('#tagRemoteConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Pushed tag v1.1.0')), null, { timeout: 20_000 });
  for (const remote of ['origin', 'mirror']) {
    if (!git(['ls-remote', '--tags', remote]).includes('refs/tags/v1.1.0')) {
      throw new Error(`Tag v1.1.0 was not pushed to ${remote}.`);
    }
  }

  // Tag remove: uncheck mirror, so only origin loses the tag.
  await window.locator('[data-tag-remove="v1.1.0"]').click();
  await window.waitForSelector('#tagRemoteBackdrop.is-open', { timeout: 5_000 });
  if ((await window.locator('#tagRemoteConfirm').innerText()) !== 'Remove tag') {
    throw new Error('Tag remove dialog has the wrong confirm label.');
  }
  if (!(await window.locator('#tagRemoteConfirm').getAttribute('class'))?.includes('danger')) {
    throw new Error('Tag remove confirm is not styled as a destructive action.');
  }
  await window.locator('#tagRemoteList input[data-tag-remote="mirror"]').uncheck();
  await window.locator('#tagRemoteConfirm').click();
  await window.waitForFunction(() => !document.querySelector('#tagsList [data-tag-remove="v1.1.0"]'), null, { timeout: 20_000 });
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Removed tag v1.1.0 from origin')), null, { timeout: 20_000 });
  if (git(['tag', '-l', 'v1.1.0']) !== '') throw new Error('Tag v1.1.0 still exists locally.');
  if (git(['ls-remote', '--tags', 'origin']).includes('refs/tags/v1.1.0')) {
    throw new Error('Tag v1.1.0 was not deleted from origin.');
  }
  if (!git(['ls-remote', '--tags', 'mirror']).includes('refs/tags/v1.1.0')) {
    throw new Error('Unchecked mirror remote lost tag v1.1.0.');
  }

  // Seed v1.0.0 on both remotes, then remove it locally and from both.
  git(['push', 'origin', 'refs/tags/v1.0.0:refs/tags/v1.0.0']);
  git(['push', 'mirror', 'refs/tags/v1.0.0:refs/tags/v1.0.0']);
  await window.locator('[data-tag-remove="v1.0.0"]').click();
  await window.waitForSelector('#tagRemoteBackdrop.is-open', { timeout: 5_000 });
  if (await window.locator('#tagRemoteList input[type=checkbox]:checked').count() !== 2) {
    throw new Error('Tag remove dialog did not check all remotes by default.');
  }
  await window.locator('#tagRemoteConfirm').click();
  await window.waitForFunction(() => document.querySelectorAll('#tagsList .tag-row').length === 0, null, { timeout: 20_000 });
  if (git(['tag', '-l']) !== '') throw new Error('Tags remain locally after removing the last one.');
  for (const remote of ['origin', 'mirror']) {
    if (git(['ls-remote', '--tags', remote]).includes('refs/tags/v1.0.0')) {
      throw new Error(`Tag v1.0.0 was not deleted from ${remote}.`);
    }
  }

  // Single-remote flow: push/remove happen automatically, without a picker.
  git(['remote', 'remove', 'mirror']);
  git(['tag', 'single-remote-tag']);
  await window.locator('[data-action="refresh"]').click();
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-tag-push="single-remote-tag"]');
    return button && !button.disabled;
  }, null, { timeout: 20_000 });
  await window.locator('[data-tag-push="single-remote-tag"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Pushed tag single-remote-tag to origin')), null, { timeout: 20_000 });
  if (await window.locator('#tagRemoteBackdrop.is-open').count() !== 0) {
    throw new Error('Single-remote push opened the remote picker.');
  }
  if (!git(['ls-remote', '--tags', 'origin']).includes('refs/tags/single-remote-tag')) {
    throw new Error('Single-remote push did not reach origin.');
  }
  await window.evaluate(() => {
    window.confirm = () => true;
  });
  await window.locator('[data-tag-remove="single-remote-tag"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Removed tag single-remote-tag from origin')), null, { timeout: 20_000 });
  if (git(['tag', '-l', 'single-remote-tag']) !== '') {
    throw new Error('Single-remote remove left the local tag behind.');
  }
  if (git(['ls-remote', '--tags', 'origin']).includes('refs/tags/single-remote-tag')) {
    throw new Error('Single-remote remove left the tag on origin.');
  }

  // No-remote flow: Push is disabled and Remove only touches the local tag.
  git(['remote', 'remove', 'origin']);
  git(['tag', 'local-only-tag']);
  await window.locator('[data-action="refresh"]').click();
  await window.waitForFunction(() => {
    const button = (action) => document.querySelector('#summaryRoot [data-action="' + action + '"]');
    return button('branches')?.disabled === false &&
      ['fetch', 'pull', 'push'].every((action) => button(action)?.disabled === true);
  }, null, { timeout: 15_000 });
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-tag-push="local-only-tag"]');
    return button && button.disabled && button.title === 'No remotes configured';
  }, null, { timeout: 20_000 });
  await window.locator('[data-tag-remove="local-only-tag"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Removed tag local-only-tag')), null, { timeout: 20_000 });
  if (git(['tag', '-l', 'local-only-tag']) !== '') {
    throw new Error('No-remote remove left the local tag behind.');
  }

  // Add remote: the New button opens a dialog and writes a real git remote.
  await window.locator('#tabRemotes').click();
  await window.waitForFunction(() => {
    const empty = document.querySelector('#remotesList .remotes-empty h4');
    return empty && empty.textContent === 'No remotes configured';
  }, null, { timeout: 10_000 });
  await window.locator('.remotes-head [data-action="new-remote"]').click();
  await window.waitForSelector('#remoteAddBackdrop.is-open', { timeout: 5_000 });
  if ((await window.locator('#remoteAddName').inputValue()) !== 'origin') {
    throw new Error('Add remote dialog did not default the name to origin on a repo without remotes.');
  }
  if (!(await window.locator('#remoteAddConfirm').isDisabled())) {
    throw new Error('Add remote confirm was enabled without a URL.');
  }
  await window.locator('#remoteAddUrl').fill(remoteOriginDir);
  if (await window.locator('#remoteAddConfirm').isDisabled()) {
    throw new Error('Add remote confirm stayed disabled with a name and URL.');
  }
  await window.locator('#remoteAddConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Added remote origin')), null, { timeout: 10_000 });
  await window.waitForSelector('#remotesList .remote-row', { timeout: 10_000 });
  if (git(['remote', 'get-url', 'origin']) !== remoteOriginDir) {
    throw new Error('The add-remote dialog did not write origin to the repository config.');
  }
  if (!(await window.locator('#remotesList').innerText()).includes('origin')) {
    throw new Error('The newly added remote was not rendered in the list.');
  }

  // Duplicate and invalid names keep the dialog open and surface an error.
  await window.locator('.remotes-head [data-action="new-remote"]').click();
  await window.waitForSelector('#remoteAddBackdrop.is-open', { timeout: 5_000 });
  await window.locator('#remoteAddName').fill('origin');
  await window.locator('#remoteAddUrl').fill(remoteOriginDir);
  await window.locator('#remoteAddConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Remote already exists: origin')), null, { timeout: 10_000 });
  if (!(await window.locator('#remoteAddBackdrop').getAttribute('class'))?.includes('is-open')) {
    throw new Error('A duplicate remote closed the add dialog.');
  }
  await window.locator('#remoteAddName').fill('bad name');
  await window.locator('#remoteAddConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Invalid remote name: bad name')), null, { timeout: 10_000 });
  await window.keyboard.press('Escape');
  await window.waitForFunction(() => !document.querySelector('#remoteAddBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  await window.locator('#tabStashes').click();
  await window.waitForSelector('#stashesPanel.is-active .stash-row', { timeout: 10_000 });
  const stashCount = await window.locator('#stashesList .stash-row').count();
  if (stashCount !== 1) throw new Error(`Expected 1 stash, found ${stashCount}.`);
  const stashText = (await window.locator('#stashesList').innerText()).toLowerCase();
  if (!stashText.includes('stash@{0}')) throw new Error('Stash reference was not listed.');
  if (!stashText.includes('smoke stash')) throw new Error('Stash message was not listed.');
  if (!stashText.includes('2 files')) throw new Error('Stash file stats were not listed.');
  if (!stashText.includes('base')) throw new Error('Stash base commit was not listed.');
  const stashRow = window.locator('#stashesList .stash-row');
  await stashRow.locator('.stash-message').click();
  const stashPath = window.locator('#stashesList .stash-file-path', { hasText: 'README.md' });
  await stashPath.waitFor({ state: 'visible', timeout: 5_000 });
  if (await stashPath.innerText() !== 'README.md') throw new Error('Unexpected changed file in stash.');
  const stashViewer = window.locator('#fileHistoryBackdrop.is-open');
  for (const [name, added] of [['README.md', 'Stash me.'], ['stash-only.txt', 'Saved untracked file.']]) {
    await window.locator('#stashesList .stash-file-path', { hasText: name }).click();
    await stashViewer.locator('.diff-line.add', { hasText: added }).waitFor({ timeout: 5_000 });
    const activeTab = stashViewer.locator('[role="tab"][aria-selected="true"]');
    if (await activeTab.innerText() !== 'Changed') throw new Error('Stash file did not open on Changed.');
    await stashViewer.getByRole('tab', { name: 'Preview' }).click();
    const saved = await stashViewer.locator('.text-code').innerText({ timeout: 5_000 });
    if (!saved.includes(added) || saved.includes('Uncommitted for the working tree.')) {
      throw new Error('Preview did not show the stashed file.');
    }
    if (name === 'README.md' && !saved.includes('Smoke repository')) throw new Error('Preview omitted unchanged content.');
    await window.keyboard.press('Escape');
    await stashViewer.waitFor({ state: 'hidden', timeout: 5_000 });
  }
  await stashRow.locator('.stash-mark').press('Enter');
  await stashPath.waitFor({ state: 'hidden', timeout: 5_000 });

  await window.locator('#tabSearch').fill('smoke stash');
  const filteredStashes = await window.locator('#stashesList .stash-row').count();
  if (filteredStashes !== 1) throw new Error(`Stash filter did not narrow the list (found ${filteredStashes}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#stashesList .stash-row').length === 1, null, { timeout: 5_000 });

  await window.locator('#tabLfs').click();
  await window.waitForSelector('#lfsPanel.is-active .lfs-row', { timeout: 15_000 });
  const lfsFileCount = await window.locator('#lfsList .lfs-row').count();
  const largeFileCount = await window.locator('#largeList .lfs-row').count();
  if (lfsFileCount !== 1) throw new Error(`Expected 1 LFS file, found ${lfsFileCount}.`);
  if (largeFileCount !== 1) throw new Error(`Expected 1 large file, found ${largeFileCount}.`);
  const lfsText = (await window.locator('#lfsPanel').innerText()).toLowerCase();
  if (!lfsText.includes('asset.bin')) throw new Error('LFS file was not listed.');
  if (!lfsText.includes('large.dat')) throw new Error('Large file was not listed.');
  if (!lfsText.includes('pointer')) throw new Error('LFS pointer badge is missing.');
  if (!lfsText.includes('tracked')) throw new Error('Tracked badge is missing.');
  if (!lfsText.includes('1 lfs file')) throw new Error('LFS summary is missing.');
  if (!lfsText.includes('1 large file')) throw new Error('Large-file summary is missing.');

  await window.locator('#tabSearch').fill('large.dat');
  const filteredLfs = await window.locator('#lfsList .lfs-row').count();
  const filteredLarge = await window.locator('#largeList .lfs-row').count();
  if (filteredLfs !== 0 || filteredLarge !== 1) {
    throw new Error(`LFS filter did not narrow both columns (LFS ${filteredLfs}, large ${filteredLarge}).`);
  }
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#largeList .lfs-row').length === 1, null, { timeout: 5_000 });

  await window.locator('#tabSubmodules').click();
  await window.waitForSelector('#submodulesPanel.is-active .sub-row', { timeout: 15_000 });
  const submoduleCount = await window.locator('#submodulesList .sub-row').count();
  if (submoduleCount !== 1) throw new Error(`Expected 1 submodule, found ${submoduleCount}.`);
  const submoduleText = (await window.locator('#submodulesList').innerText()).toLowerCase();
  if (!submoduleText.includes('vendor/sub')) throw new Error('Submodule path was not listed.');
  if (!submoduleText.includes('up to date')) throw new Error('Submodule status is missing.');
  if (!submoduleText.includes('index')) throw new Error('Submodule index SHA is missing.');
  if (!submoduleText.includes('main')) throw new Error('Submodule branch is missing.');

  await window.locator('#tabSearch').fill('vendor');
  const filteredSubmodules = await window.locator('#submodulesList .sub-row').count();
  if (filteredSubmodules !== 1) throw new Error(`Submodule filter did not narrow the list (found ${filteredSubmodules}).`);
  await window.locator('#tabSearchClear').click();
  await window.waitForFunction(() => document.querySelectorAll('#submodulesList .sub-row').length === 1, null, { timeout: 5_000 });

  await window.locator('#tabStatistics').click();
  await window.waitForSelector('#statisticsPanel.is-active .stat-card', { timeout: 30_000 });
  const statCards = await window.locator('#statisticsBody .stat-card').count();
  if (statCards !== 6) throw new Error(`Expected 6 statistic cards, found ${statCards}.`);
  const statisticsText = (await window.locator('#statisticsBody').innerText()).toLowerCase();
  if (!statisticsText.includes('commits')) throw new Error('Commit statistics are missing.');
  if (!statisticsText.includes('tracked files')) throw new Error('Tracked-file statistics are missing.');
  if (!statisticsText.includes('languages')) throw new Error('Language statistics are missing.');
  if (!statisticsText.includes('contributors')) throw new Error('Contributor statistics are missing.');
  if (!statisticsText.includes('commit activity')) throw new Error('Commit activity is missing.');

  // Stash from the summary header.
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nStash from the summary.\n');
  await window.locator('[data-action="refresh"]').click();
  await window.waitForFunction(() => document.querySelector('#filesBadge') && !document.querySelector('#filesBadge').hidden, null, { timeout: 15_000 });
  const stashButton = window.locator('[data-action="stash"]');
  await window.waitForFunction(() => {
    const button = document.querySelector('[data-action="stash"]');
    return button && !button.disabled;
  }, null, { timeout: 15_000 });
  await window.waitForSelector('#projectList .project.is-active .proj-badge', { state: 'attached' });
  await stashButton.click();
  await window.waitForFunction(() => document.querySelector('#filesBadge')?.hidden === true, null, { timeout: 15_000 });
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nRefresh test.\n');
  await window.locator('#summaryRoot [data-action="refresh"]').click();
  await window.waitForSelector('#projectList .project.is-active .proj-badge', { state: 'attached' });
  git(['restore', 'README.md']);
  await window.locator('#summaryRoot [data-action="refresh"]').click();
  await window.waitForFunction(() => document.querySelector('#projectList .project.is-active .proj-clean') &&
    document.querySelector('#summaryRoot [data-action="branches"]')?.disabled === false &&
    document.querySelector('#summaryRoot [data-action="stash"]')?.disabled === true, null, { timeout: 15_000 });
  if (await window.locator('#chatHistoryList [data-worktree-node]').count() !== 0) {
    throw new Error('The working-tree history node is still rendered while the repository is clean.');
  }
  const stashEntries = git(['stash', 'list']).split('\n').filter(Boolean);
  if (stashEntries.length !== 2) {
    throw new Error(`Expected 2 stashes after using the summary button, found ${stashEntries.length}.`);
  }
  if (!stashEntries[0].includes('WIP on remote-only')) {
    throw new Error(`The summary stash was not created on the current branch: ${stashEntries[0]}`);
  }
  await window.locator('#tabStashes').click();
  await window.waitForFunction(() => document.querySelectorAll('#stashesList .stash-row').length === 2, null, { timeout: 10_000 });

  // Commit context menu in the Chat history column.
  await window.locator('#tabChat').click();
  await window.waitForSelector('#chatHistoryList .chat-history-row[data-commit-sha]', { timeout: 10_000 });
  const targetCommit = window.locator('#chatHistoryList .chat-history-row[data-commit-sha][data-commit-message="Add submodule"]');
  await targetCommit.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  const commitMenuLabels = await window.locator('#commitMenu .context-menu-label').allInnerTexts();
  for (const label of ['New Branch', 'New Tag', 'Cherry Pick Commit', 'Revert Commit', 'Squash into parent', 'Copy Commit SHA']) {
    if (!commitMenuLabels.includes(label)) throw new Error(`Commit menu is missing “${label}”.`);
  }
  if (!commitMenuLabels.some((label) => label.startsWith('Merge into '))) {
    throw new Error('Commit menu is missing the Merge into <branch> action.');
  }
  if (!commitMenuLabels.some((label) => label.startsWith('Reset ') && label.endsWith(' to here'))) {
    throw new Error('Commit menu is missing the Reset action.');
  }
  const commitMenuSeps = await window.locator('#commitMenu .context-menu-sep').count();
  if (commitMenuSeps !== 3) {
    throw new Error(`Commit menu groups are not separated into four sections (found ${commitMenuSeps} separators).`);
  }
  const targetSha = await targetCommit.getAttribute('data-commit-sha');
  await window.locator('[data-commit-action="new-branch"]').click();
  await window.waitForSelector('#commitActionBackdrop.is-open', { timeout: 5_000 });
  await window.locator('#commitActionInput').fill('smoke-context');
  await window.locator('#commitActionConfirm').click();
  await window.waitForFunction(() => !document.querySelector('#commitActionBackdrop')?.classList.contains('is-open'), null, { timeout: 15_000 });
  if (git(['branch', '--list', 'smoke-context']) !== 'smoke-context') throw new Error('Commit menu did not create a branch.');
  if (git(['rev-parse', 'smoke-context']) !== targetSha) throw new Error('Commit menu created the branch at the wrong commit.');

  const tagCommit = window.locator('#chatHistoryList .chat-history-row[data-commit-sha][data-commit-message="Configure LFS"]');
  const tagSha = await tagCommit.getAttribute('data-commit-sha');
  await tagCommit.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  await window.locator('[data-commit-action="new-tag"]').click();
  await window.waitForSelector('#commitActionBackdrop.is-open', { timeout: 5_000 });
  await window.locator('#commitActionInput').fill('smoke-context-tag');
  await window.locator('#commitActionConfirm').click();
  await window.waitForFunction(() => !document.querySelector('#commitActionBackdrop')?.classList.contains('is-open'), null, { timeout: 15_000 });
  if (git(['tag', '--list', 'smoke-context-tag']) !== 'smoke-context-tag') throw new Error('Commit menu did not create a tag.');
  if (git(['rev-parse', 'smoke-context-tag^{commit}']) !== tagSha) throw new Error('Commit menu created the tag at the wrong commit.');

  await targetCommit.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  await window.locator('[data-commit-action="reset"]').click();
  await window.waitForSelector('#commitActionBackdrop.is-open', { timeout: 5_000 });
  const resetTitle = await window.locator('#commitActionTitle').innerText();
  if (!resetTitle.includes('remote-only')) throw new Error(`Reset modal is missing the branch name: ${resetTitle}`);
  if (await window.locator('.reset-choice').count() !== 3) throw new Error('Reset modal is missing Soft/Mixed/Hard.');
  await window.locator('#commitActionCancel').click();
  await window.waitForFunction(() => !document.querySelector('#commitActionBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  if (await window.locator('#chatHistoryList .chat-history-row[data-commit-sha]').count() < historyTotal) {
    await window.locator('#chatHistoryList').evaluate((list) => { list.scrollTop = list.scrollHeight; });
    await window.waitForFunction((total) => document.querySelectorAll('#chatHistoryList .chat-history-row[data-commit-sha]').length === total, historyTotal, { timeout: 15_000 });
  }
  const rootCommit = window.locator('#chatHistoryList .chat-history-row[data-commit-sha]').last();
  await rootCommit.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  if (!(await window.locator('[data-commit-action="squash"]').isDisabled())) {
    throw new Error('Squash is enabled for the root commit.');
  }
  await window.keyboard.press('Escape');
  await window.waitForFunction(() => document.querySelector('#commitMenu')?.hidden === true, null, { timeout: 5_000 });

  // Prompts settings: system prompt, custom chips, and Pi spawn arguments.
  await window.locator('#openSettings').click();
  await window.waitForSelector('#settingsBackdrop.is-open', { timeout: 10_000 });
  await window.locator('#setLlmProvider').fill('smoke-provider');
  await window.locator('#setLlmModel').fill('smoke-model');
  await window.locator('#setLlmBaseUrl').fill('http://127.0.0.1:1/v1');
  await window.locator('#setSystemPrompt').fill('SMOKE-SYSTEM-PROMPT: keep answers brief.');
  await window.locator('#addCustomPrompt').click();
  const customPromptText = 'Summarize the staged files and flag anything that looks accidental.';
  await window.locator('#customPromptList [data-prompt-title]').first().fill('Summarize changes');
  await window.locator('#customPromptList [data-prompt-input]').first().fill(customPromptText);
  await window.locator('#settingsSave').click();
  await window.waitForFunction(() => !document.querySelector('#settingsBackdrop')?.classList.contains('is-open'), null, { timeout: 15_000 });
  await window.waitForSelector('#chatContextRow .chat-prompt-chip', { timeout: 10_000 });
  const promptChips = await window.locator('#chatContextRow .chat-prompt-chip').count();
  if (promptChips !== 1) throw new Error(`Expected 1 custom prompt chip, found ${promptChips}.`);
  const promptChipLabel = await window.locator('#chatContextRow .chat-prompt-chip-label').first().innerText();
  if (promptChipLabel !== 'Summarize changes') {
    throw new Error(`The prompt chip shows “${promptChipLabel}” instead of its title.`);
  }
  const savedConfig = JSON.parse(await fs.readFile(path.join(userDataDir, 'config.json'), 'utf8'));
  if (savedConfig.ui.systemPrompt !== 'SMOKE-SYSTEM-PROMPT: keep answers brief.') {
    throw new Error('The system prompt was not persisted to config.json.');
  }
  const savedPrompt = Array.isArray(savedConfig.ui.customPrompts) ? savedConfig.ui.customPrompts[0] : null;
  if (!savedPrompt || savedPrompt.title !== 'Summarize changes' || savedPrompt.prompt !== customPromptText) {
    throw new Error('Titled custom prompts were not persisted to config.json.');
  }
  await window.locator('#chatContextRow .chat-prompt-chip').first().click();
  await window.waitForFunction(() => document.querySelectorAll('#chatThread .chat-msg.user').length >= 1, null, { timeout: 10_000 });
  const sentPromptText = await window.locator('#chatThread .chat-msg.user').first().innerText();
  if (!sentPromptText.includes(customPromptText)) {
    throw new Error('Clicking the prompt chip did not send the full prompt.');
  }
  let piArgs = '';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      piArgs = await fs.readFile(piArgsPath, 'utf8');
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  const piArgv = piArgs.split('\n').filter(Boolean);
  if (piArgv.filter((arg) => arg === '--append-system-prompt').length !== 2) {
    throw new Error('Pi was not spawned with both the built-in and user system prompts.');
  }
  if (!piArgv.includes('SMOKE-SYSTEM-PROMPT: keep answers brief.')) {
    throw new Error('Pi was not spawned with the configured system prompt.');
  }
  if (!piArgv.some((arg) => arg.startsWith('You are GitGlance AI'))) {
    throw new Error('Pi was not spawned with the built-in system prompt.');
  }
  // The stub writes a file before exiting; the finished task must re-read the
  // repository so the changed-file tree picks it up without pressing Refresh.
  await window.waitForFunction(() => document.querySelector('#chatChanges [data-chat-file="docs/pi-note.txt"]') !== null, null, { timeout: 15_000 });
  if (await window.locator('#chatChanges [data-chat-file="docs/pi-note.txt"]').count() !== 1) {
    throw new Error('The repository did not refresh after the Pi task finished.');
  }

  // Composer message history: ArrowUp/ArrowDown at the end of the input.
  await window.waitForFunction(() => !document.querySelector('#chatSend')?.classList.contains('is-stop'), null, { timeout: 15_000 });
  const composer = window.locator('#chatInput');
  await composer.fill('Second history message.');
  await composer.press('Enter');
  await window.waitForFunction(() => document.querySelectorAll('#chatThread .chat-msg.user').length === 2, null, { timeout: 15_000 });
  await window.waitForFunction(() => !document.querySelector('#chatSend')?.classList.contains('is-stop'), null, { timeout: 15_000 });

  await composer.fill('draft text');
  await composer.evaluate((input) => { input.setSelectionRange(input.value.length, input.value.length); });
  await composer.press('ArrowUp');
  if (await composer.inputValue() !== 'Second history message.') {
    throw new Error(`ArrowUp did not recall the newest message (got “${await composer.inputValue()}”).`);
  }
  await composer.press('ArrowUp');
  if (await composer.inputValue() !== customPromptText) {
    throw new Error(`ArrowUp did not recall the previous message (got “${await composer.inputValue()}”).`);
  }
  await composer.press('ArrowUp');
  if (await composer.inputValue() !== customPromptText) {
    throw new Error('ArrowUp changed the input at the oldest message.');
  }
  await composer.press('ArrowDown');
  if (await composer.inputValue() !== 'Second history message.') {
    throw new Error('ArrowDown did not move forward to the next message.');
  }
  await composer.press('ArrowDown');
  if (await composer.inputValue() !== 'Second history message.') {
    throw new Error('ArrowDown changed the input at the newest message.');
  }
  await composer.fill('caret not at end');
  await composer.evaluate((input) => { input.setSelectionRange(2, 2); });
  await composer.press('ArrowUp');
  if (await composer.inputValue() !== 'caret not at end') {
    throw new Error('ArrowUp recalled history with the caret away from the end.');
  }

  // About dialog from the sidebar brand row.
  await window.locator('#aboutButton').click();
  await window.waitForSelector('#aboutBackdrop.is-open', { timeout: 5_000 });
  const aboutText = await window.locator('#aboutBackdrop').innerText();
  if (!aboutText.includes('About GitGlance') || !aboutText.includes('MIT')) {
    throw new Error('The About dialog is missing its title or license.');
  }
  const aboutVersion = await window.locator('#aboutVersion').innerText();
  const { tag: buildTag } = JSON.parse(await fs.readFile(path.join(projectRoot, 'dist-electron', 'build-tag.json'), 'utf8'));
  if (aboutVersion !== buildTag) {
    throw new Error(`The About dialog shows “${aboutVersion}” instead of the build tag “${buildTag}”.`);
  }
  const brandBadge = (await window.locator('#appVersionBadge').innerText()).replace(/\s+/g, '');
  if (brandBadge !== buildTag) {
    throw new Error(`The brand badge shows “${brandBadge}” instead of the build tag “${buildTag}”.`);
  }
  await window.keyboard.press('Escape');
  await window.waitForFunction(() => !document.querySelector('#aboutBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  // Language setting: English, Simplified Chinese, and Follow system.
  await window.locator('#openSettings').click();
  await window.waitForSelector('#settingsBackdrop.is-open', { timeout: 10_000 });
  const languageOptions = await window.locator('#languageMode button').count();
  if (languageOptions !== 3) throw new Error(`Expected 3 language options, found ${languageOptions}.`);
  await window.locator('#languageMode button[data-value="system"]').click();
  await window.waitForFunction(() => document.querySelector('#languageMode button.is-active')?.dataset.value === 'system', null, { timeout: 5_000 });
  const systemHint = await window.locator('#setLanguageHint').innerText();
  if (!systemHint.toLowerCase().includes('following the system')) {
    throw new Error(`The follow-system language hint is missing (“${systemHint}”).`);
  }
  let languageMode = '';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      languageMode = JSON.parse(await fs.readFile(path.join(userDataDir, 'config.json'), 'utf8')).ui.language;
      if (languageMode === 'system') break;
    } catch {
      /* the config file may be mid-write */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (languageMode !== 'system') throw new Error(`Follow system was not persisted (config language “${languageMode}”).`);
  await window.locator('#languageMode button[data-value="en"]').click();
  await window.waitForFunction(() => document.querySelector('#languageMode button.is-active')?.dataset.value === 'en', null, { timeout: 5_000 });
  await window.locator('#settingsClose').click();
  await window.waitForFunction(() => !document.querySelector('#settingsBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  // Merge into the current branch: a clean fast-forward, then a conflict that
  // stays in progress, shows its files in the changed-file tree, and aborts.
  const mergeBranch = git(['branch', '--show-current']);
  git(['checkout', '-q', '-b', 'smoke-merge-conflict']);
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nConflict from the merge branch.\n');
  git(['add', 'README.md']);
  git(['-c', 'user.name=Smoke Test', '-c', 'user.email=smoke@example.com', 'commit', '-q', '-m', 'Merge branch change']);
  git(['checkout', '-q', mergeBranch]);
  await fs.appendFile(path.join(repoDir, 'README.md'), '\nConflict from the current branch.\n');
  git(['add', 'README.md']);
  git(['-c', 'user.name=Smoke Test', '-c', 'user.email=smoke@example.com', 'commit', '-q', '-m', 'Current branch change']);
  git(['checkout', '-q', '-b', 'smoke-merge-clean']);
  await fs.writeFile(path.join(repoDir, 'docs', 'merge-clean.txt'), 'Clean merge file.\n');
  git(['add', 'docs/merge-clean.txt']);
  git(['-c', 'user.name=Smoke Test', '-c', 'user.email=smoke@example.com', 'commit', '-q', '-m', 'Add clean merge file']);
  const cleanMergeSha = git(['rev-parse', 'HEAD']);
  git(['checkout', '-q', mergeBranch]);

  await window.locator('#tabChat').click();
  await window.locator('[data-action="refresh"]').click();
  await window.waitForFunction(() => document.querySelector('#chatHistoryList [data-commit-message="Current branch change"]') !== null, null, { timeout: 20_000 });

  const conflictMergeRow = window.locator('#chatHistoryList [data-commit-message="Merge branch change"]');
  await conflictMergeRow.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  const mergeMenuLabel = await window.locator('#commitMenu [data-commit-action="merge"] .context-menu-label').innerText();
  if (mergeMenuLabel !== `Merge into ${mergeBranch}`) {
    throw new Error(`Merge action is labelled “${mergeMenuLabel}” instead of “Merge into ${mergeBranch}”.`);
  }
  await window.locator('[data-commit-action="merge"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Merge conflicts in 1 file')), null, { timeout: 20_000 });
  await window.waitForSelector('#chatChanges [data-chat-file="README.md"] .status-badge.status-U', { timeout: 15_000 });
  if (await window.locator('#chatSideHead .chat-merge-bar').count() !== 1) {
    throw new Error('The merge conflict banner is missing from the Changed File Tree.');
  }
  const mergeBannerText = (await window.locator('#chatSideHead .chat-merge-bar').innerText()).toLowerCase();
  if (!mergeBannerText.includes('merge in progress') || !mergeBannerText.includes('abort merge')) {
    throw new Error(`The merge banner is missing its explanation or Abort action: “${mergeBannerText}”.`);
  }
  await window.waitForSelector('#chatDetail .text-code', { timeout: 15_000 });
  const conflictPreview = await window.locator('#chatDetail .text-code').innerText();
  if (!conflictPreview.includes('<<<<<<<')) {
    throw new Error('The conflicted file preview does not show the conflict markers.');
  }

  await window.locator('#chatSideHead [data-action="abort-merge"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Merge aborted')), null, { timeout: 20_000 });
  await window.waitForFunction(() => document.querySelector('#chatSideHead .chat-merge-bar') === null, null, { timeout: 10_000 });
  let leftoverMergeHead = '';
  try {
    leftoverMergeHead = git(['rev-parse', '-q', '--verify', 'MERGE_HEAD']);
  } catch {
    /* expected: no merge in progress */
  }
  if (leftoverMergeHead) throw new Error('Abort merge left MERGE_HEAD in place.');
  const readmeAfterAbort = await fs.readFile(path.join(repoDir, 'README.md'), 'utf8');
  if (readmeAfterAbort.includes('<<<<<<<')) throw new Error('Abort merge left conflict markers in README.md.');

  // The clean-merge commit is already in the list from the conflict test’s
  // refresh; refreshing again here could overlap the merge click.
  await window.waitForFunction(() => document.querySelector('#chatHistoryList [data-commit-message="Add clean merge file"]') !== null, null, { timeout: 20_000 });
  const cleanMergeRow = window.locator('#chatHistoryList [data-commit-message="Add clean merge file"]');
  await cleanMergeRow.click({ button: 'right' });
  await window.waitForSelector('#commitMenu:not([hidden])', { timeout: 5_000 });
  await window.locator('[data-commit-action="merge"]').click();
  await window.waitForFunction((expected) => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes(expected)), `Merged ${cleanMergeSha.slice(0, 7)} into ${mergeBranch}`, { timeout: 20_000, polling: 100 });
  if (git(['rev-parse', mergeBranch]) !== cleanMergeSha) {
    throw new Error('The clean merge did not fast-forward the current branch to the selected commit.');
  }
  if (!(await fs.readFile(path.join(repoDir, 'docs', 'merge-clean.txt'), 'utf8')).includes('Clean merge file.')) {
    throw new Error('The clean merge did not bring the merged file into the working tree.');
  }
  if (await window.locator('#chatSideHead .chat-merge-bar').count() !== 0) {
    throw new Error('The merge banner is still visible after a clean merge.');
  }

  // Changed-file context actions: open folder, discard, ignore, history, copy path.
  const historyFile = path.join(repoDir, 'src', 'history.ts');
  await fs.writeFile(historyFile, 'export const version = 1;\nexport const stable = true;\n');
  git(['add', 'src/history.ts']);
  git(['commit', '-m', 'Add history file']);
  await fs.writeFile(historyFile, 'export const version = 2;\nexport const stable = true;\n');
  git(['add', 'src/history.ts']);
  git(['commit', '-m', 'Update history file']);
  git(['mv', 'src/history.ts', 'src/history-renamed.ts']);
  git(['commit', '-m', 'Rename history file']);
  await fs.appendFile(path.join(repoDir, 'src', 'history-renamed.ts'), 'export const dirty = true;\n');

  await window.locator('[data-action="refresh"]').click();
  await window.waitForSelector('#chatChanges [data-chat-file="src/history-renamed.ts"]', { timeout: 20_000 });
  const historyTreeRow = window.locator('#chatChanges [data-chat-file="src/history-renamed.ts"]');

  await historyTreeRow.click({ button: 'right' });
  await window.waitForSelector('#fileMenu:not([hidden])', { timeout: 5_000 });
  const fileMenuItems = await window.locator('#fileMenu .context-menu-item').allInnerTexts();
  const expectedFileMenu = ['Open Folder', 'Discard', 'Ignore', 'History', 'Copy path'];
  if (JSON.stringify(fileMenuItems) !== JSON.stringify(expectedFileMenu)) {
    throw new Error(`Changed-file menu has unexpected entries: ${JSON.stringify(fileMenuItems)}`);
  }
  if (await window.locator('#fileMenu [data-file-action="discard"]').isDisabled()) {
    throw new Error('Discard is disabled for a working-tree file.');
  }

  await window.locator('#fileMenu [data-file-action="copy-path"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Path copied to clipboard')), null, { timeout: 5_000, polling: 100 });
  const copiedFilePath = await app.evaluate(({ clipboard }) => clipboard.readText());
  const expectedFilePath = path.join(await fs.realpath(repoDir), 'src', 'history-renamed.ts');
  if (copiedFilePath !== expectedFilePath) {
    throw new Error(`Copy path copied “${copiedFilePath}” instead of “${expectedFilePath}”.`);
  }

  // Folder rows get the three folder-safe actions.
  const srcFolderRow = window.locator('#chatChanges [data-chat-folder="src"]');
  await srcFolderRow.click({ button: 'right' });
  await window.waitForSelector('#fileMenu:not([hidden])', { timeout: 5_000 });
  const folderMenuItems = await window.locator('#fileMenu .context-menu-item').allInnerTexts();
  if (JSON.stringify(folderMenuItems) !== JSON.stringify(['Open Folder', 'Discard', 'Copy path'])) {
    throw new Error(`Changed-folder menu has unexpected entries: ${JSON.stringify(folderMenuItems)}`);
  }
  await window.locator('#fileMenu [data-file-action="copy-path"]').click();
  const expectedFolderPath = path.join(await fs.realpath(repoDir), 'src');
  let copiedFolderPath = '';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    copiedFolderPath = await app.evaluate(({ clipboard }) => clipboard.readText());
    if (copiedFolderPath === expectedFolderPath) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (copiedFolderPath !== expectedFolderPath) {
    throw new Error(`Folder Copy path copied “${copiedFolderPath}” instead of “${expectedFolderPath}”.`);
  }

  await historyTreeRow.click({ button: 'right' });
  await window.locator('#fileMenu [data-file-action="history"]').click();
  await window.waitForSelector('#fileHistoryBackdrop.is-open', { timeout: 5_000 });
  await window.waitForFunction(() => document.querySelectorAll('#fileHistoryList .fh-commit').length === 3, null, { timeout: 20_000 });
  const historySubjects = await window.locator('#fileHistoryList .fh-commit-subject').allInnerTexts();
  if (historySubjects[0] !== 'Rename history file' || historySubjects[2] !== 'Add history file') {
    throw new Error(`File history subjects are wrong: ${JSON.stringify(historySubjects)}`);
  }

  await window.locator('#fileHistoryList .fh-commit', { hasText: 'Update history file' }).click();
  await window.waitForSelector('#fileHistoryContent .diff-body .diff-line.add', { timeout: 15_000 });
  const changedText = await window.locator('#fileHistoryContent').innerText();
  if (!changedText.includes('version = 2') || changedText.includes('dirty')) {
    throw new Error('The Changed tab did not show the selected commit’s diff.');
  }
  await window.locator('#fileHistoryBackdrop [data-fh-tab="full"]').click();
  await window.waitForSelector('#fileHistoryContent .text-code', { timeout: 15_000 });
  const fullAtUpdate = await window.locator('#fileHistoryContent .text-code').innerText();
  if (!fullAtUpdate.includes('version = 2') || fullAtUpdate.includes('dirty')) {
    throw new Error('The Full tab did not show the file content at the selected commit.');
  }
  await window.locator('#fileHistoryList .fh-commit', { hasText: 'Add history file' }).click();
  await window.waitForFunction(() => document.querySelector('#fileHistoryContent .text-code')?.textContent?.includes('version = 1') || false, null, { timeout: 15_000 });
  const fullAtAdd = await window.locator('#fileHistoryContent .text-code').innerText();
  if (!fullAtAdd.includes('version = 1')) {
    throw new Error('File history did not follow the rename back to the original path.');
  }
  await window.locator('#fileHistoryDone').click();
  await window.waitForFunction(() => !document.querySelector('#fileHistoryBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  await historyTreeRow.click({ button: 'right' });
  await window.locator('#fileMenu [data-file-action="ignore"]').click();
  await window.waitForSelector('#ignoreBackdrop.is-open', { timeout: 5_000 });
  const ignoreOptions = await window.locator('#ignoreChoices .ignore-choice-pattern').allInnerTexts();
  if (JSON.stringify(ignoreOptions) !== JSON.stringify(['/src/history-renamed.ts', '*.ts'])) {
    throw new Error(`Ignore dialog offers unexpected patterns: ${JSON.stringify(ignoreOptions)}`);
  }
  await window.locator('#ignoreChoices [data-ignore-pattern="*.ts"]').click();
  await window.locator('#ignoreConfirm').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Added *.ts to .gitignore')), null, { timeout: 20_000, polling: 100 });
  const ignoreContents = await fs.readFile(path.join(repoDir, '.gitignore'), 'utf8');
  if (!ignoreContents.split(/\r?\n/).includes('*.ts')) {
    throw new Error(`.gitignore does not contain the chosen pattern: ${JSON.stringify(ignoreContents)}`);
  }
  await window.waitForFunction(() => !document.querySelector('#ignoreBackdrop')?.classList.contains('is-open'), null, { timeout: 5_000 });

  await window.waitForSelector('#chatChanges [data-chat-file="src/history-renamed.ts"]', { timeout: 20_000 });
  await historyTreeRow.click({ button: 'right' });
  await window.locator('#fileMenu [data-file-action="discard"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Discarded changes in src/history-renamed.ts')), null, { timeout: 20_000, polling: 100 });
  const discarded = await fs.readFile(path.join(repoDir, 'src', 'history-renamed.ts'), 'utf8');
  if (discarded.includes('dirty')) {
    throw new Error('Discard did not revert the working-tree change.');
  }
  if (!discarded.includes('version = 2')) {
    throw new Error('Discard did not restore the file from HEAD.');
  }

  const commitModeRow = window.locator('#chatHistoryList [data-commit-message="Update history file"]');
  await commitModeRow.click();
  await window.waitForSelector('#chatChanges [data-chat-file="src/history.ts"]', { timeout: 20_000 });
  await window.locator('#chatChanges [data-chat-file="src/history.ts"]').click({ button: 'right' });
  await window.waitForSelector('#fileMenu:not([hidden])', { timeout: 5_000 });
  if (!(await window.locator('#fileMenu [data-file-action="discard"]').isDisabled())
    || !(await window.locator('#fileMenu [data-file-action="ignore"]').isDisabled())) {
    throw new Error('Discard and Ignore are enabled for a past commit’s file.');
  }
  await window.keyboard.press('Escape');
  await window.locator('#chatChanges [data-chat-folder="src"]').click({ button: 'right' });
  await window.waitForSelector('#fileMenu:not([hidden])', { timeout: 5_000 });
  const commitFolderMenu = await window.locator('#fileMenu .context-menu-item').allInnerTexts();
  if (JSON.stringify(commitFolderMenu) !== JSON.stringify(['Open Folder', 'Discard', 'Copy path'])) {
    throw new Error(`Changed-folder menu in commit mode has unexpected entries: ${JSON.stringify(commitFolderMenu)}`);
  }
  if (!(await window.locator('#fileMenu [data-file-action="discard"]').isDisabled())) {
    throw new Error('Discard is enabled for a past commit’s folder.');
  }
  await window.keyboard.press('Escape');
  await window.locator('#chatSideHead [data-action="show-worktree"]').click();
  await window.waitForFunction(() => document.querySelector('#chatChanges [data-chat-file="src/history-renamed.ts"]') === null, null, { timeout: 20_000, polling: 100 });

  // Folder discard reverts every change beneath the folder.
  await fs.mkdir(path.join(repoDir, 'folder-probe'), { recursive: true });
  await fs.writeFile(path.join(repoDir, 'folder-probe', 'one.txt'), 'one\n');
  await fs.writeFile(path.join(repoDir, 'folder-probe', 'two.txt'), 'two\n');
  await window.locator('[data-action="refresh"]').click();
  await window.waitForSelector('#chatChanges [data-chat-folder="folder-probe"]', { timeout: 20_000 });
  await window.locator('#chatChanges [data-chat-folder="folder-probe"]').click({ button: 'right' });
  await window.waitForSelector('#fileMenu:not([hidden])', { timeout: 5_000 });
  await window.locator('#fileMenu [data-file-action="discard"]').click();
  await window.waitForFunction(() => [...document.querySelectorAll('#toastStack .toast')]
    .some((toast) => toast.textContent?.includes('Discarded changes in folder-probe/')), null, { timeout: 20_000, polling: 100 });
  for (const name of ['one.txt', 'two.txt']) {
    const exists = await fs.access(path.join(repoDir, 'folder-probe', name)).then(() => true).catch(() => false);
    if (exists) throw new Error(`Folder discard left ${name} behind.`);
  }
  await window.waitForFunction(() => document.querySelector('#chatChanges [data-chat-folder="folder-probe"]') === null, null, { timeout: 20_000, polling: 100 });

  if (pageErrors.length) throw new Error(`Renderer error: ${pageErrors.join(' | ')}`);

  passed = true;
  console.log('GitGlance smoke test passed.');
  console.log(`  repository: ${path.basename(repoDir)}`);
  console.log(`  project list: ${projectCount} entry`);
  console.log('  project remove: confirm-gated per item');
  console.log(`  preview: ${previewText.split('\n')[0]}`);
  console.log(`  worktrees: ${worktreeCount} linked`);
  console.log(`  remotes: ${remoteCount} configured, add dialog + validation verified`);
  console.log(`  branches: ${branchCount} listed, modal create + remote switch + push/remove verified`);
  console.log(`  tags: ${tagCount} listed, multi/single/no-remote push + remove verified`);
  console.log(`  stashes: ${stashCount} listed + 1 summary stash`);
  console.log(`  lfs: ${lfsFileCount} LFS / ${largeFileCount} large`);
  console.log(`  submodules: ${submoduleCount} listed`);
  console.log(`  statistics: ${statCards} cards`);
  console.log('  default tab: Chat');
  console.log(`  chat: ${chatHistoryRows} first page → ${historyTotal} paged commits, ${chatTreeFiles} changed files in the tree`);
  console.log('  history search: ref, SHA, and author filters verified');
  console.log('  chat refs: local and remote branch/tag pills shown on the multi-ref commit');
  console.log('  commit preview: changed files, snapshot content, and diff verified');
  console.log('  history worktree node: dirty-only, selection and switching verified');
  console.log('  commit menu: branch, tag, reset and squash guard verified');
  console.log('  merge: clean fast-forward + conflict banner/abort verified');
  console.log('  changed-file menu: files and folders — open folder, discard, ignore, history, copy path verified');
  console.log('  file history: rename-followed commits + Changed/Full tabs verified');
  console.log('  prompts: system + titled custom chip persisted, Pi spawned with both system prompts');
  console.log('  pi refresh: post-task repository refresh verified');
  console.log('  composer: ArrowUp/ArrowDown message history verified');
  console.log('  about: dialog opened from the brand row, version + license verified');
  console.log('  language: English, 简体中文 and Follow system verified');
  console.log('  project actions: open folder + open terminal');
  console.log('  tabs: Chat, Files, Worktrees, Remote, Branches, Tags, Stash, LFS, Submodules, Statistics');
} finally {
  if (app) await app.close().catch(() => {});
  await fs.rm(worktreeDir, { recursive: true, force: true }).catch(() => {});
  await fs.rm(submoduleSourceDir, { recursive: true, force: true }).catch(() => {});
  await fs.rm(submoduleRemoteDir, { recursive: true, force: true }).catch(() => {});
  await fs.rm(repoDir, { recursive: true, force: true }).catch(() => {});
  await fs.rm(userDataDir, { recursive: true, force: true }).catch(() => {});
}

if (!passed) process.exit(1);
