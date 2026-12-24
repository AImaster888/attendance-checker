'use strict';
// 計算邏輯（不碰畫面）。時數一律用整數分鐘累加。
const FLAGS=['誤點','忘刷卡','系統異常'],DAY=480;
const mn=t=>{const [h,m]=t.split(':');return +h*60+ +m};
const num=h=>String(+h.toFixed(2));
const days=m=>m<DAY?'':`${Math.floor(m/DAY)} 天${m%DAY?` ${num(m%DAY/60)} 小時`:''}`;
const dh=m=>[m>=DAY||!m?`${Math.floor(m/DAY)} 天`:'',m%DAY?`${num(m%DAY/60)} 小時`:''].filter(Boolean).join(' ');
const hd=m=>`${num(m/60)} 小時${days(m)?` = ${days(m)}`:''}`;
const isOT=c=>c.includes('加班');
const stateOf=s=>/駁回|退|銷|撤|不准|不同意|作廢|未核|未批/.test(s)?'無效':/批核中|審核中|簽核中/.test(s)?'批核中':/已批核|已核|核准/.test(s)?'':'狀態不明';

const WORK='刷卡到班',LEAVE='請假合計',GAP='無刷卡無假單',KINDS=[WORK,LEAVE,GAP];
// 打卡日：當天有刷卡或忘刷登載就算，請半天但有來也算；請滿 8 小時的日子不算，就算有刷卡紀錄也一樣
const PUNCH='打卡日',FORGET='忘刷卡',ALLDAY='上下班都忘刷',isDelay=c=>c.endsWith('誤點');

function readBook(buf,name){
  let wb;
  if(/\.csv$/i.test(name)){
    let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){s=new TextDecoder('big5').decode(buf)}
    wb=XLSX.read(s,{type:'string',raw:true});
  }else wb=XLSX.read(new Uint8Array(buf),{type:'array',cellNF:true});
  // 日期儲存格統一成 yyyy-mm-dd（時間儲存格小於 1，不受影響）
  for(const s of Object.values(wb.Sheets))for(const k in s){const c=s[k];if(k[0]!=='!'&&c.t==='n'&&c.v>=1&&c.z&&XLSX.SSF.is_date(c.z))c.w=XLSX.SSF.format('yyyy-mm-dd',c.v)}
  return wb.SheetNames.map(n=>({name:n,rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''}).map(r=>r.map(c=>String(c).trim()))}));
}

