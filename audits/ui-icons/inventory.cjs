// Run from the repository root with Node and the project's TypeScript dependency.
const ts = require('typescript');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const files = execFileSync('git', ['ls-files', '-z', 'app', 'src'], { encoding: 'utf8' })
  .split('\0').filter(f => /\.tsx?$/.test(f) && !/(\.test|\.spec|\.d)\.tsx?$|\/(__tests__|__mocks__)\//.test(f));
const rows = [];
const modules = {};
const count = values => {
  const totals = {};
  for (const v of values) totals[v] = (totals[v] || 0) + 1;
  return Object.fromEntries(Object.entries(totals).sort((a,b) => b[1] - a[1]));
};
for (const file of files) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const icons = new Map();
  for (const stmt of source.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const mod = stmt.moduleSpecifier.text;
    if (['lucide-react-native', '@expo/vector-icons','react-native-svg'].includes(mod))
      (modules[mod] ??= new Set()).add(file);
    const imports = stmt.importClause?.namedBindings;
    if (!imports || !ts.isNamedImports(imports) || stmt.importClause.isTypeOnly) continue;
    for (const item of imports.elements) {
      if (item.isTypeOnly) continue;
      const name = (item.propertyName || item.name).text;
      if (mod === 'lucide-react-native') icons.set(item.name.text, ['Lucide', name]);
      if (mod === '@expo/vector-icons') icons.set(item.name.text, [name, null]);
      if (['BrandIcon','BrandMark','EventHeartButton','EventShareButton'].includes(name))
        icons.set(item.name.text,[name, name === 'BrandIcon' ? null : name]);
    }
  }
  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(source);
      const entry = icons.get(tag) || (/^(?:\w*Icon|\w*Glyph|IconComponent)$/.test(tag) ? ['Indirect', tag] : null);
      if (entry) {
        const attrs = {};
        for (const a of node.attributes.properties) {
          if (!ts.isJsxAttribute(a)) continue;
          const val = a.initializer;
          attrs[a.name.getText(source)] = !val ? 'true' : ts.isStringLiteral(val) ? val.text :
            val.expression?.getText(source).replace(/\s+/g,' ') || '';
        }
        const [family, name] = entry;
        rows.push({file, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
          family, name:name || attrs.name || '?', size:attrs.size || '', stroke:attrs.strokeWidth || '',
          color:attrs.color || '', fill:attrs.fillColor || attrs.fill || ''});
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const quote = v => '"' + String(v).replaceAll('"','""') + '"';
fs.writeFileSync(__dirname + '/inventaire.csv', '\uFEFF' + ['fichier;ligne;famille;nom;taille;trait;couleur;remplissage',
  ...rows.map(row => Object.values(row).map(quote).join(';'))].join('\n') + '\n');
console.log('Sources', files.length, 'TSX', files.filter(f=>f.endsWith('.tsx')).length);
console.log('Imports',Object.fromEntries(Object.entries(modules).map(([m,set])=>[m,set.size])));
console.log('Total',rows.length,'Fichiers',new Set(rows.map(r=>r.file)).size);
const families = count(rows.map(r=>r.family));
for (const [family,n] of Object.entries(families)) {
  const items = rows.filter(r=>r.family===family);
  console.log(family, n, new Set(items.map(r=>r.file)).size, 'fichiers',
    Object.entries(count(items.map(r=>r.name))).slice(0,8).map(([k,v])=>k+'='+v).join(' '));
}
const direct = rows.filter(r=>['BrandIcon','Lucide','Ionicons'].includes(r.family));
console.log('Tailles', count(direct.map(r=>/^\d+$/.test(r.size) ? r.size : 'variable ou absente')));
console.log('Lucide et Duo', new Set(direct.filter(r=>r.family==='Lucide').map(r=>r.file)
  .filter(f=>direct.some(r=>r.family==='BrandIcon'&&r.file===f))).size, 'fichiers');
