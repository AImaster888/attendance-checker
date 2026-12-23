// node test.js；全部使用虛構資料
const fs=require('fs'),assert=require('assert');global.XLSX=require('./lib/xlsx.full.min.js');
const C=require('./core.js'),H=['日期','上班卡','下班卡','上下班狀況','刷卡紀錄','差假狀況'];
const P=(...r)=>C.parse([H,...r]),L=(d,s)=>[d+' （一）','00:00','00:00','正常','',s],K=(d,i,p,l='')=>[d+' （一）',i,'18:00','正常',p,l];
// 1 跨日假單超出上班時間：不得為負、不得超過 8 小時
let r=P(L('2027-01-06','公差 （2027-01-06 18:00 —2027-01-07 17:30）[已批核].'),L('2027-01-07','公差 （2027-01-06 18:00 —2027-01-07 19:00）[已批核].')).recs;
assert.deepEqual(r.map(x=>x.m),[0,480]);
// 2 未核准不計入
for(const [s,e] of [['已銷假','無效'],['駁回','無效'],['批核中','批核中'],['已批核',''],['已核算',''],['其他字樣','狀態不明']])
  assert.equal(P(L('2027-01-06',`事假 （2027-01-06 13:30 —2027-01-06 17:30）[${s}].`)).recs[0].state,e,s);
// 3 分鐘累加不受浮點影響
assert.equal(C.hd(480+420+60),'16 小時 = 2 天');
// 4 跨年度月份搜尋
const ms=['2026-11','2027-01','2027-11'];
assert.deepEqual(C.monthsOf(C.query('11月 病假'),ms),['2026-11','2027-11']);assert.deepEqual(C.monthsOf(C.query('2027年十一月'),ms),['2027-11']);assert.deepEqual(C.monthsOf(C.query('1月'),ms),['2027-01']);
// 5 註記寫法
const cats=p=>P(K('2027-01-06','09:00',p)).recs.map(x=>x.cat);
assert.deepEqual(cats('刷卡：0900(甲誤點15分)、0915'),['甲誤點']);assert.deepEqual(cats('刷卡：0900(甲誤點、忘刷上班卡)'),['甲誤點','忘刷卡']);
// 一格兩張假單；同日兩列不重複計刷卡註記
assert.equal(P(L('2027-01-06','事假 （2027-01-06 08:30 —2027-01-06 09:30）[已批核]. 病假 （2027-01-06 09:30 —2027-01-06 10:30）[已批核].')).recs.length,2);
const two='刷卡：0900(甲誤點)、0913';r=P(K('2027-01-06','09:00',two,'事假 （2027-01-06 13:30 —2027-01-06 14:30）[已批核].'),K('2027-01-06','09:00',two,'其他 （2027-01-06 14:30 —2027-01-06 17:30）[已批核].'));
assert.equal(r.recs.filter(x=>x.cat==='甲誤點').length,1);assert.equal(r.dayList.length,1);
r=P(K('2027-01-06','09:00','刷卡：0900(甲誤點)、0913'),K('2027-01-07','13:20','刷卡：1320','事假 （2027-01-07 08:30 —2027-01-07 12:30）[已批核].'),L('2027-01-08','病假 （2027-01-08 08:30 —2027-01-08 17:30）[已批核].'));assert.deepEqual([C.WORK,C.LEAVE,C.GAP,'事假','病假'].map(c=>C.share(r.dayList,c,true).m),[720,720,0,240,480]);assert.equal(C.share(r.dayList,C.WORK,true).txt,'1 天 4 小時');assert.deepEqual(['甲誤點','忘刷卡'].map(c=>C.share(r.dayList,c).n),[1,0]);assert.equal(C.share(r.dayList,'甲誤點').pct,'33.3%');
// 沒刷卡：沒假單、假單未核准、只請半天，都要列為無刷卡無假單
r=P(L('2027-01-06',''),L('2027-01-07','事假 （2027-01-07 08:30 —2027-01-07 17:30）[批核中].'),L('2027-01-08','事假 （2027-01-08 08:30 —2027-01-08 12:30）[已批核].'));assert.deepEqual(r.dayList.map(x=>x.min[C.GAP]),[480,480,240]);assert.deepEqual([0,60,480,540].map(C.dh),['0 天','1 小時','1 天','1 天 1 小時']);
// 狀況空白（放假、颱風假、假日自行刷卡）不算上班日，也不影響刷卡註記
r=P(['2027-01-06 （三）'],['2027-01-09 （六）','','','','刷卡：0922、1717'],K('2027-01-07','08:50','刷卡：0850'));assert.deepEqual(r.dayList.map(x=>x.d),['2027-01-07']);
// Excel 的日期、時間儲存格（不是文字）
for(const bookType of ['xlsx','biff8']){
  const ws=XLSX.utils.aoa_to_sheet([H,[{t:'n',v:46391,z:'m/d/yy'},{t:'n',v:.365,z:'h:mm'},{t:'n',v:.75,z:'h:mm'},'正常','刷卡：0846、1800','']]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'a');
  const d=C.parse(C.readBook(new Uint8Array(XLSX.write(wb,{type:'buffer',bookType})).buffer,'a.'+bookType)[0].rows).dayList;assert.equal(d.length,1,bookType);assert.equal(d[0].d,'2027-01-04',bookType);assert.equal(d[0].min[C.WORK],480,bookType);
}
// 網頁說明上的格式範例必須真的讀得到
const fmt=[...fs.readFileSync(__dirname+'/index.html','utf8').matchAll(/<tr><td>(.*?)<\/td>.*?<td>([^<]*)<\/td><\/tr>/g)].map(m=>[m[1],m[2]]);
r=C.parse([fmt.map(x=>x[0]),fmt.map(x=>x[1].replace('2027-01-05 （二）','2027-01-06 （三）'))]);assert.deepEqual(r.recs.map(x=>x.cat),['忘刷卡','事假']);assert.equal(r.bad.length,0);
// 範例檔
const s=C.parse(C.readBook(fs.readFileSync(__dirname+'/sample.csv'),'sample.csv')[0].rows);
assert.equal(s.dayList.length,6);assert.deepEqual(C.KINDS.map(k=>C.share(s.dayList,k,true).txt),['2 天 5.5 小時','3 天 2.5 小時','0 天']);assert.equal(C.share(s.dayList,'忘刷卡').n,1);assert.equal(C.KINDS.reduce((a,k)=>a+C.share(s.dayList,k,true).m,0),6*480);assert.equal(s.bad.length,0);
console.log('測試全部通過');