function parse(rows){
  const hi=rows.findIndex(r=>['日期','刷卡紀錄','差假狀況'].every(k=>r.includes(k)));
  if(hi<0)return null;
  const h=rows[hi],get=(r,k)=>r[h.indexOf(k)]||'',by=new Map(),recs=[],all=[],bad=[],raw={誤點:0,忘刷卡:0,系統異常:0,假單:0};
  for(const r of rows.slice(hi+1)){
    const m=/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(get(r,'日期'));if(!m)continue;
    const d=`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
    if(!by.has(d))by.set(d,{d,w:'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()],i:'',o:'',p:new Set(),l:[],bad:false,work:false});
    const x=by.get(d),p=get(r,'刷卡紀錄'),l=get(r,'差假狀況');
    x.i=x.i||get(r,'上班卡');x.o=x.o||get(r,'下班卡');if(p)x.p.add(p);if(l)x.l.push(l);
    const st=get(r,'上下班狀況');if(st)x.work=true;if(st.includes('異常'))x.bad=true;
  }
  for(const x of [...by.values()].sort((a,b)=>a.d<b.d?-1:1)){
    const {d,w}=x,p=[...x.p].join('；'),add=(cat,time,calc,m,src,state='')=>recs.push({d,w,cat,time,calc,m,src,state});
    raw.誤點+=p.split('誤點').length-1;raw.忘刷卡+=p.split('忘刷').length-1;if(x.bad)raw.系統異常++;
    for(const t of new Set([...p.matchAll(/\d{4}\s*[(（][^)）]*[)）]/g)].map(q=>q[0]))){
      const q=/(\d\d)(\d\d)\s*[(（]([^)）]*)/.exec(t),s=`${q[3]}，登記 ${q[1]}:${q[2]}`;let hit=false;
      const dl=/[^\s、，,\d]*誤點/.exec(q[3]);if(dl){add(dl[0],s,'',null,p);hit=true}
      if(q[3].includes('忘刷')){add('忘刷卡',s,'',null,p);hit=true}
      if(!hit)add(q[3]||'其他註記',s,'',null,p);
    }
    if(x.bad)add('系統異常',`${x.i}–${x.o}`,'',null,[p,...x.l].join('；'));
    const lv={};
    for(const l of x.l){
      raw.假單+=(l.match(/[[［][^\]］]*[\]］]/g)||[]).length||1;
      const re=/([^\s（(\]］.。、；;/]+)\s*[（(]\s*(\d{4}-\d\d-\d\d)\s+(\d\d?:\d\d)\s*[—–\-~～]+\s*(\d{4}-\d\d-\d\d)\s+(\d\d?:\d\d)\s*[）)]\s*[[［]([^\]］]*)[\]］]/g;
      for(const k of l.matchAll(re)){
        const [,cat,sd,st,ed,et,status]=k;
        if(d<sd||d>ed){bad.push(`${d}　${k[0]}（日期不在假單期間內）`);continue}
        const clip=v=>Math.max(510,Math.min(1050,v));let a,b;
        if(sd===ed){a=mn(st);b=mn(et)}
        else if(isOT(cat)){a=d===sd?mn(st):0;b=d===ed?mn(et):1440}
        else{a=clip(d===sd?mn(st):510);b=clip(d===ed?mn(et):1050)}
        const n=isOT(cat)?0:Math.max(0,Math.min(b,810)-Math.max(a,750)),m=b-a-n;
        if(b<a){bad.push(`${d}　${k[0]}（結束早於開始）`);continue}
        const f=v=>`${String(Math.floor(v/60)).padStart(2,'0')}:${String(v%60).padStart(2,'0')}`,state=stateOf(status);
        add(cat,`${f(a)}–${f(b)}`,n?`${num((b-a)/60)} − 午休 ${num(n/60)} = ${num(m/60)}`:num(m/60),m,k[0],state);
        if(!isOT(cat)&&!state)lv[cat]=(lv[cat]||0)+m;
      }
      const rest=l.replace(re,'').replace(/[\s.。、；;/]/g,'');if(rest)bad.push(`${d}　${l}`);
    }
    const mine=recs.filter(r=>r.d===d);for(const r of mine)r.off=r.m!=null&&!isOT(r.cat)&&!r.state&&!x.work;
    // 每個上班日 8 小時＝刷卡到班＋請假（不分假別）；沒刷卡又沒請滿的部分另列。放假、颱風假「上下班狀況」是空白，不算上班日
    const worked=/\d{4}/.test(p),off=Object.values(lv).reduce((a,b)=>a+b,0),rest=Math.max(0,DAY-off);
    if(!x.work&&!p&&!x.l.length)continue;
    const full=x.work&&off>=DAY;
    // 上下班都忘刷：所有刷卡時間都是忘刷登載，沒有一次正常刷卡
    const allday=mine.filter(r=>r.cat===FORGET).length>=2&&!/\d{4}/.test(p.replace(/\d{4}\s*[(（][^)）]*忘刷[^)）]*[)）]/g,'').replace(/[(（][^)）]*[)）]/g,''));
    const t=v=>worked&&!/^0?0:00/.test(v)?v:'';
    all.push({d,w,work:x.work,punch:worked&&!full,full:worked&&full,allday:allday&&!full,min:x.work?{...lv,[WORK]:worked?rest:0,[LEAVE]:off,[GAP]:worked?0:rest}:{},recs:mine,i:t(x.i),o:t(x.o),src:[p,...x.l].filter(Boolean).join('；')});
  }
  // 註記和假別同名時分開，避免次數混在一起
  const lc=new Set(recs.filter(r=>r.m!=null).map(r=>r.cat));for(const r of recs)if(r.m==null&&lc.has(r.cat))r.cat+='（註記）';
  return{recs,all,dayList:all.filter(x=>x.work),bad,raw};
}
// 類型：punch 打卡日、kind 應出勤日分配、leave 假別、ot 加班、day 系統異常（一天最多一筆）、mark 刷卡註記
const typeOf=(recs,c)=>c===PUNCH?'punch':c===ALLDAY?'mark':KINDS.includes(c)?'kind':c==='系統異常'?'day':recs.some(r=>r.cat===c&&r.m!=null)?(isOT(c)?'ot':'leave'):'mark';
// list 是每日資料（含非上班日）。到班與假別用時數換算成天，KINDS 三項相加必等於應出勤日；刷卡註記只算次數，占比另見 rate
function share(list,c,type){
  const base=list.filter(x=>x.punch).length,hit=r=>!r.state&&r.cat===c;
  if(type==='punch')return{n:base,m:base*DAY,txt:`${base} 天`,times:''};
  const L=type==='kind'||type==='leave'?list.filter(x=>x.work):list;
  const rs=L.flatMap(x=>x.recs.filter(hit)),n=type==='kind'?L.filter(x=>x.min[c]>0).length:rs.length;
  const m=type==='ot'?rs.reduce((a,r)=>a+r.m,0):type==='day'?n*DAY:L.reduce((a,x)=>a+(x.min[c]||0),0);
  return{n,m,txt:type==='mark'?`${n} 次`:type==='day'?`${n} 天`:type==='ot'?`${num(m/60)} 小時`:dh(m),times:type==='leave'||type==='ot'?`${n} 次`:'',
  };
}
// 忘刷由本人在系統登載實際時間，要算次數，不換算小時或天。補登只用在出差、請假，會是差假狀況裡的假單，跟刷卡無關。占比一律次數比次數：
// 忘刷次數 ÷ 應刷次數（打卡日 × 2，多刷也只算 2 次）；誤點次數 ÷ 應刷上班卡次數（打卡日 × 1，誤點有刷卡、只影響上班那次）
const PER=2,rated=c=>c===FORGET||isDelay(c);
function rate(list,c){
  const P=list.filter(x=>x.punch),per=c===FORGET?PER:1,base=P.length*per;
  const n=P.reduce((a,x)=>a+Math.min(per,x.recs.filter(r=>r.m==null&&r.cat===c).length),0);
  return{n,base,of:c===FORGET?'應刷':'應刷上班卡',pct:base?(n/base*100).toFixed(1)+'%':'—'};
}
// 這一天有沒有這一項（含未核准的假單，明細要列出來）
const has=(x,c)=>c===PUNCH?x.punch:c===ALLDAY?x.allday:x.min[c]>0||x.recs.some(r=>r.cat===c);
const issue=x=>x.recs.length>0||x.min[GAP]>0;
const ZH={一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10,十一:11,十二:12};
function query(s){
  let mo=0,yr=0;
  s=s.replace(/(?:(\d{4})\s*年\s*)?(\d{1,2}|十[一二]?|[一二三四五六七八九])\s*月份?/g,(_,y,x)=>{mo=ZH[x]||+x;yr=+y||0;return ' '});
  return{mo,yr,w:s.split(/[\s、，,]+/).filter(Boolean)};
}
const monthsOf=(Q,months)=>months.filter(m=>+m.slice(5)===Q.mo&&(!Q.yr||+m.slice(0,4)===Q.yr));
// 搜尋字是類別名稱就當成選類別，其餘比對日期、星期與原始紀錄
function splitWords(words,cats){
  const pick=w=>[...cats.filter(c=>c.includes(w)),...[PUNCH,ALLDAY,LEAVE,GAP].filter(k=>k===w||(w==='請假'&&k===LEAVE))],cs=new Set(),rest=[];
  for(const w of words){const p=pick(w);if(p.length)p.forEach(c=>cs.add(c));else rest.push(w)}
  return{cs,rest};
}
const matches=(x,words)=>words.every(w=>`${x.d} ${x.d.slice(5).replace('-','/')} ${+x.d.slice(5,7)}/${+x.d.slice(8)} 星期${x.w} ${x.i} ${x.o} ${x.src}`.includes(w));
if(typeof module!=='undefined')module.exports={readBook,parse,KINDS,WORK,LEAVE,GAP,PUNCH,FORGET,ALLDAY,isDelay,rated,typeOf,share,rate,has,issue,query,monthsOf,splitWords,matches,hd,dh};
