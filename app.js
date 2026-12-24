'use strict';
const $=i=>document.getElementById(i),ORDER=[...FLAGS,'事假','病假','生理假','身心調適','休假','補休','公假','公差','其他'];
let book,data,cats,months,dm='',off=new Set(),showPct=true,view='month',tab='dash';   // 儀表板與總表
let month='',wd='',sel=new Set(),every=false;                                           // 刷卡明細的篩選
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
function btn(t,on,f,c){const b=el('button',t,c);b.type='button';if(on!=null)b.setAttribute('aria-pressed',on);b.onclick=f;return b}
const head=(t,a,left=[])=>{const r=t.insertRow();a.forEach((x,i)=>r.append(el('th',x,left.includes(i)?'l':'')))};
const mName=m=>(new Set(months.map(x=>x.slice(0,4))).size>1?m.slice(0,4)+' 年 ':'')+ +m.slice(5)+' 月';
const type=c=>typeOf(data.recs,c),of1=(l,c)=>{if(rated(c)){const r=rate(l,c);return{n:r.n,m:0,txt:`${r.n} 次`,times:''}}if(c===ALLDAY){const n=l.filter(x=>x.allday).length*PER;return{n,m:0,txt:n+' 次',times:''}}return share(l,c,type(c))},isMark=c=>['mark','day'].includes(type(c));
const inM=m=>m?data.all.filter(x=>x.d.startsWith(m)):data.all,hasGap=()=>data.dayList.some(x=>x.min[GAP]),hasAll=()=>data.all.some(x=>x.allday);
const kindsOf=()=>[PUNCH,...(hasAll()?[ALLDAY]:[]),LEAVE,...(hasGap()?[GAP]:[])];

