/* Al-Taysir — partners, warranty, bulk reminders, import/print */
(function(){
'use strict';
var APP=window.APP;

/* ---------- data migration ---------- */
/* إيداعات المساهمين: كل إيداع بتاريخه — النسبة بتتغيّر من تاريخ الإيداع نفسه، مش بأثر رجعي */
APP.ensureDeposits=function(){ if(!APP.db.deposits) APP.db.deposits=[]; };
APP.depositsOf=function(id, to){
  return (APP.db.deposits||[]).filter(function(d){
    return d.partnerId===id && (!to || !d.date || d.date<=to);
  }).sort(function(a,b){ return (a.date||'')<(b.date||'')?-1:((a.date||'')>(b.date||'')?1:0); });
};
APP.depositTotal=function(id, to){
  return APP.round2(APP.depositsOf(id,to).reduce(function(a,d){ return a+(+d.amount||0); },0));
};
/* المبلغ الحالي للمساهم = مبلغه الأساسي + كل إيداعاته */
APP.partnerAmount=function(p){
  if(!p) return 0;
  return APP.round2((+p.amount||0)+APP.depositTotal(p.id));
};
/* مبلغه في تاريخ معيّن: الأساسي من تاريخ دخوله، وكل إيداع من تاريخه */
APP.partnerCapitalAt=function(p, d){
  if(!p || !d) return 0;
  var from=p.amountDate||'';
  var c=(!from || from<=d) ? (+p.amount||0) : 0;
  (APP.db.deposits||[]).forEach(function(x){
    if(x.partnerId===p.id && x.date && x.date<=d) c=APP.round2(c+(+x.amount||0));
  });
  return APP.round2(c);
};
/* مجموع رأس المال يوم بيوم خلال فترة — عشان الإيداع في نص الشهر ياخد نسبته بالأيام */
APP.partnerCapWeight=function(p, from, to){
  var start=(p.amountDate && p.amountDate>from)? p.amountDate : from;
  var end=(p.endDate && p.endDate<to)? p.endDate : to;
  if(!start || !end || end<start) return 0;
  var marks=[start];
  (APP.db.deposits||[]).forEach(function(x){
    if(x.partnerId===p.id && x.date && x.date>start && x.date<=end) marks.push(x.date);
  });
  marks.sort();
  var total=0, i, s0, e0, days;
  for(i=0;i<marks.length;i++){
    s0=marks[i];
    e0=(i+1<marks.length)? APP.iso(new Date(APP.parse(marks[i+1])-86400000)) : end;
    if(e0>end) e0=end;
    days=Math.round((APP.parse(e0)-APP.parse(s0))/86400000)+1;
    if(days<=0) continue;
    total=APP.round2(total+APP.partnerCapitalAt(p,s0)*days);
  }
  return total;
};
APP.hasPartnerDeposits=function(){ return (APP.db.deposits||[]).length>0; };
/* الأنصبة بتتحسب بالفترات لو فيه تواريخ نهاية أو إيداعات — الاتنين بيغيّروا النسبة من تاريخ */
APP.partnerNeedsSplit=function(){
  return (APP.hasPartnerEnds?APP.hasPartnerEnds():false) || APP.hasPartnerDeposits();
};
APP.ensurePartners=function(){
  if(!APP.db.partners) APP.db.partners=[];
  APP.ensureDeposits();
  if(!APP.db.settings) APP.db.settings={};
  if(APP.db.settings.partnerDefaultPct===undefined) APP.db.settings.partnerDefaultPct=20;
  APP.db.contracts.forEach(function(k){ if(k.warrantyMonths===undefined) k.warrantyMonths=12; });
};

/* ---------- profit helpers ---------- */
APP.profitTotals=function(){
  var realized=0, expected=0;
  APP.db.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    var profit=APP.round2((+k.total||0)+(+k.deposit||0)-(+k.cash||0));
    var rate=(+k.total>0)? profit/(+k.total) : 0;
    realized=APP.round2(realized+ks.paid*rate);
    expected=APP.round2(expected+ks.balance*rate);
  });
  return {realized:realized, expected:expected, total:APP.round2(realized+expected)};
};

/* ---------- partners ---------- */
/* نسب المساهمين بتتحسب من المبالغ — مش بتتكتب ومش بتتخزن */
APP.pctFmt=function(p){
  var s=(Math.round((+p||0)*100)/100).toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1');
  return s;
};
APP.pctHtml=function(p){ return '<bdi dir="ltr">'+APP.pctFmt(p)+'%</bdi>'; };
/* نصيب إدارة الشركة من الربح المحقّق — نسبة قابلة للتعديل من إعدادات المساهمين (افتراضي 50%) */
APP.adminPct=function(){
  var v=+(((APP.db.settings||{}).adminPct));
  return (isFinite(v)&&v>=0&&v<=100) ? v : 50;
};
APP.addAdminName=function(){
  var el=document.getElementById('adm-new');
  var nm=((el&&el.value)||'').trim();
  if(!nm){ APP.toast('اكتب الاسم'); return; }
  if(!APP.db.settings) APP.db.settings={};
  var an=((APP.db.settings.adminNames||[]).slice());
  an.push(nm);
  APP.db.settings.adminNames=an;
  APP.save(); APP.VIEWS.partners();
};
APP.delAdminName=function(i){
  if(!APP.db.settings) return;
  var an=(APP.db.settings.adminNames||[]).slice();
  an.splice(+i,1);
  if(an.length) APP.db.settings.adminNames=an; else delete APP.db.settings.adminNames;
  APP.save(); APP.VIEWS.partners();
};
APP.setAdminNames=function(){
  var a=document.getElementById('adm-n1'), b=document.getElementById('adm-n2');
  var names=[(a&&a.value||'').trim(), (b&&b.value||'').trim()].filter(function(x){ return !!x; });
  if(!APP.db.settings) APP.db.settings={};
  if(names.length) APP.db.settings.adminNames=names; else delete APP.db.settings.adminNames;
  APP.save(); APP.toast('اتحفظ');
  APP.VIEWS.partners();
};
APP.adminMemberRows=function(mg){
  var ms=APP.adminMembers();
  if(ms.length<2) return [];
  var eachPct=APP.round2((+mg.pct||0)/ms.length), eachShare=APP.round2((+mg.share||0)/ms.length);
  var usedP=0, usedS=0;
  return ms.map(function(m,i){
    var last=(i===ms.length-1);
    var pctM=last? APP.round2((+mg.pct||0)-usedP) : eachPct;
    var shM=last? APP.round2((+mg.share||0)-usedS) : eachShare;
    usedP=APP.round2(usedP+pctM); usedS=APP.round2(usedS+shM);
    var wd=APP.adminMemberWithdrawn(m.id), wdS=APP.wdSplitTotals('__mgmt__#'+m.id);
    return {id:'__mgmt__#'+m.id, name:m.name, pct:pctM, share:shM, withdrawn:wd, net:APP.round2(shM-wd),
            wdProfit:wdS.profit, wdCapital:wdS.capital};
  });
};
APP.setAdminPct=function(v){
  var n=+v; if(!isFinite(n)) n=50;
  n=Math.max(0, Math.min(100, Math.round(n*100)/100));
  APP.db.settings.adminPct=n; APP.save(); APP.toast('نصيب الإدارة بقى '+APP.pctFmt(n)+'%');
  APP.route();
};
/* صف الإدارة القديم: مساهم اسمه «أدارة/إدارة الشركة» بمبلغ صفر — النسبة بقت هي صف الإدارة،
   فبنشيله من الحساب والقوايم عشان مايتعدّش مرتين ومايعلّمش «التوزيع ناقص». */
