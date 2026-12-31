const $ = id => document.getElementById(id);
const money = n => Number.isFinite(n) ? new Intl.NumberFormat('ru-RU').format(n) : '—';
const normalize = value => String(value ?? '').toLowerCase().replace(/ё/g,'е').replace(/[’']/g,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
const aliases = {
  'Ballista':'баллиста балиста', 'Kunkka':'кунка куннка кунгка кунка', 'Force Staff':'форс стафф форс', 'Force Boots':'форс бутс', 'Aether Lens':'линза эфирная аетер ленс',
  'Penta-Edged Sword':'пента пента сворд', 'Spell Prism':'спелл призма спелпризма', 'Broom Handle':'брум хендл метла', 'Minotaur Horn':'минотавр рог',
  "Giant's Ring":'гигант кольцо', 'Vambrace':'вамбрейс два брасера', 'Bracer':'брасер брейсер', 'Power Treads':'пт костыль', 'Phase Boots':'фейзы фазовые сапоги',
  'Radiance':'радик радианс', 'Desolator':'дезоль дезолятор', 'Dragon Lance':'драгон ленс', 'Trident':'трезубец', 'Apex':'апекс', 'Vermillion Robe':'роба мантия',
  'Crystal Maiden':'цм кристал мейден', 'Axe':'акс', 'Sniper':'снайпер', 'Invoker':'инвокер', 'Dawnbreaker':'даунбрейкер', 'Oracle':'оракл', 'Dark Seer':'дарк сир',
  'Legion Commander':'легионка легион командер', 'Timbersaw':'тимбер', 'Gyrocopter':'гирокоптер гиро', 'Spirit Breaker':'бара спирит брейкер', 'Windranger':'вр виндраннер',
  'Ursa':'урса', 'Marci':'марси', 'Mirana':'мирана', 'Dazzle':'дазл', 'Mars':'марс', 'Lina':'лина', 'Muerta':'муэрта', 'Kez':'кез',
  'Techies':'течис минер', 'Venomancer':'веномансер вено', 'Void Spirit':'войд спирит', 'Troll Warlord':'тролль', 'Arc Warden':'арк варден', 'Snapfire':'снапфайр',
  'Hoodwink':'худвинк белка', 'Keeper of the Light':'котл', 'Bex & Bogg':'бекс богг', 'Largo':'ларго'
};
const terms = value => normalize(value).trim().split(/\s+/).filter(Boolean);
const matches = (hay, q) => terms(q).every(t=>normalize(hay).includes(t));
const repo = 'https://github.com/sunpole/uBalagan-public';
const state = {tab:'relic', query:'', hero:'', sort:'name', unopened:false, selected:'Ballista', checked:new Set(), storageOK:true};
try { const x=JSON.parse(localStorage.getItem('ubalagan.collected.v1') || '[]'); if(Array.isArray(x)) state.checked=new Set(x.filter(v=>typeof v==='string')); } catch { state.storageOK=false; }
let catalog, heroData, nodes, heroes, usedBy, descendants, heroByRelic, indexes;
const sectionTitles={relic:'Реликвия',component:'Заготовка',regular_component:'Сборный предмет',base_shop_item:'Базовый предмет',extra:'Дополнительный предмет'};
function el(tag, className, value) { const n=document.createElement(tag); if(className)n.className=className; if(value!==undefined)n.textContent=String(value); return n; }
function add(parent,...children) { parent.append(...children.filter(Boolean)); return parent; }
function button(label, fn, className) { const n=el('button',className,label);n.type='button';n.addEventListener('click',fn);return n; }
function safeURL(raw) { try { const u=new URL(raw); return u.protocol==='https:'?u.href:null; } catch { return null; } }
function link(label, url) { const a=el('a','',label); const safe=safeURL(url);if(safe){a.href=safe;a.target='_blank';a.rel='noopener noreferrer'} return a; }
function icon(name,size='') {
  const wrapper=el('span','item-icon '+size);
  const item=nodes?.get(name);
  const url=safeURL(name==='Recipe'?catalog.recipe_icon_url:item?.image_url);
  const fallback=el('span','fallback',name==='Recipe'?'РЕЦ':name.split(' ').map(s=>s[0]).join('').slice(0,3).toUpperCase());
  wrapper.setAttribute('aria-hidden','true');
  if(!url) return add(wrapper,fallback);
  const img=el('img');img.src=url;img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  img.addEventListener('error',()=>wrapper.replaceChildren(fallback),{once:true});
  return add(wrapper,img);
}
function gold() { const img=el('img','gold-icon');img.alt='золота';img.src=catalog.gold_icon_url;img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.replaceWith(document.createTextNode(' зол.')),{once:true});return img; }
function heroSymbol(name,size=''){
  const wrapper=el('span','hero-symbol '+size),h=heroes?.get(name);
  wrapper.setAttribute('aria-hidden','true');
  const fallback=el('span','fallback',name.split(/[ &]+/).map(v=>v[0]).filter(Boolean).slice(0,2).join(''));
  const urls=[...new Set([safeURL(h?.image_url),safeURL(h?.image_fallback_url)].filter(Boolean))];
  const next=()=>{const url=urls.shift();if(!url){wrapper.replaceChildren(fallback);return;}const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.addEventListener('error',next,{once:true});img.src=url;wrapper.replaceChildren(img);};
  next();return wrapper;
}
function descend(name, trail=new Set()){
  if(trail.has(name)) throw Error('Цикл рецепта: '+name);
  if(descendants.has(name)) return descendants.get(name);
  const result=new Set(),n=nodes.get(name);
  if(n?.alternatives) for(const a of n.alternatives) for(const c of a){
    if(!nodes.has(c)) throw Error('Нет компонента: '+c);
    result.add(c);for(const v of descend(c,new Set([...trail,name])))result.add(v);
  }
  descendants.set(name,result);return result;
}
function buildIndexes(){
  nodes=new Map([...catalog.items,...catalog.regular_items,...catalog.base_items].map(x=>[x.name,x]));
  heroes=new Map(heroData.heroes.map(x=>[x.name,x]));descendants=new Map();usedBy=new Map();heroByRelic=new Map();indexes=new Map();
  for(const [name] of nodes) for(const p of descend(name)){if(!usedBy.has(p))usedBy.set(p,new Set());usedBy.get(p).add(name)}
  for(const [hero,record] of heroes)for(const n of record.available_relics){if(!heroByRelic.has(n))heroByRelic.set(n,new Set());heroByRelic.get(n).add(hero)}
  for(const [name,item] of nodes) {
    const deps=[...descend(name)].flatMap(n=>[n,aliases[n]]);
    const heroTerms=[...(heroByRelic.get(name)??[])].flatMap(n=>[n,aliases[n]]);
    indexes.set(name,[name,aliases[name],item.effect_ru,...(item.details_ru??[]),...deps,...heroTerms].filter(Boolean).join(' '));
  }
  for(const [name,h] of heroes) indexes.set('hero:'+name,[name,aliases[name],h.attribute,h.attack,...h.available_relics,...h.available_relics.flatMap(n=>[...descend(n)])].filter(Boolean).join(' '));
}
function getResults(){
  let list=state.tab==='heroes'?[...heroes.values()]:state.tab==='parts'?[...catalog.regular_items,...catalog.base_items,...catalog.items.filter(x=>x.kind==='extra')]:catalog.items.filter(x=>x.kind===state.tab);
  if(state.tab==='relic'&&state.hero)list=list.filter(x=>heroes.get(state.hero)?.available_relics.includes(x.name));
  if(state.unopened&&(state.tab==='relic'||state.tab==='component'))list=list.filter(x=>!state.checked.has(x.name));
  if(state.query.trim())list=list.filter(x=>matches(indexes.get((state.tab==='heroes'?'hero:':'')+x.name),state.query));
  return list.sort((a,b)=>{
    if(state.sort!=='name'&&state.tab!=='heroes'){
      const ap=Number.isFinite(a.total_gold),bp=Number.isFinite(b.total_gold);
      if(ap!==bp)return ap?-1:1;
      if(ap&&bp&&a.total_gold!==b.total_gold)return(state.sort==='price-desc'?-1:1)*(a.total_gold-b.total_gold);
    }
    if(state.query.trim()){
      const q=normalize(state.query.trim()), ar=normalize(a.name).includes(q), br=normalize(b.name).includes(q);
      if(ar!==br)return ar?-1:1;
    }
    return a.name.localeCompare(b.name,'en');
  });
}
function selection(name, tab){
  state.selected=name;state.tab=tab??state.tab;
  state.query='';$('query').value='';state.hero='';$('hero-filter').value='';
  state.unopened=false;$('unopened').checked=false;
  render();goDetail();
}
function goDetail(){
  $('detail').focus({preventScroll:true});
  $('detail').scrollTop=0;
  if(matchMedia('(max-width:680px)').matches)$('detail').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
function nodeTab(item){return item.kind==='relic'?'relic':item.kind==='component'?'component':'parts'}
function makeRow(item){
  const b=button('',()=>{state.selected=item.name;render();goDetail()},'result-row');
  b.setAttribute('aria-current',String(state.selected===item.name));b.dataset.name=item.name;
  const name=el('span','result-name'),title=el('span','result-title',item.name);
  let meta,price;
  if(state.tab==='heroes'){meta=item.available_relics.length+' реликвий в пуле';price=null;add(b,heroSymbol(item.name))}
  else { const hit=state.query.trim()&&!matches(item.name+' '+(aliases[item.name]??''),state.query);
    meta=(state.checked.has(item.name)?'✓ Отмечено · ':'')+(hit?'Совпадение в рецепте / данных':sectionTitles[item.kind]??'Предмет');
    price=el('span','result-price',money(item.total_gold));if(Number.isFinite(item.total_gold))price.setAttribute('aria-label',item.total_gold+' золота');
    add(b,icon(item.name));
  }
  add(name,title,el('span','result-meta',meta));add(b,name,price);return b;
}
function render(){
  if(!catalog)return;
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===state.tab)));
  $('clear-search').hidden=!state.query;
  $('hero-filter').disabled=state.tab!=='relic';$('sort').disabled=state.tab==='heroes';$('unopened').disabled=!['relic','component'].includes(state.tab);
  const items=getResults();
  if(!items.some(x=>x.name===state.selected))state.selected=items[0]?.name??null;
  $('results-count').textContent=items.length+' '+(state.tab==='heroes'?'героев':'предметов');
  $('results').replaceChildren(...items.map(makeRow));
  if(!items.length){
    const reset=button('Сбросить фильтры',()=>{state.query='';state.hero='';state.unopened=false;$('query').value='';$('hero-filter').value='';$('unopened').checked=false;render()},'secondary');
    add($('results'),add(el('div','center-state'),el('p','', 'Ничего не найдено.'),reset));
  }
  renderDetail();
}
function recipeRow(n, {root=false,scroll=false,price=null,owner=''}={}){
  const r=el('div','tree-row'+(root?' root':'')+(scroll?' scroll':''));
  const name=el('span','node-name');
  if(scroll)name.textContent='Рецепт · '+owner;
  else if(root)name.textContent=n.name;
  else add(name,button(n.name,()=>selection(n.name,nodeTab(n)),'node-link'));
  const amount=scroll?price:n.total_gold;
  const priceNode=el('span',Number.isFinite(amount)?'price':'unknown',Number.isFinite(amount)?money(amount):'нет цены');
  if(Number.isFinite(amount))add(priceNode,gold());
  return add(r,icon(scroll?'Recipe':n.name,'small'),name,priceNode);
}
function recipeNode(n,root=false,trail=new Set()){
  const li=el('li');add(li,recipeRow(n,{root}));
  if(!n.alternatives?.length)return li;
  if(trail.has(n.name))throw Error('Цикл: '+n.name);
  const t=new Set([...trail,n.name]);
  const ul=el('ul','');
  function variant(a){
    const group=el('ul','');
    for(const part of a)add(group,recipeNode(nodes.get(part),false,t));
    if(n.recipe_gold>0)add(group,add(el('li'),recipeRow(n,{scroll:true,price:n.recipe_gold,owner:n.name})));
    return group;
  }
  if(n.alternatives.length===1){
    const group=variant(n.alternatives[0]);ul.append(...group.children);
  }else for(const [i,a] of n.alternatives.entries())add(ul,add(el('li',''),el('div','variant','Вариант '+(i+1)),variant(a)));
  return add(li,ul);
}
function recipeText(name,depth=0,trail=new Set()){
  if(trail.has(name))return [];
  const n=nodes.get(name),indent='  '.repeat(depth);
  const lines=[indent+(depth?'→ ':'')+name+(Number.isFinite(n.total_gold)?' — '+money(n.total_gold):'')];
  const next=new Set([...trail,name]);
  for(const [i,a] of (n.alternatives??[]).entries()){
    const addDepth=n.alternatives.length>1?1:0;
    if(addDepth)lines.push(indent+'  Вариант '+(i+1)+':');
    for(const p of a)lines.push(...recipeText(p,depth+1+addDepth,next));
    if(n.recipe_gold>0)lines.push('  '.repeat(depth+1+addDepth)+'→ Рецепт ('+name+') — '+money(n.recipe_gold))
  }return lines;
}
async function copyRecipe(name,b){
  const s=recipeText(name).join('\n');
  try { await navigator.clipboard.writeText(s);b.textContent='Скопировано';setTimeout(()=>{if(b.isConnected)b.textContent='Копировать рецепт'},1500); }
  catch { const dialog=el('dialog');const title=el('h2','','Рецепт для копирования'),ta=el('textarea');ta.value=s;ta.readOnly=true;ta.rows=12;ta.style.width='100%';const close=button('Закрыть',()=>dialog.close(),'secondary');add(dialog,title,ta,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();ta.select(); }
}
function heading(title,extra=null){return add(el('div','section-heading'),el('h3','',title),extra)}
function useButtons(names){const w=el('div','use-list'); for(const name of names){const item=nodes.get(name);if(item)add(w,add(button('',()=>selection(name,nodeTab(item)),'use-link'),icon(name,'small'),el('span','',name)));}return w}
function heroButtons(names){const w=el('div','hero-list');for(const name of names)add(w,add(button('',()=>selection(name,'heroes'),'hero-link'),heroSymbol(name,'small'),el('span','',name)));return w}
function metric(label,amount){const n=el('div','metric');const strong=el('strong','',money(amount));if(Number.isFinite(amount))add(strong,gold());return add(n,el('span','',label),strong)}
function showItem(n){
  const detail=$('detail'),head=add(el('div','detail-heading'),icon(n.name,'large'),add(el('div'),el('p','kind-label',sectionTitles[n.kind]),el('h2','',n.name)));
  add(detail,head);
  if(n.effect_ru&&!n.details_ru?.length)add(detail,el('p','effect',n.effect_ru));
  const mr=add(el('div','metric-row'),metric(n.alternatives?'Полная цена':'Цена в лавке',n.total_gold));
  if(n.alternatives)add(mr,metric('Доплата',n.recipe_gold));
  if(n.kind==='relic'||n.kind==='component'){
    const mark=button(state.checked.has(n.name)?'✓ Уже собрано':'Отметить как собранное',()=>{
      if(state.checked.has(n.name)) state.checked.delete(n.name);else state.checked.add(n.name);
      try{localStorage.setItem('ubalagan.collected.v1',JSON.stringify([...state.checked]));}catch{state.storageOK=false;}
      render();
    },'collection');mark.setAttribute('aria-pressed',String(state.checked.has(n.name)));add(mr,mark);
  }
  add(detail,mr);
  if(n.details_ru?.length){
    const info=el('section','item-description');add(info,heading('Что делает предмет'),...n.details_ru.map(s=>el('p','description-line',s)));
    const scope=el('p','note',n.details_scope||'');if(n.details_source)add(scope,' · ',link('Источник характеристик',n.details_source));add(info,scope);add(detail,info);
  }
  if(!state.storageOK)add(detail,el('p','warning','Браузер не разрешил постоянное хранение отметок. Они действуют до перезагрузки.'));
  const warning=(catalog.price_discrepancies??[]).filter(x=>x.name===n.name);
  if(warning.length)add(detail,el('p','warning','Цена в источниках расходится: '+warning.map(w=>money(w.total)+' и '+money(w.sum)).join('; ')+'. Уточните в лавке.'))
  if(n.alternatives){
    const copy=button('Копировать рецепт',()=>copyRecipe(n.name,copy),'secondary');
    add(detail,heading('Полное дерево сборки',copy),add(el('div','recipe-tree'),add(el('ul','tree'),recipeNode(n,true))));
    add(detail,el('p','note','Нажми на компонент, чтобы открыть его отдельно. «Рецепт» — доплата за сборку. Варианты не суммируются.'));
  }else add(detail,el('p','note','Базовая покупка. Дополнительных компонентов нет.'));
  const uses=[...(usedBy.get(n.name)??[])].filter(x=>nodes.get(x).kind==='relic').sort();
  if(uses.length)add(detail,heading('Входит в реликвии'),useButtons(uses));
  if(n.kind==='relic'){
    const offered=[...(heroByRelic.get(n.name)??[])].sort();
    add(detail,heading('В обычном пуле героев · '+offered.length),heroButtons(offered));
    add(detail,el('p','note','Другие герои могут получить реликвию как улучшение подходящего предмета. Наличие в пуле не гарантирует выпадение.'));
  }
  const footer=el('div','detail-footer');add(footer,link('Источник рецепта ↗',n.source||catalog.source),' · ',button('Сообщить об ошибке',()=>openFeedback(n.name),'secondary'));add(detail,footer);
}
function showHero(h){
  const attributes={Strength:'Сила',Agility:'Ловкость',Intelligence:'Интеллект',Universal:'Универсальный'};
  add($('detail'),add(el('div','detail-heading'),heroSymbol(h.name,'large'),add(el('div'),el('p','kind-label','Герой · '+(attributes[h.attribute]??'')+' · '+(h.attack==='Melee'?'ближний бой':h.attack==='Ranged'?'дальний бой':'тип не указан')),el('h2','',h.name))));
  const available=h.available_relics.slice().sort();add($('detail'),heading('Реликвии в обычном пуле · '+available.length),useButtons(available),el('p','note','Это предметы, которые лавка предлагает герою самостоятельно. Остальные могут стать улучшением предмета, уже находящегося у героя.'));
  const missing=catalog.items.filter(x=>x.kind==='relic'&&!available.includes(x.name)).map(x=>x.name).sort();
  add($('detail'),heading('Остальные реликвии · '+missing.length),useButtons(missing),el('p','note','Они не входят в обычный пул. Проверяй возможность улучшения непосредственно в игре.'));
  add($('detail'),add(el('div','detail-footer'),link('Источник пула героя ↗',h.source),' · ',button('Сообщить об ошибке',()=>openFeedback(h.name),'secondary')));
}
function renderDetail(){
  $('detail').replaceChildren();
  if(!state.selected){add($('detail'),add(el('div','center-state'),el('p','','Выбери предмет или героя в каталоге.')));return;}
  if(state.tab==='heroes')showHero(heroes.get(state.selected));else showItem(nodes.get(state.selected));
}
function openFeedback(subject=state.selected??''){
  const f=$('feedback-form');f.elements.subject.value=subject;
  $('feedback').showModal();f.elements.subject.focus();
}
$('feedback-open').addEventListener('click',()=>openFeedback());
$('feedback-close').addEventListener('click',()=>$('feedback').close());
$('feedback-cancel').addEventListener('click',()=>$('feedback').close());
$('feedback-form').addEventListener('submit',e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const title='['+f.get('category')+'] '+f.get('subject');
  const body='**Тип:** '+f.get('category')+'\n**Предмет / герой:** '+f.get('subject')+'\n\n**Описание и исправление:**\n'+f.get('description')+'\n\n**Источник / подтверждение:**\n'+(f.get('source')||'Не указан')+'\n\nКаталог: '+(catalog?.as_of??'неизвестно');
  const url=repo+'/issues/new?'+new URLSearchParams({title,body}).toString();
  window.location.assign(url);
});
$('query').addEventListener('input',e=>{state.query=e.target.value;render()});
$('clear-search').addEventListener('click',()=>{$('query').value='';state.query='';render();$('query').focus()});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;state.tab=b.dataset.tab;state.selected=null;render()});
$('hero-filter').addEventListener('change',e=>{state.hero=e.target.value;render()});
$('sort').addEventListener('change',e=>{state.sort=e.target.value;render()});
$('unopened').addEventListener('change',e=>{state.unopened=e.target.checked;render()});
async function load(){
  try {
    const r=await Promise.all([fetch('data/relics.json?v=2'),fetch('data/heroes.json?v=2')]);
    if(r.some(v=>!v.ok))throw Error('Каталог не загрузился');
    [catalog,heroData]=await Promise.all(r.map(v=>v.json()));
    buildIndexes();
    $('date').textContent=catalog.as_of.split('-').reverse().join('.');
    $('count-relic').textContent=catalog.items.filter(x=>x.kind==='relic').length;
    $('count-component').textContent=catalog.items.filter(x=>x.kind==='component').length;
    $('count-parts').textContent=catalog.regular_items.length+catalog.base_items.length+catalog.items.filter(x=>x.kind==='extra').length;
    $('count-heroes').textContent=heroes.size;
    for(const name of [...heroes.keys()].sort((a,b)=>a.localeCompare(b,'en'))){const opt=el('option','',name);opt.value=name;add($('hero-filter'),opt)}
    render();
  }catch(e){
    $('results-count').textContent='Ошибка загрузки';
    $('detail').replaceChildren(add(el('div','center-state'),el('p','','Не удалось загрузить данные. Проверь соединение или попробуй ещё раз.'),button('Повторить',()=>location.reload(),'secondary')));
    console.error(e);
  }
}
load();
