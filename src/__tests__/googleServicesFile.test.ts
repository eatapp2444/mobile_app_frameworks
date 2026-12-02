import fs from 'fs';
import os from 'os';
import path from 'path';

const FAKE_GOOGLE_SERVICES = '{"placeholder":true}\n';

type AppConfig = {
  android?: { googleServicesFile?: string };
};

const loadAppConfig = require('../../app.config.js') as (args: {
  config: Record<string, unknown>;
}) => AppConfig;

const repoRootFile = path.resolve(__dirname, '../../google-services.json');

function androidConfig() {
  return loadAppConfig({ config: {} }).android || {};
}

describe('android.googleServicesFile', () => {
  const originalEnv = process.env.GOOGLE_SERVICES_JSON;
  const originalSkip = process.env.EATAPP_SKIP_CONFIG_FETCH;
  let asidePath: string | null = null;
  const tempDirs: string[] = [];

  beforeAll(() => {
    process.env.EATAPP_SKIP_CONFIG_FETCH = '1';
  });

  beforeEach(() => {
    delete process.env.GOOGLE_SERVICES_JSON;
    if (fs.existsSync(repoRootFile)) {
      asidePath = `${repoRootFile}.test-aside`;
      fs.renameSync(repoRootFile, asidePath);
    }
  });

  afterEach(() => {
    if (fs.existsSync(repoRootFile)) {
      fs.unlinkSync(repoRootFile);
    }
    if (asidePath && fs.existsSync(asidePath)) {
      fs.renameSync(asidePath, repoRootFile);
      asidePath = null;
    }
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    if (originalEnv === undefined) {
      delete process.env.GOOGLE_SERVICES_JSON;
    } else {
      process.env.GOOGLE_SERVICES_JSON = originalEnv;
    }
    if (originalSkip === undefined) {
      delete process.env.EATAPP_SKIP_CONFIG_FETCH;
    } else {
      process.env.EATAPP_SKIP_CONFIG_FETCH = originalSkip;
    }
  });

  it('omits the key when no google-services file exists', () => {
    const android = androidConfig();
    expect(android.googleServicesFile).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(android, 'googleServicesFile')).toBe(false);
  });

  it('sets googleServicesFile from GOOGLE_SERVICES_JSON when that path exists', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eatapp-gs-env-'));
    tempDirs.push(dir);
    const envPath = path.join(dir, 'google-services.json');
    fs.writeFileSync(envPath, FAKE_GOOGLE_SERVICES);
    process.env.GOOGLE_SERVICES_JSON = envPath;

    expect(androidConfig().googleServicesFile).toBe(envPath);
  });

  it('sets googleServicesFile to ./google-services.json when the repo-root file exists', () => {
    fs.writeFileSync(repoRootFile, FAKE_GOOGLE_SERVICES);
    expect(androidConfig().googleServicesFile).toBe('./google-services.json');
  });

  it('prefers GOOGLE_SERVICES_JSON over the repo-root file', () => {
    fs.writeFileSync(repoRootFile, FAKE_GOOGLE_SERVICES);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eatapp-gs-pref-'));
    tempDirs.push(dir);
    const envPath = path.join(dir, 'google-services.json');
    fs.writeFileSync(envPath, FAKE_GOOGLE_SERVICES);
    process.env.GOOGLE_SERVICES_JSON = envPath;

    expect(androidConfig().googleServicesFile).toBe(envPath);
  });

  it('falls back to the repo-root file when GOOGLE_SERVICES_JSON is set but missing', () => {
    fs.writeFileSync(repoRootFile, FAKE_GOOGLE_SERVICES);
    process.env.GOOGLE_SERVICES_JSON = path.join(
      os.tmpdir(),
      'eatapp-missing-google-services.json',
    );

    expect(androidConfig().googleServicesFile).toBe('./google-services.json');
  });
});