APP.isMgmtPartner=function(p){
  if(!p) return false;
  if(APP.round2(+p.amount||0) > 0) return false;
  var n=String(p.name||'').replace(/[\u064B-\u0652\u0640]/g,'')
        .replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,'');
  return n==='ادارهالشركه' || n==='ادارةالشركه';
};
/* هل فيه مساهم ليه تاريخ نهاية؟ (التصفية) */
APP.hasPartnerEnds=function(){
  var L=(APP.db.partners||[]);
  for(var i=0;i<L.length;i++){ if(L[i] && L[i].endDate) return true; }
  return false;
};
/* المساهمين الحقيقيين (من غير صف الإدارة القديم) */
APP.realPartners=function(){
  return (APP.db.partners||[]).filter(function(p){ return !APP.isMgmtPartner(p); });
};
/* بند «الإدارة»: المساهم ممكن يكون ليه اسمين، والنسبة والمبلغ على البند والتقسيم بالنص بينهم */
APP.pMembers=function(p){
  if(!p || !p.members) return [];
  return (p.members||[]).filter(function(m){ return m && m.name && String(m.name).trim(); })
    .map(function(m,i){ return {id:m.id||('m'+(i+1)), name:String(m.name).trim()}; });
};
APP.hasMembers=function(p){ return APP.pMembers(p).length>0; };
APP.memberOfId=function(id){
  var o=(APP.wdOwner?APP.wdOwner(id):null);
  return (o && o.member)? o : null;
};
APP.adminShare=function(base){ return APP.round2((+base||0)*APP.adminPct()/100); };
APP.partnerPool=function(base){ return APP.round2((+base||0)-APP.adminShare(base)); };
/* مسحوبات إدارة الشركة — بتتسجل باسمها وبتتخصم من نصيبها هي، مش من نصيب المساهمين */
APP.MGMT_ID='__mgmt__';
APP.mgmtWithdrawn=function(from, to){
  var t=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(w.partnerId!==APP.MGMT_ID) return;
    if(from && (!w.date || w.date<from)) return;
    if(to && (!w.date || w.date>to)) return;
    t=APP.round2(t+(+w.amount||0));
  });
  return t;
};
/* صف «إدارة الشركة» في أي جدول توزيع */
APP.mgmtRow=function(base, from, to){
  var pct=APP.adminPct(), share=APP.adminShare(base);
  var wd=APP.mgmtWithdrawn(from, to), wdS=APP.wdSplitTotals(APP.MGMT_ID);
  return {id:APP.MGMT_ID, name:'إدارة الشركة', amount:0, pct:pct, share:share,
          withdrawn:wd, withdrawnAll:APP.mgmtWithdrawn(), net:APP.round2(share-wd),
          wdProfit:wdS.profit, wdCapital:wdS.capital,
          amountDate:'', endDate:'', note:'نصيب الإدارة من الربح',
          isMgmt:true, total:APP.round2(share)};
};
/* النسب: أكبر باقي — المجموع يساوي totalPct بالظبط (افتراضي 100) */
APP.partnerPcts=function(amounts, totalPct){
  var tp=(totalPct===undefined||totalPct===null)?100:+totalPct;
  var basis=Math.round(tp*100);
  var total=0, i;
  for(i=0;i<amounts.length;i++) total+=(+amounts[i]||0);
  if(!(total>0)) return amounts.map(function(){ return 0; });
  var exact=amounts.map(function(a){ var v=(+a||0)*basis/total; return Math.round(v*1e6)/1e6; });
  var base=exact.map(function(v){ return Math.floor(v); });
  var rem=basis-base.reduce(function(a,b){ return a+b; },0);
  var order=exact.map(function(v,i){ return {i:i, f:v-Math.floor(v), a:+amounts[i]||0}; })
                 .sort(function(x,y){ return (y.f-x.f) || (y.a-x.a) || (x.i-y.i); });
  for(i=0;i<rem;i++) base[order[i%order.length].i]+=1;
  return base.map(function(v){ return v/100; });
};
/* نصيب كل مساهم من مبلغ: بالقرش وأكبر باقي — المجموع قد المبلغ بالظبط */
APP.splitProfit=function(amount, pcts){
  var total=Math.round((+amount||0)*100), i, psum=0;
  for(i=0;i<pcts.length;i++) psum+=(+pcts[i]||0);
  if(!(total>0) || !pcts.length || !(psum>0)) return pcts.map(function(){ return 0; });
  var exact=pcts.map(function(p){ var v=total*(+p||0)/100; return Math.round(v*1e6)/1e6; });
  var base=exact.map(function(v){ return Math.floor(v); });
  var rem=total-base.reduce(function(a,b){ return a+b; },0);
  var order=exact.map(function(v,i){ return {i:i, f:v-Math.floor(v)}; })
                 .sort(function(x,y){ return (y.f-x.f) || (x.i-y.i); });
  for(i=0;i<rem;i++) base[order[i%order.length].i]+=1;
  return base.map(function(v){ return v/100; });
};
APP.partnerAlloc=function(){
  var list=APP.realPartners();
  var amounts=list.map(function(x){ return APP.partnerAmount(x); });
  return {list:list, amounts:amounts, pcts:APP.partnerPcts(amounts),
          total:amounts.reduce(function(a,b){ return a+b; },0)};
};
/* نسبة المساهم من رأس المال (مبلغه ÷ إجمالي المبالغ) — غير نسبة الربح بعد نصيب الإدارة */
APP.capPctOf=function(id){
  var tot=0, mine=0;
  APP.realPartners().forEach(function(p){
    var a=APP.partnerAmount(p); tot=APP.round2(tot+a);
    if(p.id===id) mine=a;
  });
  return tot>0? APP.round2(mine/tot*100) : 0;
};
APP.partnerRows=function(){
  var a=APP.partnerAlloc(), p=APP.profitTotals();
  /* لو فيه مساهم بتاريخ نهاية، الحصة بتتحسب بالفترات (نصيبه يقف عند تاريخ النهاية) */
  if(APP.partnerNeedsSplit()){
    var sp=APP.partnerSplitRows('2000-01-01', APP.today());
    var wbE=(APP.withdrawByPartner?APP.withdrawByPartner():{});
    var outRows=sp.rows.filter(function(r){ return !r.isMgmt; }).map(function(r){
      var src=a.list.filter(function(y){ return y.id===r.id; })[0]||{};
      var wd=APP.round2(wbE[r.id]||0), wdS=APP.wdSplitTotals(r.id);
      return {id:r.id, name:r.name, amount:APP.round2(r.amount), pct:r.pct, share:APP.round2(r.share),
              wdProfit:wdS.profit, wdCapital:wdS.capital,
              capPct:APP.capPctOf(r.id), deposits:APP.depositTotal(r.id), base:APP.round2(+src.amount||0),
              amountDate:r.amountDate||'', endDate:r.endDate||'', ended:!!r.ended, note:src.note||'',
              withdrawn:wd, net:APP.round2(r.share-wd), total:APP.round2(r.amount+r.share)};
    });
    /* مجموع النسب لازم 100% بالظبط مع نصيب الإدارة: فرق التقريب على أكبر نسبة */
    var sumPctR=outRows.reduce(function(a,r){ return APP.round2(a+r.pct); },0);
    var diffPct=APP.round2((100-APP.adminPct())-sumPctR);
    if(Math.abs(diffPct)>=0.005 && outRows.length){
      var bigR=outRows.slice().sort(function(a,b){ return b.pct-a.pct; })[0];
      bigR.pct=APP.round2(bigR.pct+diffPct);
    }
    return outRows.sort(function(a,b){ return (b.pct-a.pct) || (b.amount-a.amount); });
  }
  var pool=APP.partnerPool(p.realized);                 /* الباقي بعد نصيب الإدارة */
  var shares=APP.splitProfit(pool, a.pcts);
  var dispPcts=APP.partnerPcts(a.amounts, 100-APP.adminPct());
  var wb=(APP.withdrawByPartner?APP.withdrawByPartner():{});
  return a.list.map(function(x,i){
    var amount=APP.round2(a.amounts[i]), share=APP.round2(shares[i]), wd=APP.round2(wb[x.id]||0);
    var wdS=APP.wdSplitTotals(x.id);
    return {id:x.id, name:x.name, amount:amount, pct:dispPcts[i], share:share,
            wdProfit:wdS.profit, wdCapital:wdS.capital,
            capPct:APP.capPctOf(x.id), deposits:APP.depositTotal(x.id), base:APP.round2(+x.amount||0),
            amountDate:x.amountDate||'', note:x.note||'',
            withdrawn:wd, net:APP.round2(share-wd), total:APP.round2(amount+share)};
  }).sort(function(a,b){ return (b.pct-a.pct) || (b.amount-a.amount); });
};
/* الجدول كامل: سطر الإدارة الأول وبعده المساهمين */
/* سطر فرعي لكل اسم في بند «الإدارة»: نصف النسبة ونصف النصيب ومسحوباته لوحده */
APP.memberRows=function(r){
  var p=(APP.db.partners||[]).filter(function(x){ return x.id===r.id; })[0];
  var ms=APP.pMembers(p);
  if(ms.length<2) return [];
  var eachPct=APP.round2((+r.pct||0)/ms.length), eachShare=APP.round2((+r.share||0)/ms.length);
  var usedPct=0, usedShare=0;
  return ms.map(function(m,i){
    var wd=APP.memberWithdrawn(r.id, m.id), wdS=APP.wdSplitTotals(r.id+'#'+m.id);
    var last=(i===ms.length-1);
    var pctM=last? APP.round2((+r.pct||0)-usedPct) : eachPct;
    var shareM=last? APP.round2((+r.share||0)-usedShare) : eachShare;
    usedPct=APP.round2(usedPct+pctM); usedShare=APP.round2(usedShare+shareM);
    return {id:r.id+'#'+m.id, partnerId:r.id, memberId:m.id, name:m.name, amount:0,
            pct:pctM, share:shareM, withdrawn:wd, net:APP.round2(shareM-wd),
            wdProfit:wdS.profit, wdCapital:wdS.capital,
            amountDate:r.amountDate||'', endDate:r.endDate||'', ended:!!r.ended, note:''};
  });
};
APP.partnerRowsAll=function(realized){
  var p=(realized===undefined)?APP.profitTotals().realized:+realized;
  return [APP.mgmtRow(p)].concat(APP.partnerRows());
};
/* ---------- صورة المساهمين: طباعة وإرسال ---------- */
APP.partnersDoc=function(){
  var p=APP.profitTotals(), rows=APP.partnerRowsAll(p.realized);
  var sumAmount=rows.reduce(function(a,r){ return a+r.amount; },0);
  var sumShare=rows.reduce(function(a,r){ return a+r.share; },0);
  var sumWd=rows.reduce(function(a,r){ return a+r.withdrawn; },0);
  var sumNet=rows.reduce(function(a,r){ return a+r.net; },0);
  return {width:1400, title:'المساهمين — المبالغ والنسب',
    meta:[['عدد المساهمين', String(rows.length)],
          ['إجمالي المبالغ', APP.money(sumAmount)],
          ['الربح المحقّق', APP.money(p.realized)]],
    table:{cols:[{h:'المساهم',w:1.7},{h:'المبلغ',w:1.1,num:true},{h:'من تاريخ',w:1.0,num:true},
                 {h:'إلى تاريخ',w:1.0,num:true},
                 {h:'ملاحظة',w:1.6},{h:'النسبة',w:0.8,num:true},{h:'مسحوباته',w:1.0,num:true},
                 {h:'الصافي',w:1.0,num:true}],
      rows:rows.map(function(r){
        return [r.name+((r.ended&&!r.isMgmt)?' (منتهي)':''), (r.isMgmt?'—':APP.money(r.amount)),
                (r.amountDate?APP.fmtDate(r.amountDate):''), (r.endDate?APP.fmtDate(r.endDate):''), (r.note||''),
                APP.pctFmt(r.pct)+'%', APP.money(r.withdrawn), APP.money(r.net)];
      })},
    totals:[['إجمالي المبالغ', sumAmount], ['إجمالي الأنصبة', sumShare], ['إجمالي المسحوبات', sumWd], ['الصافي المستحق', sumNet]],
    note:'نصيب إدارة الشركة '+APP.pctFmt(APP.adminPct())+'% من الربح المحقّق، والباقي بيتقسم على المساهمين بنسبة مبالغهم. مجموع النسب 100% بالظبط. المساهم اللي ليه تاريخ نهاية نصيبه بيقف عنده وبيظهر «منتهي».'};
};
APP.distDoc=function(Y){
  var rows=APP.yearPartners(Y), st=APP.yearStats(Y);
  var sumAmount=rows.reduce(function(a,r){ return a+r.amount; },0);
  var sumShare=rows.reduce(function(a,r){ return a+r.share; },0);
  var sumWd=rows.reduce(function(a,r){ return a+r.withdrawn; },0);
  var sumNet=rows.reduce(function(a,r){ return a+r.net; },0);
  return {width:1400, title:'توزيع أرباح سنة '+Y,
    meta:[['صافي ربح '+Y, APP.money(st.realized)],
          ['عدد المساهمين', String(rows.length)],
          ['إجمالي المبالغ', APP.money(sumAmount)]],
    table:{cols:[{h:'المساهم',w:1.6},{h:'المبلغ',w:1.0,num:true},{h:'من تاريخ',w:1.0,num:true},
                 {h:'إلى تاريخ',w:1.0,num:true},
                 {h:'ملاحظة',w:1.5},{h:'النسبة',w:0.7,num:true},{h:'نصيبه',w:1.1,num:true},
                 {h:'مسحوباته',w:1.0,num:true},{h:'الصافي',w:1.0,num:true}],
      rows:rows.map(function(r){
        return [r.name+((r.ended&&!r.isMgmt)?' (منتهي)':''), APP.money(r.amount),
                (r.amountDate?APP.fmtDate(r.amountDate):''), (r.endDate?APP.fmtDate(r.endDate):''), (r.note||''),
                APP.pctFmt(r.pct)+'%', APP.money(r.share), APP.money(r.withdrawn), APP.money(r.net)];
      })},
    totals:[['إجمالي الأنصبة', sumShare], ['إجمالي مسحوبات السنة', sumWd], ['إجمالي الصافي', sumNet]],
    note:'نصيب كل مساهم = ربح السنة × نسبته. المسحوبات بتتخصم من النصيب. مجموع الأنصبة قد ربح السنة بالظبط.'};
};
APP.printDocImage=function(spec){
  APP.docImage(spec, function(dataUrl){
    var html='<!doctype html><html dir="rtl"><head><meta charset="utf-8">'+
      '<style>@page{margin:8mm}html,body{margin:0;padding:0}img{width:100%;height:auto}</style></head>'+
      '<body><img src="'+dataUrl+'"></body></html>';
    try{ if(window.A && A.printHtml){ A.printHtml(html); return; } }catch(e){}
    var w=window.open('','_blank'); if(!w){ APP.toast('الطباعة غير متاحة'); return; }
    w.document.write(html); w.document.close(); setTimeout(function(){ w.print(); },500);
  });
};
APP.shareDocImage=function(spec){
  APP.docImage(spec, function(dataUrl){
    try{ if(window.A && A.shareImage){ A.shareImage(dataUrl); return; } }catch(e){}
    APP.toast('المشاركة على الأندرويد بس');
  });
};
APP._ptTab='list';
APP.ptTab=function(t){ APP._ptTab=(t==='settings'?'settings':'list'); APP.VIEWS.partners(); };
APP.goPartnersSettings=function(){ APP._ptTab='settings'; APP.go('#/partners'); };
APP.VIEWS.partners=function(){
  APP.ensurePartners();
  var tab=APP._ptTab==='settings'?'settings':'list';
  var rows=APP.partnerRows(), p=APP.profitTotals();
  /* لما فيه تواريخ نهاية، الأنصبة بتتحسب بالفترات — فالأساس هو قاعدة الفترات،
     وأي مبلغ بره حساب الفترات (عقود/دفعات من غير تاريخ) بيتقال صريح تحت. */
  var splitBase=p.realized, offBase=0;
  if(APP.partnerNeedsSplit()){
    var spB=APP.partnerSplitRows('2000-01-01', APP.today());
    splitBase=APP.round2(spB.base||0);
    offBase=APP.round2(p.realized-splitBase);
  }
  var sumAmount=rows.reduce(function(a,r){ return a+r.amount; },0);
  var sumShare=rows.reduce(function(a,r){ return a+r.share; },0);
  var sumPct=rows.reduce(function(a,r){ return a+r.pct; },0);
  var sumWd=rows.reduce(function(a,r){ return a+r.withdrawn; },0);
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'المساهمين', sub:rows.length+' مساهم · النسبة بتتحسب من المبلغ'});
  h+='<div class="scroll">';
  h+='<div class="methods" style="margin:2px 0 10px">'+
     '<button class="m '+(tab==='list'?'on':'')+'" onclick="APP.ptTab(\'list\')">المساهمين والأنصبة</button>'+
     '<button class="m '+(tab==='settings'?'on':'')+'" onclick="APP.ptTab(\'settings\')">إعدادات المساهمين</button>'+
     '</div>';
  /* تصدير واستيراد القائمة — نفس الملف بيطلع وبيرجع */
  h+='<div class="act2" style="margin-bottom:10px">'+
     '<button class="btn ghost" onclick="APP.partnersExport()">تصدير Excel</button>'+
     '<button class="btn" onclick="APP.go(\'#/partners-file\')">استيراد من ملف</button>'+
     '</div>';
  if(tab==='settings'){
    /* ---------- تاب الإعدادات: المبالغ والنسب والمسحوبات ---------- */
    h+='<div class="grid">'+
       '<div class="kpi"><div class="lbl">إجمالي المبالغ</div><div class="val">'+APP.money(sumAmount)+'</div><div class="note">'+rows.length+' مساهمين</div></div>'+
       '<div class="kpi gold"><div class="lbl">مجموع النسب</div><div class="val">'+APP.pctFmt(sumPct)+'%</div><div class="note">بالظبط '+APP.pctHtml(100)+'</div></div>'+
       '<div class="kpi"><div class="lbl">إجمالي المسحوبات</div><div class="val">'+APP.money(sumWd)+'</div><div class="note">كل المساهمين</div></div>'+
       '<div class="kpi green"><div class="lbl">الربح المحقّق</div><div class="val">'+APP.money(splitBase)+'</div><div class="note">اللي بيتوزّع</div></div>'+
       '</div>';
    h+='<div class="card" style="padding:12px 13px"><div class="nm">نصيب إدارة الشركة</div>'+
       '<div class="meta" style="line-height:1.9">الإدارة بتاخد نسبة من الربح المحقّق الأول، والباقي بيتقسم على المساهمين بنسب مبالغهم. النسبة قابلة للتعديل (الافتراضي 50%).</div>'+
       '<div class="inp"><label>النسبة %</label><input type="number" min="0" max="100" step="1" inputmode="decimal" value="'+APP.adminPct()+'" onchange="APP.setAdminPct(this.value)"></div>'+
       (function(){
         var an=((APP.db.settings||{}).adminNames||[]);
         var list=an.length? an.map(function(nm,i){
           return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #F1F4F1">'+
             '<div style="flex:1;font-size:12.5px">'+APP.esc(nm)+'</div>'+
             '<button class="btn ghost" style="flex:none;width:auto;padding:3px 12px;font-size:10.5px;line-height:1.6;white-space:nowrap" onclick="APP.delAdminName('+i+')">حذف</button></div>';
         }).join('') : '<div class="empty" style="padding:8px 0">مفيش أسماء — النصيب هيتحسب كله باسم «إدارة الشركة»</div>';
         return '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #F1F4F1">'+
           '<div class="nm" style="font-size:12.5px;margin-bottom:4px">أسماء نصيب الإدارة ('+an.length+')</div>'+ list+
           '<div class="inp" style="margin-top:8px"><label>اسم جديد</label><input id="adm-new" placeholder="اكتب الاسم ودوس إضافة"></div>'+
           '<button class="btn ghost" style="margin-top:2px" onclick="APP.addAdminName()">إضافة اسم</button>'+
           '<div style="font-size:10.5px;color:#6B7A70;margin:8px 2px 0;line-height:1.8">النصيب بيفضل مجمع في سطر واحد، وتحتيه سطر لكل اسم بنصه بالتساوي (والباقي من التقريب على آخر اسم) — في جدول المساهمين والتقفيل السنوي وتوزيع الأرباح. ومسحوبات كل اسم بتتسجل لوحدها.</div>'+
           '</div>';
       })()+
       '<div class="meta" style="margin-top:6px">على الربح الحالي: الإدارة '+APP.money(APP.adminShare(splitBase))+' · الباقي للمساهمين '+APP.money(APP.partnerPool(splitBase))+'</div>'+
       (function(){ var mg=APP.mgmtRow(splitBase); if(!(mg.withdrawn>0.005)) return '';
          var over=APP.round2(mg.withdrawn-mg.share);
          return '<div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:'+(over>0.005?'#FDECEA':'#F3F5F3')+';color:'+(over>0.005?'#B3261E':'#3C4A42')+';font-size:11px;line-height:1.8">'+
            'مسحوبات إدارة الشركة '+APP.money(mg.withdrawn)+' · نصيبها '+APP.money(mg.share)+' · الصافي '+APP.money(mg.net)+
            (over>0.005? '<br><b>تحذير: مسحوباتها أكبر من نصيبها بـ '+APP.money(over)+'</b>' : '')+'</div>'; })()+
       '</div>';
    h+='<div class="card" style="padding:11px 13px"><div class="nm">قاعدة النسبة</div>'+
       '<div class="meta" style="line-height:1.9">نسبة المساهم = مبلغه ÷ إجمالي مبالغ المساهمين، وبعدها بتتقاس على الباقي بعد نصيب الإدارة. مش بتتكتب بالإيد ومش بتتخزن، وبتتغيّر لوحدها لو أي مبلغ اتعدّل. مجموع النسب 100% بالظبط (نصيب الإدارة + المساهمين)، ومجموع الأنصبة قد الربح بالظبط.</div></div>';
    h+='<div class="sectionhead"><h2>مبالغ المساهمين ونسبهم</h2></div>';
    if(!rows.length) h+='<div class="card"><div class="empty">مفيش مساهمين — اضغط إضافة مساهم</div></div>';
    else h+='<div class="card"><table><thead><tr><th>المساهم / ملاحظة</th><th>المبلغ / التاريخ</th><th>النسبة</th><th>مسحوباته</th></tr></thead><tbody>'+
      (function(){ var mg=APP.mgmtRow(splitBase); return '<tr style="background:#F6F8F6"><td>إدارة الشركة<div style="font-size:10px;color:#8A968D;margin-top:2px">نصيب من الربح المحقّق · مسحوباتها بتتخصم من نصيبها</div></td>'+
        '<td class="num">—</td><td class="num">'+APP.pctHtml(APP.adminPct())+'</td>'+
        '<td class="num">'+APP.money(mg.withdrawn)+'<div style="font-size:10px;color:#8A968D;margin-top:2px">الصافي '+APP.money(mg.net)+'</div>'+
          (function(){ var st=APP.capState('__mgmt__', APP.today(), 0);
            return '<div style="font-size:9.5px;color:#8A968D;margin-top:2px">من الربح '+APP.money(mg.wdProfit||0)+' · زيادة عن السقف '+APP.money(mg.wdCapital||0)+'</div>'+
                   '<div style="font-size:9.5px;color:#8A6A1F;margin-top:2px">'+st.month+': '+APP.money(st.used)+' / سقف '+APP.money(st.cap)+'</div>'; })()+
          '<button class="btn ghost" style="padding:2px 7px;font-size:9.5px;line-height:1.6;white-space:nowrap;margin-top:4px" onclick="event.stopPropagation();APP.editWithdrawal(null,\'__mgmt__\',\'#/partners\')">سحب</button></td></tr>'+
        APP.adminMemberRows(mg).map(function(m){
          var stA=APP.capState(m.id, APP.today(), 0);
          return '<tr style="background:#FAFBFA"><td style="padding-right:22px"><span style="color:#6B7A70">•</span> '+APP.esc(m.name)+
            '<div style="font-size:10px;color:#8A968D;margin-top:2px">اسم داخل نصيب الإدارة · نصيبه '+APP.money(m.share)+'</div></td>'+
            '<td class="num">—</td><td class="num">'+APP.pctHtml(m.pct)+'</td>'+
            '<td class="num">'+APP.money(m.withdrawn)+
              '<div style="font-size:9.5px;color:#8A968D;margin-top:2px">من الربح '+APP.money(m.wdProfit||0)+' · زيادة عن السقف '+APP.money(m.wdCapital||0)+'</div>'+
              '<div style="font-size:9.5px;color:#8A6A1F;margin-top:2px">'+stA.month+': '+APP.money(stA.used)+' / سقف '+APP.money(stA.cap)+'</div>'+
              '<div><button class="btn ghost" style="padding:2px 7px;font-size:9.5px;line-height:1.6;white-space:nowrap;margin-top:4px" onclick="event.stopPropagation();APP.editWithdrawal(null,\''+m.id+'\',\'#/partners\')">سحب</button></div></td></tr>';
        }).join(''); })()+
      rows.map(function(r){
        return '<tr onclick="APP.editPartner(\''+r.id+'\')">'+
          '<td>'+APP.esc(r.name)+(r.ended?' <span class="chip y" style="font-size:9px">منتهي</span>':'')+(r.note?'<div style="font-size:10px;color:#8A968D;margin-top:2px">'+APP.esc(r.note)+'</div>':'')+'</td>'+
          '<td class="num">'+APP.money(r.amount)+
            ((r.deposits>0.005)? '<div style="font-size:10px;color:#1B6B3A;margin-top:2px">منها إيداعات '+APP.money(r.deposits)+'</div>':'')+
            '<div style="font-size:10px;color:#8A968D;margin-top:2px">'+APP.pctHtml(r.capPct||0)+' من رأس المال</div>'+
            (r.amountDate?'<div style="font-size:10px;color:#8A968D;margin-top:2px">'+APP.fmtDate(r.amountDate)+'</div>':'')+
            (r.endDate?'<div style="font-size:10px;color:#8A5A00;margin-top:2px">إلى '+APP.fmtDate(r.endDate)+'</div>':'')+'</td>'+
          '<td class="num">'+APP.pctHtml(r.pct)+'</td>'+
          '<td class="num">'+APP.money(r.withdrawn)+
            '<div style="font-size:9.5px;color:#8A968D;margin-top:2px">من الربح '+APP.money(r.wdProfit||0)+' · من رأس المال '+APP.money(r.wdCapital||0)+'</div>'+
            (function(){ var st=APP.capState(r.id, APP.today(), 0);
              return '<div style="font-size:9.5px;color:#8A6A1F;margin-top:2px">'+st.month+': '+APP.money(st.used)+' / سقف '+APP.money(st.cap)+'</div>'; })()+
            '<div style="display:flex;gap:4px;justify-content:flex-end;margin-top:4px">'+
              '<button class="btn ghost" style="padding:2px 7px;font-size:9.5px;line-height:1.6;white-space:nowrap" onclick="event.stopPropagation();APP.editWithdrawal(null,\''+r.id+'\',\'#/partners\')">سحب</button>'+
              '<button class="btn" style="padding:2px 7px;font-size:9.5px;line-height:1.6;white-space:nowrap" onclick="event.stopPropagation();APP.editDeposit(null,\''+r.id+'\',\'#/partners\')">إيداع</button>'+
              '<button class="btn ghost" style="padding:2px 7px;font-size:9.5px;line-height:1.6;white-space:nowrap" onclick="event.stopPropagation();APP.go(\'#/partner/'+r.id+'/'+APP.yearOf(APP.today())+'\')">تفصيل</button></div></td></tr>';
      }).join('')+
      '<tr><td style="font-weight:700">الإجمالي</td><td class="num" style="font-weight:700">'+APP.money(sumAmount)+'</td><td class="num" style="font-weight:700">'+APP.pctHtml(APP.adminPct()+sumPct)+'</td><td class="num" style="font-weight:700">'+APP.money(sumWd)+'</td></tr>'+
      '</tbody></table></div>';
    /* تصفية المساهمين — اللي ليهم تاريخ نهاية: نصيبه لحد النهاية + مسحوباته + الصافي */
    var endedRows=rows.filter(function(r){ return r.ended; });
    if(endedRows.length){
      h+='<div class="sectionhead"><h2>تصفية المساهمين</h2></div>';
      h+='<div class="card" style="padding:0">'+endedRows.map(function(r){
        var done=(r.net<=0.005), over=APP.round2(-r.net);
        var settled=done && over<=0.005;
        return '<div style="padding:11px 13px;border-bottom:1px solid #F1F4F1">'+
          '<div style="display:flex;align-items:flex-start;gap:8px">'+
            '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(r.name)+(settled?' <span class="chip g" style="font-size:9px">تمت التصفية</span>':'')+'</div>'+
              '<div class="meta" style="margin-top:3px">منتهي من '+APP.fmtDate(r.endDate)+' · نصيبه من الربح لحد تاريخ النهاية ثابت</div></div>'+
            '<div class="end" style="flex:none;text-align:left"><div class="amt" style="font-size:13px">'+APP.money(r.share)+'</div>'+
              '<div class="meta">نصيبه الثابت</div></div>'+
          '</div>'+
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+
            '<span class="chip n" style="font-size:10px">مبلغه '+APP.money(r.amount)+'</span>'+
            '<span class="chip n" style="font-size:10px">إجمالي مسحوباته '+APP.money(r.withdrawn)+'</span>'+
            (done
              ? (over>0.005
                  ? '<span class="chip" style="font-size:10px;background:#FDECEA;color:#B3261E">مسحوباته أكبر من نصيبه بـ '+APP.money(over)+'</span>'
                  : '<span class="chip g" style="font-size:10px">تمت التصفية — استلم نصيبه كامل</span>')
              :'<span class="chip y" style="font-size:10px">المتبقي له '+APP.money(r.net)+'</span>')+
          '</div>'+
          '<div style="margin-top:8px"><button class="btn ghost" style="width:100%;padding:7px;font-size:11.5px" onclick="APP.editWithdrawal(null,\''+r.id+'\',\'#/partners\')">تسجيل سحب</button></div>'+
          '</div>';
      }).join('')+'</div>';
      h+='<div class="card" style="padding:11px 13px"><div class="meta" style="line-height:1.9">الصافي في التصفية = نصيبه من الربح لحد تاريخ النهاية ناقص مسحوباته — من غير رأس المال. مبلغه بيفضل مسجل باسمه زي ما هو، ولو استلمه بيتسجل «مسحوب» زي أي سحب، ومش بيدخل في الصافي.<br>بعد تاريخ النهاية المسحوبات بتتسجل عادي بأي تاريخ: كل سحب بيقلل «المتبقي له» بس، ونصيبه الثابت مبيتغيرش. لما المتبقي يوصل صفر بيتعلّم «تمت التصفية».</div></div>';
    }
    h+='<div class="doc-pair" style="display:flex;gap:8px;margin:10px 0 4px">'+
       '<button class="btn ghost" style="flex:1" onclick="APP.printDocImage(APP.partnersDoc())">طباعة كصورة</button>'+
       '<button class="btn" style="flex:1" onclick="APP.shareDocImage(APP.partnersDoc())">إرسال كصورة</button></div>';
    h+='<button class="btn" onclick="APP.editPartner(null)">إضافة مساهم</button>';
    /* مسحوبات المساهمين — كل سحب بتاريخه وملاحظته */
    var wlist=(APP.withdrawalsList?APP.withdrawalsList():[]);
    h+='<div class="sectionhead"><h2>مسحوبات المساهمين</h2></div>';
    if(!wlist.length) h+='<div class="card"><div class="empty">مفيش مسحوبات مسجلة</div></div>';
    else h+='<div class="card">'+wlist.map(function(w){
      var pr=APP.partnerOfId(w.partnerId);
      return '<div class="row" onclick="APP.editWithdrawal(\''+w.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.esc(pr?pr.name:'(مساهم محذوف)')+'</div>'+
        '<div class="meta">'+(w.date?APP.fmtDate(w.date):'')+(w.note?(' · '+APP.esc(w.note)):'')+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(w.amount)+'</div></div></div>';
    }).join('')+'</div>';
    h+='<button class="btn ghost" onclick="APP.go(\'#/withdrawals\')">كل المسحوبات وتسجيل سحب</button>';
    if(APP.depositSectionHtml) h+=APP.depositSectionHtml();
    h+='<button class="btn ghost" onclick="APP.go(\'#/closing/'+APP.yearOf(APP.today())+'\')">توزيع أرباح '+APP.yearOf(APP.today())+'</button>';
    h+='<div style="height:14px"></div></div>';
    APP.render(h,null);
    return;
  }
  /* ---------- تاب المساهمين والأنصبة ---------- */
  h+='<div class="grid">'+
     '<div class="kpi"><div class="lbl">إجمالي المبالغ</div><div class="val">'+APP.money(sumAmount)+'</div><div class="note">'+rows.length+' مساهمين</div></div>'+
     '<div class="kpi green"><div class="lbl">الربح المحقّق</div><div class="val">'+APP.money(splitBase)+'</div><div class="note">اللي بيتوزّع</div></div>'+
     '<div class="kpi gold"><div class="lbl">إجمالي الأنصبة</div><div class="val">'+APP.money(APP.round2(sumShare+APP.adminShare(splitBase)))+'</div><div class="note">'+APP.pctHtml(APP.adminPct()+sumPct)+' من الربح (مع الإدارة)</div></div>'+
     '<div class="kpi"><div class="lbl">إجمالي المسحوبات</div><div class="val">'+APP.money(sumWd)+'</div><div class="note">مسحوبات كل المساهمين</div></div>'+
     '</div>';
  if(!rows.length) h+='<div class="card"><div class="empty">مفيش مساهمين — اضغط إضافة</div></div>';
  else h+='<div class="card">'+
    (function(){ var mg=APP.mgmtRow(splitBase); return '<div class="row" style="background:#F6F8F6"><div class="av">'+APP.PERSON+'</div>'+
      '<div style="flex:1;min-width:0"><div class="nm">إدارة الشركة</div>'+
        '<div class="meta" style="margin-top:4px">نصيب من الربح المحقّق · قابل للتعديل من إعدادات المساهمين</div>'+
        '<div class="meta" style="margin-top:4px">مسحوباتها '+APP.money(mg.withdrawn)+' · الصافي '+APP.money(mg.net)+'</div>'+
        '<div class="meta" style="margin-top:3px">مسحوبات من الربح '+APP.money(mg.wdProfit||0)+' · زيادة عن السقف '+APP.money(mg.wdCapital||0)+'</div>'+
        (function(){ var st=APP.capState('__mgmt__', APP.today(), 0);
          var lft=(st.left<-0.005)? ('زيادة '+APP.money(-st.left)) : APP.money(Math.max(0,st.left));
          return '<div class="meta" style="margin-top:3px;color:#8A6A1F">مسحوبات '+st.month+' '+APP.money(st.used)+' · السقف '+APP.money(st.cap)+' · المتبقي من السقف '+lft+'</div>'; })()+'</div>'+
      '<div class="end"><div class="amt">—</div><span class="chip g">'+APP.pctHtml(APP.adminPct())+'</span>'+
        '<div style="margin-top:6px"><button class="btn ghost" style="padding:3px 8px;font-size:10px" onclick="event.stopPropagation();APP.editWithdrawal(null,\'__mgmt__\',\'#/partners\')">تسجيل سحب</button></div></div></div>'; })()+
    rows.map(function(r){
    return '<div class="row" onclick="APP.editPartner(\''+r.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div style="flex:1;min-width:0">'+
        '<div class="nm">'+APP.esc(r.name)+'</div>'+
        '<div style="display:flex;align-items:center;gap:7px;margin-top:6px">'+
          '<div style="flex:1;height:5px;border-radius:3px;background:#EDF1ED"><div style="height:5px;border-radius:3px;background:#1B6B3A;width:'+Math.max(2,r.pct)+'%"></div></div>'+
          '<b style="color:#1B6B3A;font-size:11.5px;flex:none">'+APP.pctHtml(r.pct)+'</b></div>'+
        (r.amountDate||r.note||r.endDate ? '<div class="meta" style="margin-top:4px">'+(r.amountDate?('مبلغه بتاريخ '+APP.fmtDate(r.amountDate)):'')+
          (r.endDate?((r.amountDate?' · ':'')+'منتهي '+APP.fmtDate(r.endDate)):'')+
          ((r.amountDate||r.endDate)&&r.note?' · ':'')+(r.note?APP.esc(r.note):'')+'</div>' : '')+
        '<div class="meta" style="margin-top:4px">'+(r.deposits>0.005?('إيداعاته '+APP.money(r.deposits)+' · '):'')+'مسحوباته '+APP.money(r.withdrawn)+' · الصافي '+APP.money(r.net)+'</div>'+
        ((Math.abs(r.wdCapital||0)>0.005 || Math.abs(r.wdProfit||0)>0.005)
          ? '<div class="meta" style="margin-top:3px;color:#7A2A24">من الربح '+APP.money(r.wdProfit||0)+' · من رأس المال '+APP.money(r.wdCapital||0)+' · الإجمالي '+APP.money(r.withdrawn)+'</div>' : '')+
        (function(){ var st=APP.capState(r.id, APP.today(), 0);
          var lft=(st.left<-0.005)? ('زيادة '+APP.money(-st.left)) : APP.money(Math.max(0,st.left));
          return '<div class="meta" style="margin-top:3px;color:#8A6A1F">مسحوبات '+st.month+' '+APP.money(st.used)+' · السقف '+APP.money(st.cap)+' · المتبقي من السقف '+lft+'</div>'; })()+
      '</div>'+
      '<div class="end"><div class="amt">'+APP.money(r.amount)+'</div>'+
        (r.ended?'<span class="chip y">منتهي</span> ':'')+
        ((r.ended&&r.net<=0.005&&r.net>=-0.005)?'<span class="chip g">تمت التصفية</span> ':'')+
        '<span class="chip g">نصيبه '+APP.money(r.share)+'</span>'+
        '<div style="display:flex;gap:4px;justify-content:flex-end;margin-top:6px">'+
          '<button class="btn ghost" style="padding:3px 8px;font-size:10px" onclick="event.stopPropagation();APP.editWithdrawal(null,\''+r.id+'\',\'#/partners\')">تسجيل سحب</button>'+
          '<button class="btn" style="padding:3px 8px;font-size:10px" onclick="event.stopPropagation();APP.editDeposit(null,\''+r.id+'\',\'#/partners\')">إيداع</button>'+
          '<button class="btn ghost" style="padding:3px 8px;font-size:10px" onclick="event.stopPropagation();APP.go(\'#/partner/'+r.id+'/'+APP.yearOf(APP.today())+'\')">تفصيل</button></div></div></div>';
  }).join('')+'</div>';
  h+='<div class="card" style="padding:11px 13px"><div class="nm">إزاي النسبة بتتحسب</div>'+
     '<div class="meta" style="line-height:1.9">إدارة الشركة بتاخد '+APP.pctFmt(APP.adminPct())+'% من الربح المحقّق ('+APP.money(APP.adminShare(splitBase))+')، والباقي ('+APP.money(APP.partnerPool(splitBase))+') بيتقسم على المساهمين بنسبة مبالغهم. مجموع النسب 100% بالظبط، ومجموع الأنصبة قد الربح بالظبط.'+
     ' وأي إيداع لمساهم بيغيّر نسبته من تاريخ الإيداع نفسه — الربح اللي قبل التاريخ بيتقسم بالنسبة القديمة، واللي بعده بالجديدة، يوم بيوم.</div></div>';
  h+='<div class="doc-pair" style="display:flex;gap:8px;margin:10px 0 4px">'+
     '<button class="btn ghost" style="flex:1" onclick="APP.printDocImage(APP.partnersDoc())">طباعة كصورة</button>'+
     '<button class="btn" style="flex:1" onclick="APP.shareDocImage(APP.partnersDoc())">إرسال كصورة</button></div>';
  h+='<button class="btn" onclick="APP.editPartner(null)">إضافة مساهم</button>';
  h+='<button class="btn ghost" onclick="APP.ptTab(\'settings\')">إعدادات المساهمين</button>';
  h+='<button class="btn ghost" onclick="APP.exportOne(\'partners\')">تصدير Excel</button>';
  if(offBase>0.05) h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px;line-height:1.8">بره حساب الفترات: '+APP.money(offBase)+' ج.م — دفعات/عقود من غير تاريخ مش داخلة في توزيع الفترات (نفس اللي مكتوب في التقفيل السنوي).</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.editPartner=function(id){
  var p = id ? (APP.db.partners||[]).filter(function(x){ return x.id===id; })[0] : null;
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(p?'تعديل مساهم':'مساهم جديد')+'</h1></div><div class="scroll">'+
    '<div class="inp"><label>الاسم</label><input class="name" id="pt-name" value="'+APP.esc(p?p.name:'')+'" placeholder="اسم المساهم"></div>'+

    '<div class="inp"><label>المبلغ</label><input type="number" id="pt-amount" value="'+(p?(+p.amount||0):'')+'" placeholder="0" oninput="APP.partnerPreview(\''+(p?p.id:'')+'\')"></div>'+
    '<div class="inp"><label>تاريخ الانضمام</label><input type="date" id="pt-amountdate" value="'+APP.esc(p?(p.amountDate||''):APP.today())+'"></div>'+
    '<div class="inp"><label>تاريخ الانتهاء (اختياري — سيبه فاضي لو مستمر)</label><input type="date" id="pt-enddate" value="'+APP.esc(p?(p.endDate||''):'')+'"></div>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin:-6px 2px 12px">نصيب المساهم من الربح بيتحسب عن الفترة اللي كان فيها مساهم فعلاً: من تاريخ الانضمام لتاريخ الانتهاء (أو لآخر الفترة). النسبة من رأس المال بتفضل على مبلغه. المساهم اللي انتهى بيفضل في الجدول بحالته «منتهي» وتاريخه، ومابيدخلش في توزيع أي فترة بعده. بيفضل في اللستة بعلامة «منتهي».</div>'+
    '<div class="inp"><label>ملاحظة</label><input id="pt-note" value="'+APP.esc(p?(p.note||''):'')+'" placeholder="اختياري"></div>'+
    '<div id="pt-pctnow" style="font-size:11px;color:#6B7A70;margin:2px 2px 12px">النسبة بتتحسب لوحدها من إجمالي المبالغ</div>'+
    '<button class="btn" onclick="APP.savePartner(\''+(p?p.id:'')+'\')">حفظ</button>'+
    (p?'<button class="btn ghost" onclick="APP.delPartner(\''+p.id+'\')">حذف</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
  APP.partnerPreview(p?p.id:'');
};
APP.partnerPreview=function(id){
  var el=document.getElementById('pt-amount'), out=document.getElementById('pt-pctnow');
  if(!el||!out) return;
  var list=APP.realPartners(), amounts=[], idx=-1, i;
  for(i=0;i<list.length;i++){ amounts.push(+list[i].amount||0); if(list[i].id===id) idx=i; }
  var val=+el.value||0;
  if(idx>=0) amounts[idx]=val; else amounts.push(val);
  var pcts=APP.partnerPcts(amounts, 100-APP.adminPct());   /* نسبة المساهم من الباقي بعد نصيب الإدارة */
  var mine=idx>=0?pcts[idx]:pcts[pcts.length-1];
  var total=amounts.reduce(function(a,b){ return a+b; },0);
  out.innerHTML='نسبته هتطلع '+APP.pctHtml(mine)+' من الباقي للمساهمين (بعد نصيب الإدارة '+APP.pctFmt(APP.adminPct())+'%) على إجمالي مبالغ '+APP.money(total)+' ج.م';
};
APP.savePartner=function(id){
  APP.ensurePartners();
  var name=(document.getElementById('pt-name').value||'').trim();
  var amount=+document.getElementById('pt-amount').value||0;
  var adEl=document.getElementById('pt-amountdate'), ntEl=document.getElementById('pt-note');
  var edEl=document.getElementById('pt-enddate');
  var amountDate=adEl?(adEl.value||'').trim():'';
  var endDate=edEl?(edEl.value||'').trim():'';
  var note=ntEl?(ntEl.value||'').trim():'';
  if(!name){ APP.toast('أدخل الاسم'); return; }
  if(endDate && amountDate && endDate<amountDate){ APP.toast('تاريخ النهاية قبل تاريخ البداية'); return; }
  var old=id? APP.db.partners.filter(function(x){ return x.id===id; })[0] : null;
  var members=[];
  if(old){
    old.name=name; old.amount=amount; old.amountDate=amountDate; old.note=note;
    if(endDate) old.endDate=endDate; else delete old.endDate;
    if(old.pct!==undefined) delete old.pct;
    if(old.members) delete old.members;
  } else {
    var np={id:APP.uid('s'), name:name, amount:amount, amountDate:amountDate, note:note};
    if(endDate) np.endDate=endDate;
    APP.db.partners.push(np);
  }
  if(APP.audit) APP.audit(old?'تعديل مساهم':'إضافة مساهم',
    name+(members.length?(' ('+members.map(function(m){return m.name;}).join(' · ')+')'):'')+' · مبلغ '+APP.money(amount)+(amountDate?(' · من '+APP.fmtDate(amountDate)):'')+
    (endDate?(' · إلى '+APP.fmtDate(endDate)+' (تصفية)'):'')+(note?(' · '+note):''),
    old?old.id:null);
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظ'); APP.VIEWS.partners();
};
APP.delPartner=function(id){
  APP.db.partners=(APP.db.partners||[]).filter(function(x){ return x.id!==id; });
  APP.save(); APP.closeOverlay(); APP.toast('اتحذف'); APP.VIEWS.partners();
};

