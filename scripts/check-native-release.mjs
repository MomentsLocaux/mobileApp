import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const android = read('android/app/src/main/AndroidManifest.xml');
const gradle = read('android/app/build.gradle');
const properties = read('android/gradle.properties');
const plist = read('ios/MomentsLocaux/Info.plist');
const config = read('app.config.ts');
const eas = JSON.parse(read('eas.json'));
const id = 'com.momentslocs.app';
assert(gradle.includes(id) && config.split(id).length >= 3);
assert(read('ios/MomentsLocaux.xcodeproj/project.pbxproj').includes(id));
assert(!/release\s*\{[^}]*signingConfig signingConfigs.debug/.test(gradle));
for (const name of ['compileSdkVersion', 'targetSdkVersion']) {
  assert.match(properties, new RegExp('^android\\.' + name + '=36$', 'm'));
}
for (const name of ['READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE','READ_MEDIA_IMAGES','READ_MEDIA_VIDEO']) {
  assert(android.includes('android.permission.' + name + '" tools:node="remove"'));
  assert(config.split('blockedPermissions:')[1]?.includes('android.permission.' + name));
}
assert(read('ios/Podfile.lock').includes('ExpoCrypto ('));
assert.match(plist, /<key>CFBundleShortVersionString<\/key>\s*<string>1\.0\.0<\/string>/);
assert.equal(eas.cli.appVersionSource, 'remote');
for (const profile of ['production', 'testflight']) {
  assert.equal(eas.build[profile].env.APP_ENV, 'production');
  assert.equal(eas.build[profile].autoIncrement, true);
}
console.log('Native release source checks passed. Verify the signed archives separately.');
