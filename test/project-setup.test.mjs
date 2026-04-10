import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('package.json uses vite scripts and declares three as a dependency', async () => {
  const packageJsonText = await readFile(new URL('../package.json', import.meta.url), 'utf8');
  const packageJson = JSON.parse(packageJsonText);

  assert.equal(packageJson.scripts.dev, 'vite');
  assert.equal(packageJson.scripts.start, 'vite');
  assert.equal(packageJson.scripts.build, 'vite build');
  assert.equal(packageJson.scripts.preview, 'vite preview');
  assert.equal(typeof packageJson.dependencies.three, 'string');
  assert.equal(typeof packageJson.devDependencies.vite, 'string');
});

test('main entry imports three from the npm package', async () => {
  const mainSource = await readFile(new URL('../src/main.mjs', import.meta.url), 'utf8');

  assert.match(mainSource, /import \* as THREE from 'three';/);
  assert.doesNotMatch(mainSource, /vendor\/three\.module\.js/);
});