function drawDash(){
  const L=inM(dm),per=dm?mName(dm):'全部月份',redo=f=>()=>{f();drawDash()},W=view==='week',isMonth=tab==='month';
  const kinds=kindsOf(),leaves=cats.filter(c=>type(c)==='leave'),ots=cats.filter(c=>type(c)==='ot'),marks=cats.filter(isMark),rm=[...cats.filter(c=>c===FORGET),...cats.filter(isDelay)],cols=[...rm,...kinds.filter(k=>k===ALLDAY),...marks.filter(c=>!rated(c)),LEAVE,...leaves,...kinds.filter(k=>k===GAP),...ots];
  $('dmr').hidden=isMonth&&!W;
  $('dmr').replaceChildren(el('b','期間'),...['',...months].map(m=>btn(m?mName(m):'全部',dm===m,redo(()=>{dm=m}))));
  const T=[PUNCH,...rm,...kinds.slice(1)].map(k=>{if(rated(k)){const r=rate(L,k);return[k,k,`${r.n} 次`,`÷ ${r.of} ${r.base} 次＝${r.pct}`]}
    const s=of1(L,k);return[k,k,s.txt,k===PUNCH?`應刷 ${s.n*PER} 次（每天 2 次）`:k===ALLDAY?'整天沒刷，已算在忘刷卡':per]});
  $('tiles').replaceChildren(...T.map(([k,t,big,small])=>{const b=btn('',null,()=>go(dm,'',[k]),'tile');b.append(el('span',t),el('strong',big),el('small',small));return b}));
  const sw=(t,cs)=>[el('b',t),...cs.map(c=>btn(c,!off.has(c),redo(()=>{off.has(c)?off.delete(c):off.add(c)})))];
  $('sw').replaceChildren(el('b','顯示'),btn('全部顯示',null,redo(()=>off.clear())),btn('全部關閉',null,redo(()=>{off=new Set(cols)})),...(isMonth&&rm.length?[btn('顯示占比',showPct,redo(()=>{showPct=!showPct}))]:[]));
  for(const [id,t,cs,hide] of [['swK','合計',kinds.filter(k=>k!==PUNCH),!isMonth],['swL','假別',leaves],['swO','加班',ots,!isMonth],['swF','刷卡',marks]]){$(id).replaceChildren(...sw(t,cs));$(id).hidden=hide||!cs.length}
  const grp=(t,cs)=>{const g=cs.filter(c=>!off.has(c)).map(c=>[c,of1(L,c)]),v=s=>type(cs[0])==='leave'?s.m:s.n,top=Math.max(1,...g.map(x=>v(x[1])));
    return g.length?[el('h3',per+t),...g.map(([c,s])=>{const b=btn('',null,()=>go(dm,'',[c]),'bar'),r=el('span',null,'track'),f=el('i');f.style.width=v(s)/top*100+'%';r.append(f);
      b.title=`${per} ${c} ${s.txt}${s.times?`，${s.times}`:''}`;b.append(el('span',c),r,el('span',s.txt));return b})]:[]};
  $('bars').replaceChildren(...grp('刷卡註記（次數）',marks.filter(c=>type(c)==='mark')),...grp('系統異常（天數）',marks.filter(c=>type(c)==='day')),...grp('各假別（時數換算成天）',leaves));
  if(![...marks,...leaves].some(c=>!off.has(c)))$('bars').append(el('p',cats.length?'請在上方打開要看的項目。':'這份資料沒有刷卡註記或假單。','mut'));
  if(!isMonth)return;
  $('pv').replaceChildren(el('b','列表'),...[['month','依月份'],['week','依星期']].map(([k,t])=>btn(t,view===k,redo(()=>{view=k}))));
  const base=W?L:data.all,rows=W?[...'一二三四五六日'].filter(w=>base.some(x=>x.w===w)).map(w=>['星期'+w,base.filter(x=>x.w===w),dm,w]):months.map(m=>[mName(m),inM(m),m,'']);
  const t=$('pt'),show=cols.filter(c=>!off.has(c));t.replaceChildren();
  const names=show.flatMap(c=>rated(c)?[...(c===FORGET?['應刷次數']:[]),c,...(showPct?[c===FORGET?'占應刷次數':'占應刷上班卡']:[])]:[c]);head(t,[W?'星期':'月份',PUNCH,...names]);
  for(const [n,l,m,w] of [...rows,['合計',base,W?dm:'','']]){const tr=t.insertRow();tr.append(el('td',n,'off'));
    const cell=(txt,small,label,cs)=>{const b=btn(txt,null,()=>go(m,w,cs));if(small)b.append(el('small',small));b.setAttribute('aria-label',`${n} ${label} ${txt}${small?'，'+small:''}`);tr.insertCell().append(b)};
    cell(of1(l,PUNCH).txt,'',PUNCH,[PUNCH]);
    for(const c of show){
      if(rated(c)){const r=rate(l,c);if(c===FORGET)tr.append(el('td',r.base+' 次','off'));cell(r.n?r.n+' 次':'0','',c,[c]);if(showPct)tr.append(el('td',r.pct,'off pct'));continue}
      const s=of1(l,c),z=!s.n;cell(z?'0':s.txt,z?'':s.times,c,[c])}}
}
// 從數字跳到刷卡明細；cs 空的代表看全部日子
function go(m,w,cs){$('q').value='';month=m;wd=w;sel=new Set(cs);every=!cs.length;openTab('detail')}
const lines=(td,a)=>{a.forEach(([x,c])=>td.append(el('div',x,c)));if(!a.length)td.textContent='';return td};
function draw(){
  const Q=query($('q').value),{cs,rest}=splitWords(Q.w,cats),ems=Q.mo?monthsOf(Q,months):month?[month]:null,isM=m=>m?ems&&ems.length===1&&ems[0]===m:!ems;
  const eff=cs.size?cs:sel,words=ws=>{$('q').value=ws.join(' ')},monthTxt=Q.mo?`${Q.yr?Q.yr+'年':''}${Q.mo}月`:'';
  $('ms').replaceChildren(el('b','月份'),...['',...months].map(m=>btn(m?mName(m):'全部',!!isM(m),()=>{month=m;if(Q.mo)words(Q.w);draw()})));
  if(wd)$('ms').append(btn(`只看星期${wd}，按此取消`,null,()=>{wd='';draw()}));
  const drop=()=>words([monthTxt,...rest].filter(Boolean)),scope=v=>()=>{sel=new Set();every=v;drop();draw()};
  $('sc').replaceChildren(el('b','日子'),btn('有狀況的日子',!eff.size&&!rest.length&&!every,scope(false)),btn('顯示全部',!eff.size&&(every||!!rest.length),scope(true)));
  $('cs').replaceChildren(el('b','項目'),...[...kindsOf(),...cats].map(c=>btn(c,eff.has(c),()=>{const s=new Set(eff);s.has(c)?s.delete(c):s.add(c);sel=s;every=false;drop();draw()})));
  const pool=data.all.filter(x=>(!ems||ems.includes(x.d.slice(0,7)))&&(!wd||x.w===wd)),found=pool.filter(x=>matches(x,rest));
  const list=found.filter(x=>eff.size?[...eff].some(c=>has(x,c)):every||rest.length||issue(x)),say=c=>{if(rated(c)&&!rest.length){const r=rate(found,c);return `${c} ${r.n} 次 ÷ ${r.of} ${r.base} 次＝${r.pct}`}const s=of1(found,c);return `${c} ${s.txt}${s.times?`（${s.times}）`:''}`};
  const no=found.flatMap(x=>x.recs).filter(r=>(r.state||r.off)&&(!eff.size||eff.has(r.cat)||(eff.has(LEAVE)&&r.m!=null&&!r.cat.includes('加班'))));
  $('total').textContent=eff.size?[...eff].map(say).join('；'):[PUNCH,...cats.filter(rated),...kindsOf().slice(1)].map(say).join('；');
  $('sub').textContent=(eff.size?'':cats.filter(c=>!rated(c)).map(c=>[c,of1(found,c)]).filter(x=>x[1].n).map(x=>say(x[0])).join('、'));
  const one=eff.size===1?[...eff][0]:'',ty=one&&type(one),bm=one?(ems||months).map(m=>of1(found.filter(x=>x.d.startsWith(m)),one)).filter(s=>s.n):[];
  const plus=(f,u)=>`${bm.map(f).map(num).join(' + ')} = ${num(bm.reduce((a,s)=>a+f(s),0))} ${u}`;
  $('chk').textContent=[`列出 ${list.length} 天`,no.length?`其中 ${no.length} 筆假單未計入（${[...new Set(no.map(r=>r.state||'非上班日'))].join('、')}）`:'',
    bm.length>1?'各月相加：'+[['kind','punch'].includes(ty)?ty==='punch'?plus(s=>s.n,'天'):'':plus(s=>s.n,ty==='day'?'天':'次'),['kind','leave','ot'].includes(ty)?plus(s=>s.m/60,'小時'):''].filter(Boolean).join('；'):''].filter(Boolean).join('。');
  const q=$('det');q.replaceChildren();if(!list.length){q.insertRow().append(el('td','沒有符合的日子'));return}
  head(q,['日期','上班','下班','刷卡註記','請假／加班','原始紀錄'],[1,2,3,4,5]);
  for(const x of list){const tr=q.insertRow(),cls=r=>eff.has(r.cat)||(eff.has(ALLDAY)&&r.cat===FORGET)?'hit':'',mk=new Map();
    for(const r of x.recs.filter(r=>r.m==null)){const k=r.cat==='系統異常'?'系統異常':r.time;mk.set(k,mk.get(k)||cls(r))}
    if(x.full)mk.set('整天請假，不算應刷','warn');
    if(x.allday)mk.set('整天沒刷，都用忘刷登載',eff.has(ALLDAY)?'hit':'warn');
    if(x.min[GAP]>0)mk.set(`${GAP} ${num(x.min[GAP]/60)} 小時`,'warn');
    tr.append(el('td',`${x.d}（${x.w}）${x.work?'':'非上班日'}`),el('td',x.i||'—','l'),el('td',x.o||'—','l'),lines(el('td',null,'l note'),[...mk]),
      lines(el('td',null,'l note'),x.recs.filter(r=>r.m!=null).map(r=>[`${r.cat} ${r.time}（${r.calc} 小時）${r.state||r.off?`　${r.state||'非上班日'}，未計入`:''}`,r.state||r.off?'mut':cls(r)])),el('td',x.src,'l raw'))}
}
const TABS={dash:'儀表板',month:'每月出勤總表',detail:'刷卡明細',ver:'核對原始檔'};
function openTab(k){
  $('tabs').replaceChildren(...Object.entries(TABS).map(([i,t])=>btn(t,i===k,()=>openTab(i))));
  document.querySelectorAll('[data-tab]').forEach(e=>e.hidden=!e.dataset.tab.split(' ').includes(k));
  tab=k;if(k==='detail')draw();else if(k!=='ver'){$('dashT').textContent=TABS[k];drawDash()}scrollTo(0,0);
}
function verify(){
  const v=$('ver');v.replaceChildren();head(v,['項目','原始檔','本頁筆數','結果']);const R=data.recs,W=data.raw,cnt=c=>R.filter(r=>c==='誤點'?r.m==null&&r.cat.endsWith(c):r.cat===c).length;
  for(const [k,a,b] of [...FLAGS.map(c=>[c,W[c],cnt(c)]).filter(x=>x[0]!=='誤點'||x[1]||x[2]),['假單（含加班、未核准）',W.假單,R.filter(r=>r.m!=null).length]]){
    const tr=v.insertRow();[k,a,b].forEach(x=>tr.append(el('td',x)));tr.append(el('td',a===b?'相符':'不符，請檢查',a===b?'':'warn'))}
  const notes=[...data.bad.map(x=>'無法解析，未計入：'+x),...R.filter(r=>r.off).map(r=>`非上班日的假單，未計入：${r.d}　${r.src}`)];
  const D=data.dayList;$('due').textContent=`應出勤日 ${D.length} 天＝`+KINDS.map(k=>`${k} ${share(D,k,'kind').txt}`).join('＋')+'。每個應出勤日 8 小時，先扣請假，其餘算刷卡到班，所以三項相加必須等於應出勤日。';
  $('bad').replaceChildren(...notes.map(x=>el('p',x,'warn')));
}
function show(i){
  data=parse(book.sheets[i].rows);const rk=c=>{const n=ORDER.indexOf(c.endsWith('誤點')?'誤點':c);return n<0?99:n};
  cats=[...new Set(data.recs.map(r=>r.cat))].sort((a,b)=>rk(a)-rk(b));months=[...new Set(data.all.map(r=>r.d.slice(0,7)))].sort();
  month=dm=wd='';every=false;off.clear();$('q').value='';sel=new Set();$('app').hidden=false;$('src').textContent='目前資料：'+book.name;verify();openTab('dash');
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