/* ---------- warranty ---------- */
APP.warrantyEnd=function(k){
  if(!k.date || !(+k.warrantyMonths||0)) return '';
  return APP.addMonths(k.date, +k.warrantyMonths);
};
APP.warrantyRows=function(daysAhead){
  var today=APP.today(), out=[];
  APP.db.contracts.forEach(function(k){
    var end=APP.warrantyEnd(k);
    if(!end) return;
    var left=APP.diffDays(today, end);
    if(daysAhead!==undefined && left>daysAhead) return;
    var c=APP.customerOf(k.customerId);
    out.push({cid:k.customerId, name:c?c.name:'', item:k.item||'', sale:k.date, months:+k.warrantyMonths||0,
              end:end, left:left});
  });
  return out.sort(function(a,b){ return a.left-b.left; });
};
APP.VIEWS.repWarranty=function(){
  var all=APP.warrantyRows(), soon=all.filter(function(r){ return r.left>=0 && r.left<=60; });
  var expired=all.filter(function(r){ return r.left<0; });
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'الضمانات', sub:'قربت تخلص ومخلّصة'});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi gold"><div class="lbl">بتخلص خلال ٦٠ يوم</div><div class="val">'+soon.length+'</div></div>'+
     '<div class="kpi red"><div class="lbl">خلصت</div><div class="val">'+expired.length+'</div></div>'+
     '<div class="kpi green"><div class="lbl">سارية</div><div class="val">'+all.filter(function(r){return r.left>60;}).length+'</div></div>'+
     '<div class="kpi"><div class="lbl">إجمالي العقود</div><div class="val">'+APP.db.contracts.length+'</div></div>'+
     '</div>';
  function tbl(title, rows){
    if(!rows.length) return '<div class="sectionhead"><h2>'+title+'</h2></div><div class="card"><div class="empty">مفيش</div></div>';
    return '<div class="sectionhead"><h2>'+title+'</h2></div><div class="card"><table><thead><tr><th>العميل</th><th>الصنف</th><th>ينتهي</th><th>الباقي</th></tr></thead><tbody>'+
      rows.map(function(r){
        var txt = r.left<0 ? 'خلص' : (r.left+' يوم');
        var col = r.left<0 ? '#9AA69D' : (r.left<=60?'#B3261E':'#1B6B3A');
        return '<tr onclick="APP.go(\'#/customer/'+r.cid+'\')"><td>'+APP.esc(r.name)+'</td><td>'+APP.esc(r.item)+'</td>'+
          '<td class="num">'+APP.fmtDate(r.end)+'</td><td class="num" style="color:'+col+';font-weight:700">'+txt+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }
  h+=tbl('قربت تخلص (٦٠ يوم)', soon);
  h+=tbl('خلصت', expired.slice(0,40));
  h+='<button class="btn" onclick="APP.exportOne(\'warranty\')">تصدير Excel</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* ---------- bulk reminders ---------- */
APP.VIEWS.remindAll=function(){
  var list=[];
  APP.db.customers.forEach(function(c){
    var st=APP.customerState(c);
    if(st.overdueAmt>0.5) list.push({c:c, st:st});
  });
  list.sort(function(a,b){ return b.st.overdueAmt-a.st.overdueAmt; });
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'التذكيرات', sub:list.length+' متأخر · '+APP.preDueList().length+' قبل الميعاد'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:12px 13px"><div style="font-size:12px;line-height:1.7;color:#3E4C43">كل عميل ليه نص جاهز باسمه ومبلغه. اضغط "واتساب" وتبعتله على طول، أو "نسخ" لو هتبعتها من رقم تاني.</div></div>';
  h+=APP.preDueBlock();
  h+='<div class="sectionhead"><h2>المتأخرات</h2></div>';
  h+='<div class="card">'+list.map(function(r,i){
    return '<div style="padding:11px 13px;border-bottom:1px solid #F1F4F1">'+
      '<div style="display:flex;align-items:center;gap:10px">'+
        '<div class="av">'+APP.PERSON+'</div>'+
        '<div style="flex:1" onclick="APP.go(\'#/customer/'+r.c.id+'\')"><div class="nm">'+APP.esc(r.c.name)+'</div><div class="meta">متأخر '+APP.money(r.st.overdueAmt)+' · '+r.st.overdueCount+' قسط</div></div>'+
      '</div>'+
      '<div style="display:flex;gap:6px;margin-top:8px">'+
        '<button class="m" onclick="APP.whatsapp(\''+r.c.id+'\')">واتساب</button>'+
        '<button class="m" onclick="APP.callCustomer(\''+r.c.id+'\')">اتصال</button>'+
        '<button class="m" onclick="APP.copyReminder(\''+r.c.id+'\')">نسخ النص</button>'+
        '<button class="m" onclick="APP.go(\'#/customer/'+r.c.id+'\')">الملف</button>'+
      '</div></div>';
  }).join('')+'</div>';
  h+='<button class="btn ghost" onclick="APP.copyAllReminders()">نسخ نصوص كل المتأخرين</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.copyReminder=function(cid){
  var t=APP.reminderText(cid);
  if(window.A && A.copyText){ A.copyText(t); APP.toast('اتنسخ'); }
  else APP.toast('النسخ على الأندرويد بس');
};
APP.copyAllReminders=function(){
  var all=[];
  APP.db.customers.forEach(function(c){
    var st=APP.customerState(c);
    if(st.overdueAmt>0.5) all.push(APP.reminderText(c.id));
  });
  var txt=all.join('\n\n————————\n\n');
  if(window.A && A.copyText){ A.copyText(txt); APP.toast('اتنسخ '+all.length+' رسالة'); }
  else APP.toast('النسخ على الأندرويد بس');
};

/* ---------- import / print ---------- */
APP.importData=function(input){
  var f=input.files && input.files[0];
  if(!f) return;
  var rd=new FileReader();
  rd.onload=function(){
    try{
      var obj=JSON.parse(rd.result);
      APP.applyImportedData(obj);
      APP.toast('اتحمّلت البيانات');
      APP.go('#/home');
    }catch(e){ APP.toast('الملف مش صالح'); }
  };
  rd.onerror=function(){ APP.toast('مش قادر أقرا ملف البيانات'); };
  rd.readAsText(f);
};
APP.printPage=function(){ if(window.print) window.print(); else APP.toast('الطباعة غير متاحة'); };
})();
