import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { literalIgnorePattern } from '../dist-electron/shared/models.js';
import { discardFiles, getCommitFile, getCommitFileDiff, getStashes, getStatusFiles, getLfsReport, ignoreFile, pushRepo, unstageFile } from '../dist-electron/lib/git.cjs';

test('stash files match each entry, including renames and untracked binaries', async t => {
  const { dir, git, write } = fixture(t);
  write('old.txt', 'before\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('mv', 'old.txt', 'new name.txt');
  write('image.bin', 'a\0b');
  git('stash', 'push', '-u');
  write('old.txt', 'after\nmore\n');
  git('stash', 'push');
  const [latest, earlier] = await getStashes(dir);
  assert.deepEqual(latest.changedFiles.map(f => [f.path, f.status, f.add, f.del]), [['old.txt', 'M', 2, 1]]);
  assert.equal(earlier.files, 2);
  assert.deepEqual(earlier.changedFiles.map(f => [f.path, f.origPath, f.status, f.binary]), [
    ['image.bin', null, 'A', true],
    ['new name.txt', 'old.txt', 'R', false]
  ]);
  const [image, renamed] = earlier.changedFiles;
  assert.equal((await getCommitFileDiff(dir, image.revision, image.path)).binary, true);
  assert.equal((await getCommitFile(dir, image.revision, image.path)).bytes.toString(), 'a\0b');
  assert.match((await getCommitFileDiff(dir, renamed.revision, renamed.path, renamed.origPath)).diff, /rename from old.txt/);
  assert.equal((await getCommitFile(dir, renamed.revision, renamed.path)).bytes.toString(), 'before\n');
});

test('stash previews use literal paths and the saved revision, not the working tree', async t => {
  const { dir, git, write } = fixture(t);
  write('deleted.txt', 'removed\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('rm', 'deleted.txt');
  write('notes[1].txt', 'saved\n');
  write('notes1.txt', 'other\n');
  git('stash', 'push', '-u');
  write('notes[1].txt', 'working copy\n');
  const [stash] = await getStashes(dir);
  const file = stash.changedFiles.find(f => f.path === 'notes[1].txt');
  const { diff } = await getCommitFileDiff(dir, file.revision, file.path);
  assert.match(diff, /[+]saved/);
  assert.doesNotMatch(diff, /other/);
  assert.equal((await getCommitFile(dir, file.revision, file.path)).bytes.toString(), 'saved\n');
  const deleted = stash.changedFiles.find(f => f.status === 'D');
  assert.equal((await getCommitFile(dir, deleted.revision, deleted.path)).bytes.toString(), 'removed\n');
});

test('特殊路径的暂存和未暂存行数及二进制标记准确', async t => {
  const { dir, git, write } = fixture(t);
  const names = ['中文 😀', 'a b', '二进制', ...(process.platform === 'win32' ? [] : ['a\tb\nc'])];
  git('config', 'core.quotePath', 'true');
  for (const name of names) write(name, 'before\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  for (const name of names) write(name, name === '二进制' ? 'a\0b' : 'after\nmore\n');
  for (const staged of [false, true]) {
    if (staged) git('add', '.');
    const files = await getStatusFiles(dir);
    assert.equal(files.length, names.length);
    for (const file of files) {
      assert.equal(file.staged, staged);
      if (file.path === '二进制') assert.equal(file.binary, true);
      else assert.deepEqual([file.add, file.del], [2, 1]);
    }
  }
});

test('单文件规则只匹配选中路径并保留特殊字符', async t => {
  const { dir, git } = fixture(t);
  const names = ['debug.log', 'src/test[1].txt', 'src/a?b*', 'trailing '];
  if (process.platform !== 'win32') names.push('a\\b');
  for (const name of names) {
    const pattern = literalIgnorePattern(name);
    assert.equal((await ignoreFile(dir, pattern)).added, true);
    assert.equal((await ignoreFile(dir, pattern)).added, false);
  }
  const others = ['sub/debug.log', 'src/test1.txt', 'src/axb', 'other/test[1].txt', 'trailing'];
  const matches = execFileSync('git', ['check-ignore', '-z', '--stdin'], {
    cwd: dir, encoding: 'utf8', input: [...names, ...others, ''].join('\0')
  });
  assert.equal(matches, [...names, ''].join('\0'));
  assert.equal(literalIgnorePattern('a\nb'), null);
  await ignoreFile(dir, '*.log');
  assert.equal(git('check-ignore', 'sub/debug.log').trim(), 'sub/debug.log');
});

test('摘要推送只更新指定上游，拒绝非快进、无上游和分离 HEAD', async t => {
  const { dir, git } = fixture(t);
  git('commit', '--allow-empty', '-qm', 'init');
  git('branch', '-M', 'feature/local');
  git('config', 'push.default', 'nothing');
  for (const remote of ['origin', 'mirror']) {
    const repo = path.join(dir, '.git', remote + '.git');
    git('init', '--bare', '-q', repo);
    git('remote', 'add', remote, repo);
  }
  await assert.rejects(pushRepo(dir), /upstream/i);
  git('push', '-qu', 'origin', 'HEAD:refs/heads/team/main');
  git('config', 'remote.pushDefault', 'mirror');
  git('commit', '--allow-empty', '-qm', 'next');
  await pushRepo(dir);
  const head = git('rev-parse', 'HEAD').trim();
  assert.equal(git('ls-remote', '--heads', 'origin').trim(), head + '\trefs/heads/team/main');
  assert.equal(git('ls-remote', '--heads', 'mirror'), '');
  git('checkout', '-q', '--detach', 'HEAD~1');
  await assert.rejects(pushRepo(dir), /detached/i);
  git('checkout', '-qb', 'team/main');
  git('branch', '-u', 'origin/team/main');
  git('commit', '--allow-empty', '-qm', 'diverge');
  await assert.rejects(pushRepo(dir));
  assert.equal(git('rev-parse', 'origin/team/main').trim(), head);
  git('merge', '--no-edit', 'origin/team/main');
  await pushRepo(dir);
  assert.equal(git('rev-parse', 'origin/team/main'), git('rev-parse', 'HEAD'));
  git('remote', 'remove', 'origin');
  await assert.rejects(pushRepo(dir), /upstream|remote/i);
});

test('LFS 完整文件和指针均显示正确路径、OID 与对象大小', async t => {
  const { dir, git, write } = fixture(t);
  try { git('lfs', 'version'); } catch { return t.skip('未安装 Git LFS'); }
  git('lfs', 'install', '--local');
  assert.deepEqual((await getLfsReport(dir)).lfs, []);
  git('lfs', 'track', '*.bin');
  const names = ['中文 文件.bin', 'pointer.bin'];
  for (const name of names) write(name, 'hello\n');
  git('add', '.');
  write(names[1], git('show', ':pointer.bin'));
  const report = await getLfsReport(dir);
  assert.equal(report.lfsAvailable, true);
  assert.equal(report.lfs.length, 2);
  for (const name of names) {
    const file = report.lfs.find(entry => entry.path === name);
    assert.equal(file.pointer, name === names[1]);
    assert.equal(file.size, 6);
    assert.equal(file.oid, '5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03');
  }
});

function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'gitglance-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  const write = (name, data) => writeFileSync(path.join(dir, name), data);
  const read = name => readFileSync(path.join(dir, name), 'utf8');
  return { dir, git, write, read };
}

test('批量丢弃遇到暂存后又修改的新增文件时停止，并保留两个版本', async t => {
  const { dir, git, write, read } = fixture(t);
  git('commit', '--allow-empty', '-qm', 'init');
  write('new', 'staged');
  git('add', 'new');
  write('new', 'edited');
  write('next', 'untouched');
  await assert.rejects(discardFiles(dir, [{ path: 'new' }, { path: 'next' }]), /new/);
  assert.equal(git('show', ':new'), 'staged');
  assert.equal(read('new'), 'edited');
  assert.equal(read('next'), 'untouched');
});

test('取消重命名暂存时恢复原路径索引，保留后续编辑和其他暂存项', async t => {
  const { dir, git, write, read } = fixture(t);
  write('旧 文件', 'original');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('mv', '旧 文件', '新 文件');
  write('新 文件', 'edited');
  write('other', 'staged');
  git('add', 'other');
  await unstageFile(dir, '新 文件', '旧 文件');
  assert.equal(git('diff', '--cached', '--name-only', '-z'), 'other\0');
  assert.equal(read('新 文件'), 'edited');
  assert.throws(() => read('旧 文件'), { code: 'ENOENT' });
});

test('丢弃还原已跟踪文件，并删除未跟踪、暂存及强制暂存的忽略文件', async t => {
  const { dir, git, write, read } = fixture(t);
  write('.gitignore', 'ignored');
  write('tracked', 'original');
  git('add', '.');
  git('commit', '-qm', 'init');
  const added = ['untracked', 'new', 'ignored'];
  for (const name of added) write(name, 'new');
  write('tracked', 'edited');
  git('add', '-f', 'new', 'ignored');
  await discardFiles(dir, ['tracked', ...added].map(path => ({ path })));
  assert.equal(read('tracked'), 'original');
  for (const name of added) assert.throws(() => read(name), { code: 'ENOENT' });
  assert.equal(git('status', '--porcelain'), '');
});

test('首次提交前取消暂存保留工作区文件', async t => {
  const { dir, git, write, read } = fixture(t);
  write('new', 'content');
  git('add', 'new');
  await unstageFile(dir, 'new');
  assert.equal(git('ls-files'), '');
  assert.equal(read('new'), 'content');
});

test('跨目录重命名取消暂存后不移动工作区文件', async t => {
  const { dir, git, write, read } = fixture(t);
  write('old', 'content');
  git('add', '.');
  git('commit', '-qm', 'init');
  mkdirSync(path.join(dir, 'folder'));
  git('mv', 'old', 'folder/new');
  await unstageFile(dir, 'folder/new', 'old');
  assert.equal(git('diff', '--cached', '--name-only'), '');
  assert.equal(read('folder/new'), 'content');
});

test('逐个取消复制文件和普通修改的暂存，不连带修改源文件索引', async t => {
  const { dir, git, write, read } = fixture(t);
  write('source', 'original');
  git('add', '.');
  git('commit', '-qm', 'init');
  write('copy', read('source'));
  write('source', 'edited');
  git('add', '.');
  await unstageFile(dir, 'copy');
  assert.equal(git('show', ':source'), 'edited');
  assert.equal(git('ls-files', 'copy'), '');
  await unstageFile(dir, 'source');
  assert.equal(git('show', ':source'), 'original');
  assert.equal(read('source'), 'edited');
});
