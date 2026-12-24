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
r=P(K('2027-01-06','09:00','刷卡：0900(甲誤點)、0913'),K('2027-01-07','13:20','刷卡：1320','事假 （2027-01-07 08:30 —2027-01-07 12:30）[已批核].'),L('2027-01-08','病假 （2027-01-08 08:30 —2027-01-08 17:30）[已批核].'));assert.deepEqual([C.WORK,C.LEAVE,C.GAP,'事假','病假'].map(c=>C.share(r.all,c,C.typeOf(r.recs,c)).m),[720,720,0,240,480]);assert.equal(C.share(r.all,C.WORK,'kind').txt,'1 天 4 小時');assert.deepEqual(['甲誤點','忘刷卡'].map(c=>C.share(r.all,c,'mark').n),[1,0]);assert.equal(C.share(r.all,'甲誤點','mark').txt,'1 次');assert.equal(C.rate(r.all,'甲誤點').pct,'50.0%');assert.equal(C.share(r.all,C.PUNCH,'punch').n,2);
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
assert.equal(s.dayList.length,6);assert.deepEqual(C.KINDS.map(k=>C.share(s.all,k,'kind').txt),['2 天 5.5 小時','3 天 2.5 小時','0 天']);assert.equal(C.share(s.all,'忘刷卡','mark').n,1);assert.equal(C.KINDS.reduce((a,k)=>a+C.share(s.all,k,'kind').m,0),6*480);assert.equal(s.bad.length,0);
// 註記算次數：同一天忘刷兩次算 2 次；非上班日的註記也要算；系統異常算天數
r=P(K('2027-01-06','09:00','刷卡：0900(忘刷上班卡)、1800(忘刷下班卡)'),['2027-01-09 （六）','','','','刷卡：0922(忘刷上班卡)、1717'],['2027-01-07 （四）','09:00','18:00','異常','刷卡：0900',''],['2027-01-10 （日）']);
assert.equal(C.share(r.all,'忘刷卡','mark').txt,'3 次');assert.equal(C.share(r.all,'系統異常',C.typeOf(r.recs,'系統異常')).txt,'1 天');assert.equal(r.all.length,3);assert.equal(r.dayList.length,2);
// 占比：3 天打卡應刷 6 次，忘刷 3 次；一天上下班都忘刷
const R=c=>{const x=C.rate(r.all,c);return[x.n,x.base,x.pct]};assert.deepEqual(R('忘刷卡'),[3,6,'50.0%']);assert.deepEqual(r.all.map(x=>x.allday),[true,false,false]);
r=P(K('2027-01-06','09:00','刷卡：0900(甲誤點、忘刷上班卡)'),K('2027-01-07','09:00','刷卡：0900'));assert.deepEqual(['忘刷卡','甲誤點'].map(R),[[1,4,'25.0%'],[1,2,'50.0%']]);
// 多刷也只算 2 次；整天請假不進母數；沒有打卡日時不出現除以 0
r=P(K('2027-01-06','09:00','刷卡：0900(忘刷上班卡)、1200(忘刷)、1300(忘刷)、1800(甲誤點)'),L('2027-01-07','病假 （2027-01-07 08:30 —2027-01-07 17:30）[已批核].'));assert.deepEqual(R('忘刷卡'),[2,2,'100.0%']);assert.equal(r.all[0].allday,false);assert.equal(C.rate([],'忘刷卡').pct,'—');
// 誤點又忘刷下班卡：不算整天忘刷；註記裡的車次數字不能當成刷卡時間
r=P(K('2027-01-06','09:12','刷卡：0912(甲誤點)、1800(忘刷下班卡)'),K('2027-01-07','08:30','刷卡：0830(忘刷上班卡，1234次)、1730(忘刷下班卡)'));assert.deepEqual(r.all.map(x=>x.allday),[false,true]);assert.deepEqual(R('忘刷卡'),[3,4,'75.0%']);assert.deepEqual(R('甲誤點'),[1,2,'50.0%']);
// 請半天又有打卡，只算 1 個上班日；加班另計，不進上班日；非上班日的假單不計入並標示
r=P(K('2027-01-07','13:20','刷卡：1320','事假 （2027-01-07 08:30 —2027-01-07 12:30）[已批核]. 加班 （2027-01-07 18:00 —2027-01-07 20:00）[已批核].'),['2027-01-09 （六）','','','','','事假 （2027-01-09 08:30 —2027-01-09 17:30）[已批核].']);
const S=c=>C.share(r.all,c,C.typeOf(r.recs,c));assert.equal(S(C.WORK).m+S(C.LEAVE).m,480);assert.equal(S('加班').txt,'2 小時');assert.equal(S('事假').txt,'4 小時');assert.equal(S('事假').times,'1 次');assert.equal(r.recs.filter(x=>x.off).length,1);
// 註記和假別同名要分開；搜尋字拆成類別與文字
assert.deepEqual(P(K('2027-01-06','09:00','刷卡：0900(公差)','公差 （2027-01-06 13:30 —2027-01-06 17:30）[已批核].')).recs.map(x=>x.cat),['公差（註記）','公差']);
r=C.splitWords(['忘刷','01-06'],['甲誤點','忘刷卡']);assert.deepEqual([[...r.cs],r.rest],[['忘刷卡'],['01-06']]);
// 整天請假不算應刷，就算有刷卡紀錄；請半天、假單未核准照算
const F=(s,e,k)=>P(K('2027-01-06','08:30','刷卡：0830(忘刷上班卡)、1000',`休假 （2027-01-06 ${s} —2027-01-06 ${e}）[${k}].`)).all;
assert.deepEqual([F('08:30','17:30','已批核'),F('08:30','12:30','已批核'),F('08:30','17:30','批核中')].map(a=>[C.rate(a,'忘刷卡').n,C.rate(a,'忘刷卡').base,a[0].full]),[[0,0,true],[1,2,false],[1,2,false]]);
// 補登的公差、請假就是差假狀況的假單：整天的不算打卡日，也不影響忘刷
r=P(K('2027-01-06','08:30','刷卡：0830(忘刷上班卡)、1730'),L('2027-01-07','公差 （2027-01-07 08:30 —2027-01-07 17:30）[已批核].'));assert.deepEqual(R('忘刷卡'),[1,2,'50.0%']);
console.log('測試全部通過');
