'use strict';
const $=i=>document.getElementById(i),ORDER=[...FLAGS,'事假','病假','生理假','身心調適','休假','補休','公假','公差','其他'];
let book,data,cats,months,month='',sel=new Set(),view='month',pick=null,dm='',off=new Set(),showPct=true,tab='dash';
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
function btn(t,on,f,c){const b=el('button',t,c);b.type='button';if(on!=null)b.setAttribute('aria-pressed',on);b.onclick=f;return b}
const head=(t,a,left=[])=>{const r=t.insertRow();a.forEach((x,i)=>r.append(el('th',x,left.includes(i)?'l':'')))};
const mName=m=>(new Set(months.map(x=>x.slice(0,4))).size>1?m.slice(0,4)+' 年 ':'')+ +m.slice(5)+' 月';
const by=(ms,c)=>data.recs.filter(r=>(!ms||ms.includes(r.d.slice(0,7)))&&c.has(r.cat));

const timed=c=>KINDS.includes(c)||data.recs.some(r=>r.cat===c&&r.m!=null),mark=c=>!timed(c),of1=(l,c)=>share(l,c,timed(c));
function drawDash(){
  const all=data.dayList,L=dm?all.filter(x=>x.d.startsWith(dm)):all,per=dm?mName(dm):'全部月份',redo=f=>()=>{f();drawDash()};
  const kinds=KINDS.filter(k=>k!==GAP||all.some(x=>x.min[k])),items=cats.filter(c=>!isOT(c)),cols=[...kinds,...items].filter(c=>!off.has(c));
  const open=(k,c)=>()=>{pick=[k,c];drawDash();$('pd').scrollIntoView({block:'nearest'})},is=(k,c)=>pick&&pick[0]===k&&pick[1]===c?'on':'';
  $('dmr').replaceChildren(el('b','期間'),...['',...months].map(m=>btn(m?mName(m):'全部',dm===m,redo(()=>{dm=m;pick=null}))));
  $('tiles').replaceChildren(...['上班日',...kinds].map((k,i)=>{const s=i?of1(L,k):{txt:L.length+' 天'},b=btn('',null,i?open(dm,k):()=>{},'tile');
    b.append(el('span',k),el('strong',s.txt),el('small',i?s.pct:per));b.disabled=!i;return b}));
  const sw=(t,cs)=>[el('b',t),...cs.map(c=>btn(c,!off.has(c),redo(()=>{off.has(c)?off.delete(c):off.add(c);pick=null})))];
  $('sw').replaceChildren(el('b','顯示'),btn('全部顯示',null,redo(()=>off.clear())),btn('全部關閉',null,redo(()=>{off=new Set([...kinds,...items]);pick=null})),btn('顯示占比',showPct,redo(()=>{showPct=!showPct})));
  $('swK').replaceChildren(...sw('合計',kinds));$('swF').replaceChildren(...sw('刷卡',items.filter(mark)));$('swL').replaceChildren(...sw('假別',items.filter(c=>!mark(c))));
  $('swF').hidden=!items.some(mark);$('swL').hidden=items.every(mark);
  const bars=items.filter(c=>!off.has(c)).map(c=>[c,of1(L,c)]),top=Math.max(1,...bars.map(x=>x[1].m));
  const bar=([c,s])=>{const b=btn('',null,open(dm,c),'bar '+is(dm,c)),r=el('span',null,'track'),f=el('i');f.style.width=s.m/top*100+'%';r.append(f);b.title=`${per} ${c} ${s.txt}，占上班日 ${s.pct}`;
    b.append(el('span',c),r,el('span',s.txt),el('span',showPct?s.pct:'','mut'));return b};
  const grp=(t,f)=>{const g=bars.filter(x=>f(x[0]));return g.length?[el('h3',per+t),...g.map(bar)]:[]};
  $('bars').replaceChildren(...grp('刷卡註記（有幾天）',mark),...grp('各假別（時數換算成天）',timed));
  if(!bars.length)$('bars').append(el('p','請在上方打開要看的項目。','mut'));
  $('dmr').hidden=tab==='attend'&&view==='month';$('pv').replaceChildren(el('b','列表'),...[['month','依月份'],['week','依星期']].map(([k,t])=>btn(t,view===k,redo(()=>{view=k;pick=null}))));
  const W=view==='week',B=W?L:all,keys=W?[...'一二三四五六日'].filter(w=>B.some(x=>x.w===w)).map(w=>'w'+w):months,tot=W?dm:'';
  const of=k=>k[0]==='w'?L.filter(x=>x.w===k[1]):k?all.filter(x=>x.d.startsWith(k)):all,label=k=>k[0]==='w'?'星期'+k[1]:k?mName(k):'合計';
  const t=$('pt');t.replaceChildren();head(t,[W?'星期':'月份','上班日',...cols]);
  for(const k of [...keys,tot]){const last=k===tot,a=last?B:of(k),n=last?'合計':label(k),tr=t.insertRow();tr.append(el('td',n,'off'),el('td',a.length,'off'));
    for(const c of cols){const s=of1(a,c),b=btn(s.txt,null,open(k,c),is(k,c));if(showPct)b.append(el('small',s.pct));b.setAttribute('aria-label',`${n} ${c} ${s.txt}，占上班日 ${s.pct}`);tr.insertCell().append(b)}}
  $('pd').hidden=!pick;if(!pick)return;
  const c=pick[1],T=timed(c),a=of(pick[0]).filter(x=>has(x,c));$('pdT').textContent=`${pick[0]?label(pick[0])+(W&&dm&&pick[0][0]==='w'?`（${per}）`:''):'全部月份'} ${c}：${T?`${of1(a,c).txt}，分布在 `:''}${a.length} 天`;
  const q=$('pl');q.replaceChildren();if(!a.length)return;head(q,['日期','上班','下班',...(T?['小時']:[]),'原始紀錄'],[1,2,T?4:3]);
  for(const x of a){const tr=q.insertRow();[[`${x.d}（${x.w}）`],[x.i||'—','l'],[x.o||'—','l'],...(T?[[num(x.min[c]/60||0)]]:[]),[x.src,'l raw']].forEach(([v,c])=>tr.append(el('td',v,c)))}
}
function draw(){
  const Q=query($('q').value),ems=Q.mo?monthsOf(Q,months):month?[month]:null,isM=m=>m?ems&&ems.length===1&&ems[0]===m:!ems;
  const s=$('sum');s.replaceChildren();head(s,['月份',...cats]);
  for(const m of [...months,'']){const tr=s.insertRow();tr.insertCell().append(btn(m?mName(m):'合計',null,()=>go(m,new Set(cats)),isM(m)&&sel.size===cats.length?'on':''));
    for(const c of cats){const t=tally(by(m?[m]:null,new Set([c]))),b=btn(t.n?t.n+' 次':'0',null,()=>go(m,new Set([c])),isM(m)&&sel.size===1&&sel.has(c)?'on':'');
      if(t.timed){b.append(el('small',num(t.m/60)+' 小時'));if(!m&&days(t.m))b.append(el('small','= '+days(t.m)))}
      b.setAttribute('aria-label',`${m?mName(m):'全部月份'} ${c} ${t.n} 次`);tr.insertCell().append(b)}}
  $('ms').replaceChildren(el('b','月份'),...['',...months].map(m=>btn(m?mName(m):'全部',!!isM(m),()=>{month=m;if(Q.mo)$('q').value=Q.w.join(' ');draw()})));
  $('cs').replaceChildren(el('b','類別'),btn('全選',null,()=>{sel=new Set(cats);draw()}),btn('清除',null,()=>{sel.clear();draw()}),...cats.map(c=>btn(c,sel.has(c),()=>{sel.has(c)?sel.delete(c):sel.add(c);draw()})));
  const find=ms=>by(ms,sel).filter(r=>matches(r,Q.w,cats)),list=find(ems),t=tally(list),no=list.filter(r=>r.state);
  $('total').textContent=!sel.size?'請選擇類別':!list.length?'沒有符合的紀錄':describe(t)+(no.length?`（另有 ${no.length} 筆未計入：${[...new Set(no.map(r=>r.state))].join('、')}）`:'');
  const cl=cats.map(c=>[c,tally(list.filter(r=>r.cat===c))]).filter(x=>x[1].n);
  $('sub').textContent=cl.length>1?'各類別：'+cl.map(([c,x])=>`${c} ${x.n} 次${x.timed?`（${hd(x.m)}）`:''}`).join('、'):'';
  const bm=(ems||months).map(m=>tally(find([m]))).filter(x=>x.n);
  $('chk').textContent=bm.length>1?`各月相加：${bm.map(x=>x.n).join(' + ')} = ${bm.reduce((a,x)=>a+x.n,0)} 次${t.timed?`；${bm.map(x=>num(x.m/60)).join(' + ')} = ${num(bm.reduce((a,x)=>a+x.m,0)/60)} 小時`:''}`:'';
  const q=$('det');q.replaceChildren();if(!list.length)return;
  head(q,['日期','類別','時間','時數算式','累計次數','累計時數','原始紀錄'],[1,2,6]);let n=0,m=0;
  for(const r of list){if(!r.state){n++;m+=r.m||0}
    const tr=q.insertRow();if(r.state)tr.className='pend';
    [[`${r.d}（${r.w}）`],[r.cat,'l'],[r.time,'l'],[r.calc||'—'],[r.state?'未計入':n],[r.m==null||r.state?'—':num(m/60)],[r.src,'l raw']].forEach(([x,c])=>tr.append(el('td',x,c)))}
  const tr=q.insertRow();tr.className='sum';tr.append(el('td','合計'));const c=el('td',describe(t));c.colSpan=5;tr.append(c,el('td',''));
}
function go(m,c){$('q').value='';month=m;sel=c;draw();openTab('detail')}
const TABS={dash:'儀表板',attend:'上班日統計',sum:'每月總表',detail:'明細',ver:'核對原始檔'};
function openTab(k){
  $('tabs').replaceChildren(...Object.entries(TABS).map(([i,t])=>btn(t,i===k,()=>openTab(i))));
  document.querySelectorAll('[data-tab]').forEach(e=>e.hidden=!e.dataset.tab.split(' ').includes(k));
  $('dashT').textContent=TABS[k];tab=k;pick=null;drawDash();scrollTo(0,0);
}
function verify(){
  const v=$('ver');v.replaceChildren();head(v,['項目','原始檔','本頁筆數','結果']);const R=data.recs,W=data.raw,cnt=c=>R.filter(r=>c==='誤點'?r.m==null&&r.cat.endsWith(c):r.cat===c).length;
  for(const [k,a,b] of [...FLAGS.map(c=>[c,W[c],cnt(c)]).filter(x=>x[0]!=='誤點'||x[1]||x[2]),['假單（含加班、未核准）',W.假單,R.filter(r=>r.m!=null).length]]){
    const tr=v.insertRow();[k,a,b].forEach(x=>tr.append(el('td',x)));tr.append(el('td',a===b?'相符':'不符，請檢查',a===b?'':'warn'))}
  const notes=data.bad.map(x=>'無法解析，未計入：'+x);
  $('bad').replaceChildren(...notes.map(x=>el('p',x,'warn')));
}
function show(i){
  data=parse(book.sheets[i].rows);const rk=c=>{const n=ORDER.indexOf(c.endsWith('誤點')?'誤點':c);return n<0?99:n};
  cats=[...new Set(data.recs.map(r=>r.cat))].sort((a,b)=>rk(a)-rk(b));months=[...new Set([...data.recs,...data.dayList].map(r=>r.d.slice(0,7)))].sort();
  month=dm='';pick=null;off.clear();$('q').value='';sel=new Set(cats);$('app').hidden=false;$('src').textContent='目前資料：'+book.name;verify();drawDash();draw();openTab('dash');
}
function load(name,buf){
  const ok=readBook(buf,name).filter(s=>{const p=parse(s.rows);return p&&(p.recs.length||p.dayList.length)});
  if(!ok.length)throw Error('找不到需要的欄位或沒有可讀的資料，請對照「檔案格式說明」。');
  book={name,sheets:ok};const s=$('sheet');s.replaceChildren(...ok.map((x,i)=>new Option(x.name,i)));s.hidden=ok.length<2;$('msg').textContent='';$('fmt').open=false;show(0);
}
async function take(f){if(!f)return;try{load(f.name,await f.arrayBuffer())}catch(e){$('msg').textContent=`「${f.name}」匯入失敗：${e.message}${book?' 畫面仍是原本的資料。':''}`}}
$('file').onchange=e=>{take(e.target.files[0]);e.target.value=''};$('sheet').onchange=e=>show(+e.target.value);$('q').oninput=draw;
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')});
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');take(e.dataTransfer.files[0])});
if(window.PRELOAD)$('sample').hidden=true;
if(window.PRELOAD)load(PRELOAD.name,Uint8Array.from(atob(PRELOAD.b64),c=>c.charCodeAt(0)).buffer);else $('src').textContent='尚未匯入資料，請按「匯入檔案」或把檔案拖進來。';
