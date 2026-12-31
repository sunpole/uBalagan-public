import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = name=>JSON.parse(readFileSync(new URL('../'+name,import.meta.url),'utf8'));
const d=read('data/relics.json'), h=read('data/heroes.json');
const list=[...d.items,...d.regular_items,...d.base_items];
const map=new Map(list.map(x=>[x.name,x]));
assert.equal(list.length,map.size,'Duplicate names');
assert.equal(d.items.filter(x=>x.kind==='relic').length,25);
assert.equal(d.items.filter(x=>x.kind==='component').length,8);
assert.equal(d.items.filter(x=>x.kind==='extra').length,2);
assert.equal(d.regular_items.length,38);
assert.equal(d.base_items.length,50);
assert.equal(h.heroes.length,31);
for(const x of h.heroes){assert.match(x.image_url,/^https:\/\/cdn\.cloudflare\.steamstatic\.com\/apps\/dota2\/images\/dota_react\/heroes\/[a-z_]+\.png$/);assert.match(x.image_fallback_url,/^https:\/\//);assert(x.hero_id);}
for(const x of list){assert(x.details_ru?.length,x.name+' description');assert(x.details_ru.every(s=>typeof s==='string'&&s.length>0));assert(x.details_scope);assert.match(x.details_source,/^https:\/\//);}
assert.equal(new Set(h.heroes.map(x=>x.name)).size,31);
assert.equal(h.heroes.reduce((s,x)=>s+x.available_relics.length,0),395);
for(const x of h.heroes)for(const n of x.available_relics)assert.equal(map.get(n)?.kind,'relic',n);
function walk(n,trail=new Set()){
  assert(!trail.has(n),'Cycle: '+n);const x=map.get(n);assert(x,'Missing: '+n);
  if(x.kind==='base_shop_item') assert(!x.alternatives?.length);
  else {assert(x.alternatives.length>0,n);for(const a of x.alternatives){assert(a.length>0);for(const part of a)walk(part,new Set([...trail,n]));}}
}
for(const x of list){assert.match(x.image_url,/^https:\/\//);assert.equal(x.image_access,'verified');walk(x.name);if(x.total_gold!=null)assert(Number.isFinite(x.total_gold));}
assert.match(d.recipe_icon_url,/^https:\/\//);
assert.match(d.gold_icon_url,/^https:\/\//);
assert(!existsSync(new URL('../data/progress.json',import.meta.url)),'Private progress must not be present');
assert(!JSON.stringify([d,h]).includes('sweetdotahub'));
assert.deepEqual(map.get('Force Staff').alternatives,[['Staff of Wizardry','Fluffy Hat']]);
assert.deepEqual(map.get('Aether Lens').alternatives,[['Energy Booster','Void Stone']]);
assert.equal(map.get('Force Staff').recipe_gold,950);
assert.equal(map.get('Aether Lens').recipe_gold,600);
assert.equal(map.get('Vambrace').alternatives.length,3);
assert.equal(map.get('Trident').alternatives.length,4);
const md=readFileSync(new URL('../docs/recipes.md',import.meta.url),'utf8');
for(const x of d.items){assert(md.includes('### '+x.name));assert(md.includes(x.image_url));}
assert(md.includes(d.recipe_icon_url));
console.log('PASS — '+list.length+' items, 31 heroes, 395 hero links, fully recursive recipes, icon links, private data excluded');
