import fs from 'fs';

import SauceLabs from '../build';

const ID = process.env.GITHUB_RUN_ID ?? '(local)';
// Only run the test when the env var is present
// in GitHub Actions, otherwise it fails for untrusted PRs
const SKIP_TEST = process.env.GITHUB_RUN_ID && !process.env.SAUCE_USERNAME;

jest.setTimeout(60 * 1000);

/**
 * unmock
 */
jest.unmock('https').unmock('yargs').unmock('zlib');

test('should be able to upload job assets', async () => {
  if (SKIP_TEST) {
    return;
  }
  const api = new SauceLabs();
  const now = new Date().toISOString();
  const {ID: jobId} = await api.createJob({
    name: `node-saucelabs E2E asset upload - ${ID}`,
    user: process.env.SAUCE_USERNAME,
    framework: 'jest',
    frameworkVersion: '1.0.0',
    browserName: 'chrome',
    browserVersion: '100',
    platformName: 'Linux',
    startTime: now,
    endTime: now,
    status: 'complete',
    passed: true,
    errors: [],
  });

  const {uploaded} = await api.uploadJobAssets(jobId, {
    files: [
      'babel.config.js',
      {filename: 'object.json', data: {foo: 'bar'}},
      {filename: 'buffer.log', data: Buffer.from('from buffer')},
      {filename: 'video.mp4', data: Buffer.from('fake video')},
      // extension without a known content type
      {filename: 'page.html', data: Buffer.from('<p>hi</p>')},
    ],
  });
  expect(uploaded).toEqual([
    'babel.config.js',
    'object.json',
    'buffer.log',
    'video.mp4',
    'page.html',
  ]);

  const download = (name) => api.downloadJobAsset(jobId, name);
  expect(await download('babel.config.js')).toBe(
    fs.readFileSync('babel.config.js', 'utf8'),
  );
  expect(await download('object.json')).toEqual({foo: 'bar'});
  expect(await download('buffer.log')).toBe('from buffer');
  expect((await download('video.mp4')).toString()).toBe('fake video');
  expect(await download('page.html')).toBe('<p>hi</p>');
});
