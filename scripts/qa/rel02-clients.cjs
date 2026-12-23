// Contract between the two worktrees. No Supabase credentials or external I/O.
const ts = require('typescript');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const web = process.argv[2] || '../MomentsLocaux---Moderation-WebConsole';
const base = 'https://qa.invalid';
const files = new Map();
const supabase = { storage: { from(bucket) {
  assert.equal(bucket, 'event-review');
  return {
    upload: async (path, data, options) => {
      assert.equal(options.upsert, false);
      assert.equal(options.contentType, 'image/jpeg');
      files.set(path, new Blob([data]));
      return {};
    },
    download: async path => ({ data: files.get(path) }),
  };
} } };
function load(path, imports) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const result = {};
  new Function('exports', 'require', outputText)(result, id => imports[id]);
  return result;
}
const mobile = load('src/services/review-media.service.ts', {
  'expo-crypto': require('node:crypto'),
  '@/lib/supabase/client': { supabase, supabaseUrl: base + '/' },
  '@/utils/normalize-poster-image': { normalizePosterImageForVision: async () => ({uri:'data:image/jpeg;base64,/9j/', mimeType:'image/jpeg'}) },
});
let state, cleanup;
const consoleApp = load(web + '/src/components/ReviewImage.tsx', {
  '../api/supabase': { supabase, getEnvMeta: () => ({url:base}) },
  'react/jsx-runtime': { jsx: (_,props) => props },
  react: { useState: () => [state, value => state = value], useEffect: fn => { if (!cleanup) cleanup = fn(); } },
});
async function test() {
  const image = src => consoleApp.ReviewImage({src}).src;
  assert.equal(image(base+'/old.jpg'),base+'/old.jpg');
  for (const kind of ['poster','contrib']) {
    const { publicUrl, storagePath } = await mobile.uploadReviewImage(crypto.randomUUID(),kind,'fixture');
    assert.equal(publicUrl,base+'/functions/v1/review-media?path='+storagePath);
    assert.equal(image(publicUrl),undefined);
    await new Promise(resolve => setImmediate(resolve));
    assert.match(image(publicUrl),/^blob:/);
    cleanup();
    cleanup = null;
  }
  console.log('REL-02 client contract OK');
}
test();
