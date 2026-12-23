'use strict';
const $=i=>document.getElementById(i),ORDER=[...FLAGS,'事假','病假','生理假','身心調適','休假','補休','公假','公差','其他'];
let book,data,cats,months,month='',sel=new Set(),view='month',pick=null;
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
function btn(t,on,f,c){const b=el('button',t,c);b.type='button';if(on!=null)b.setAttribute('aria-pressed',on);b.onclick=f;return b}
const head=(t,a,left=[])=>{const r=t.insertRow();a.forEach((x,i)=>r.append(el('th',x,left.includes(i)?'l':'')))};
const mName=m=>(new Set(months.map(x=>x.slice(0,4))).size>1?m.slice(0,4)+' 年 ':'')+ +m.slice(5)+' 月';
const by=(ms,c)=>data.recs.filter(r=>(!ms||ms.includes(r.d.slice(0,7)))&&c.has(r.cat));

function drawAttend(){
  const L=data.dayList,all=attend(L),has=all.late>0;
  $('atT').textContent=`上班日 ${all.work} 天，出席 ${all.at} 天${has?`；其中誤點 ${all.late} 天，占出席 ${all.pct}`:''}`;
  $('pv').replaceChildren(el('b','檢視'),...[['month','依月份'],['week','依星期']].map(([k,t])=>btn(t,view===k,()=>{view=k;pick=null;drawAttend()})));
  const ks=['出席','整天請假','公假公差','無刷卡無假單'].filter(k=>k==='出席'||L.some(x=>x.k===k)),cols=has?[...ks,'誤點']:ks,is=(x,c)=>c==='誤點'?x.late:x.k===c;
  const keys=view==='month'?months:[...'一二三四五六日'].filter(w=>L.some(x=>x.w===w)),of=k=>k===''?L:L.filter(x=>view==='month'?x.d.startsWith(k):x.w===k),label=k=>k===''?'合計':view==='month'?mName(k):'星期'+k;
  const t=$('pt');t.replaceChildren();head(t,[view==='month'?'月份':'星期','上班日',...cols,...(has?['誤點占出席']:[])]);
  for(const k of [...keys,'']){const a=of(k),r=attend(a),tr=t.insertRow();tr.append(el('td',label(k),'off'),el('td',r.work,'off'));
    for(const c of cols){const n=a.filter(x=>is(x,c)).length,b=btn(n,null,()=>{pick=[k,c];drawAttend();$('pd').scrollIntoView({block:'nearest'})},pick&&pick[0]===k&&pick[1]===c?'on':'');b.setAttribute('aria-label',`${label(k)} ${c} ${n} 天`);tr.insertCell().append(b)}
    if(has)tr.append(el('td',r.pct,'off'))}
  $('pd').hidden=!pick;if(!pick)return;
  const a=of(pick[0]).filter(x=>is(x,pick[1]));$('pdT').textContent=`${pick[0]?label(pick[0])+' ':''}${pick[1]}：${a.length} 天`;
  const q=$('pl');q.replaceChildren();if(!a.length)return;head(q,['日期','上班','下班','原始紀錄'],[1,2,3]);
  for(const x of a){const tr=q.insertRow();[[`${x.d}（${x.w}）`],[x.i||'—','l'],[x.o||'—','l'],[x.src,'l raw']].forEach(([v,c])=>tr.append(el('td',v,c)))}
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
function go(m,c){$('q').value='';month=m;sel=c;draw();$('detail').scrollIntoView({block:'start'})}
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
  month='';pick=null;$('q').value='';sel=new Set(cats);$('app').hidden=false;$('src').textContent='目前資料：'+book.name;verify();drawAttend();draw();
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
