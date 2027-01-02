/* Al-Taysir — التقفيل الدوري: تقفيل سنوي (بيقفل السنة) + تقرير كل ٣ شهور بنفس الشكل بالحرف + تسويات السنوات المقفولة */
(function(){
'use strict';
var APP=window.APP;

function pad(n){ return n<10?('0'+n):(''+n); }
function daysIn(y,m){ return new Date(y,m,0).getDate(); }
var QN=['الأول','التاني','التالت','الرابع'];

/* حدود الفترة: سنة كاملة (q=0) أو ربع (q=1..4) */
APP.periodRange=function(year,q){
  year=+year; q=+q||0;
  if(!q) return {year:year, q:0, from:year+'-01-01', to:year+'-12-31', label:'سنة '+year, months:12};
  var m0=(q-1)*3+1, m1=m0+2;
  return {year:year, q:q, from:year+'-'+pad(m0)+'-01', to:year+'-'+pad(m1)+'-'+pad(daysIn(year,m1)),
          label:'الربع '+QN[q-1]+' '+year, months:3};
};

/* تسويات على سنوات مقفولة: بتتسجل بتاريخ في سنة مفتوحة وبتحمل السنة اللي بتتصحح */
APP.settlementsIn=function(from,to){
  return APP.round2((APP.db.settlements||[]).reduce(function(a,s){
    return (s.date>=from && s.date<=to) ? a+(+s.amount||0) : a; },0));
};
APP.settlementsList=function(from,to){
  return (APP.db.settlements||[]).filter(function(s){ return s.date>=from && s.date<=to; })
    .sort(function(a,b){ return a.date<b.date?-1:1; });
};

/* حالة العقد لحد تاريخ معيّن (مش النهاردة) — للأرصدة والمتأخر آخر الفترة */
/* نفس محرك كارت العقد بالحرف، بس على تاريخ معين: بنشيل الدفعات اللي بعد التاريخ
   وبنخلي «النهارده» هو التاريخ ده، عشان الرصيد والمتأخر يطلعوا بنفس قواعد الكارت. */
APP.stateAsOf=function(k, asOf){
  var st;
  if(!asOf || asOf===APP.today()){
    st=APP.contractState(k);
  } else {
    var realToday=APP.today, realPays=APP.db.payments;
    try{
      APP.today=function(){ return asOf; };
      APP.db.payments=realPays.filter(function(p){
        var d=p.date||APP.regDateOf(k); return !d || d<=asOf;
      });
      st=APP.contractState(k);
    } finally {
      APP.today=realToday;
      APP.db.payments=realPays;
    }
  }
  return {overdue:st.overdue, overdueAmt:st.overdueAmt, balance:st.balance,
          credit:(st.credit||0), paid:st.paid, total:st.total};
};

/* إحصائيات فترة — نفس قواعد yearStats بالحرف (الدفعة اللي من غير تاريخ بتتحسب على تاريخ العقد) */
APP.periodStats=function(from,to){
  var out={from:from, to:to, contracts:0, contractsValue:0, deposits:0, collected:0, realized:0,
           balanceEnd:0, expected:0, paymentsCount:0, expenses:0, netAfterExpenses:0,
           settlements:0, netFinal:0, undatedCount:0, undatedCollected:0,
           cashDeposits:0, cashCollected:0, cashExpenses:0, cashWithdrawals:0, cash:0,
           capital:0, assets:0, creditEnd:0, asOf:null, asOfClamped:false,
           overdueAmt:0, overdueCount:0, overdueCustomers:0, _odCust:{}};
  var inR=function(d){ return !!d && d>=from && d<=to; };
  /* تاريخ حساب واحد: آخر الفترة لو عدّت، والنهارده لو الفترة لسه مفتوحة.
     الرصيد والمتأخر بيتحسبوا بيه، عشان شاشة التقفيل وكارت العميل يقولوا نفس الرقم. */
  var asOf = (to < APP.today()) ? to : APP.today();
  out.asOf = asOf; out.asOfClamped = (asOf !== to);
  var byId={}; (APP.db.contracts||[]).forEach(function(k){ byId[k.id]=k; });
  (APP.db.contracts||[]).forEach(function(k){
    var regD=APP.regDateOf(k);
    if(inR(regD)){
      out.contracts++;
      out.contractsValue=APP.round2(out.contractsValue+(+k.total||0));
      out.deposits=APP.round2(out.deposits+(+k.deposit||0));
    }
    if(!regD || regD>to) return;
    var paidIn=0;
    (APP.db.payments||[]).forEach(function(p){
      if(p.contractId!==k.id) return;
      if(p.date && p.date>to) return;
      var pd=p.date||regD;
      if(inR(pd)) paidIn+=+p.amount||0;
    });
    /* الربح بقى بيتحسب على تاريخ استحقاق الأقساط اللي الدفعات غطتها — شوف APP.realizedIn تحت */
    /* نفس محرك كارت العقد بالحرف: الخصم والتعديلات وترتيب الدفعات — مش الإجمالي الأساسي */
    var od=APP.stateAsOf(k, asOf);
    out.balanceEnd=APP.round2(out.balanceEnd+od.balance);
    out.creditEnd=APP.round2(out.creditEnd+(od.credit||0));
    out.expected=APP.round2(out.expected+od.balance*APP.rateOf(k));
    if(od.overdueAmt>0.005){ out.overdueAmt=APP.round2(out.overdueAmt+od.overdueAmt); out.overdueCount+=od.overdue; out._odCust[k.customerId]=1; }
  });
  out.realized=APP.realizedIn(from,to);
  (APP.db.payments||[]).forEach(function(p){
    var undated=!p.date;
    var pd=p.date || (byId[p.contractId]? APP.regDateOf(byId[p.contractId]) : '');
    if(!inR(pd)) return;
    out.paymentsCount++;
    out.collected=APP.round2(out.collected+(+p.amount||0));
    if(undated){ out.undatedCount++; out.undatedCollected=APP.round2(out.undatedCollected+(+p.amount||0)); }
  });
  out.expenses=APP.round2((APP.db.expenses||[]).reduce(function(a,e){ return inR(e.date)? a+(+e.amount||0) : a; },0));
  var cash=APP.cashLedger(to<APP.today()?to:APP.today());
  out.cash=cash.balance; out.cashAsOf=cash.asOf; out.cashChecked=!!cash.lastCount;
  out.cashWithdrawals=(APP.db.withdrawals||[]).reduce(function(a,w){ return w.date&&w.date<=to?APP.round2(a+(+w.amount||0)):a; },0);
  out.overdueCustomers=Object.keys(out._odCust||{}).length;
  delete out._odCust;
  /* رأس المال بيتحسب بتاريخ الفترة: الترحيلات اللي بتاريخ لاحق (١/١ من السنة الجديدة) مش بتدخل في رأس مال سنة سابقة.
     والمبالغ المجدولة (التزامات) مش رأس مال أصلًا — فهي مش داخلة هنا. */
  out.capital=APP.round2((APP.db.partners||[]).reduce(function(a,x){
    return a+(APP.partnerCapitalAt ? APP.partnerCapitalAt(x, to) : (+x.amount||0)); },0));
  out.assets=APP.round2(out.cash+out.balanceEnd-out.creditEnd);
  out.settlements=APP.settlementsIn(from,to);
  out.netAfterExpenses=APP.round2(out.realized-out.expenses);
  out.netFinal=APP.round2(out.netAfterExpenses+out.settlements);
  return out;
};

/* ---------- توزيع الربح على المساهمين ----------
   القاعدة اللي أحمد وافق عليها:
   - اللي بيتوزع هو ربح الفترة بعد خصم مصروفات نفس الفترة.
   - نصيب المساهم من تاريخ دخوله بس: اللي قبل تاريخه مش من حقه ولا عليه،
     لا في أرباح ولا في مصروفات.
   التنفيذ: الفترة بتتقسم على تواريخ دخول المساهمين، وكل مساحة زمنية بيتحسب لها
   أرباحها ومصروفاتها لوحدها من تاريخ الحركات نفسها، وبتتوزع على الموجودين فيها
   بنسبة مبالغهم. يعني الحساب يوم بيوم — مش ربح سنة واحدة مقسوم بالنسبة. */
/* نفس طريقة periodStats بالحرف: بنجمع دفعات كل عقد الأول وبعدين نضرب في نسبته ونقرّب مرة واحدة */
/* ربح الفترة على تاريخ استحقاق الأقساط — نفس الدالة اللي في core (مصدر واحد للحساب) */
function realizedIn(from, to){ return APP.realizedIn(from, to); }
function expensesIn(from, to){
  return APP.round2((APP.db.expenses||[]).reduce(function(a,e){
    return (e.date && e.date>=from && e.date<=to) ? APP.round2(a+(+e.amount||0)) : a;
  },0));
}

APP.profitSplit=function(from, to){
  var P=APP.realPartners();
  var days=Math.round((APP.parse(to)-APP.parse(from))/86400000)+1;
  var out={base:0, days:days, partners:[], segments:[], incomplete:false, reasons:[], method:'days'};
  var netIn=function(){ return APP.round2(realizedIn(from,to)-expensesIn(from,to)); };
  if(!P.length){ out.incomplete=true; out.reasons.push('مفيش مساهمين مسجلين'); out.base=netIn(); return out; }
  var active=[], noAmt=[], noDate=[];
  P.forEach(function(p){
    var amt=APP.partnerAmount(p), d=p.amountDate||'', e=p.endDate||'';
    if(amt<=0){ noAmt.push(p.name||'مساهم من غير مبلغ'); return; }
    if(!d) noDate.push(p.name||'مساهم');
    /* تاريخ النهاية (تصفية المساهم): نصيبه بيقف عنده وبيخرج من التوزيع اللي بعده */
    active.push({p:p, amt:amt, from:(d && d>from ? d : from), to:(e && e<to ? e : to), endDate:e});
  });
  if(noAmt.length){ out.incomplete=true; out.reasons.push('مبالغ ناقصة: '+noAmt.join(' · ')); }
  if(noDate.length){ out.incomplete=true; out.reasons.push('تاريخ دخول مش مسجل (اتحسب من أول الفترة): '+noDate.join(' · ')); }
  if(!active.length){
    out.incomplete=true;
    out.base=netIn();
    out.reasons.push('مفيش مبالغ مسجلة للمساهمين');
    out.partners=P.map(function(p){
      return {id:p.id, name:p.name, amount:APP.round2(+p.amount||0), amountDate:p.amountDate||'',
              days:0, share:0, pct:0, incomplete:true};
    });
    return out;
  }
  var mgmtTotal=0;
  var cuts=[from];
  active.forEach(function(a){
    if(a.from>from && a.from<=to && cuts.indexOf(a.from)<0) cuts.push(a.from);
    /* نقطة خروج المساهم: اليوم اللي بعد تاريخ نهايته */
    if(a.to<to){
      var nx=APP.iso(new Date(APP.parse(a.to).getTime()+86400000));
      if(nx>from && nx<=to && cuts.indexOf(nx)<0) cuts.push(nx);
    }
  });
  /* كل إيداع بيفتح مساحة جديدة من تاريخه: النسبة بتتغيّر من يوم الإيداع، مش بأثر رجعي */
  (APP.db.deposits||[]).forEach(function(d){
    if(d.date && d.date>from && d.date<=to && cuts.indexOf(d.date)<0) cuts.push(d.date);
  });
  cuts.sort();
  var shares={}; active.forEach(function(a){ shares[a.p.id]=0; });
  var totalBase=0;
  for(var i=0;i<cuts.length;i++){
    var segFrom=cuts[i];
    if(segFrom>to) break;
    var segTo=(i+1<cuts.length) ? APP.iso(new Date(APP.parse(cuts[i+1]).getTime()-86400000)) : to;
    if(segTo>to) segTo=to;
    if(segTo<segFrom) continue;
    var segReal=realizedIn(segFrom, segTo);
    var segExp=expensesIn(segFrom, segTo);
    var segBase=APP.round2(segReal-segExp);
    totalBase=APP.round2(totalBase+segBase);
    /* نصيب إدارة الشركة بيتخصم من كل فترة الأول، والباقي بيتقسم على الموجودين فيها */
    var segMgmt=APP.round2(segBase*APP.adminPct()/100);
    var segPool=APP.round2(segBase-segMgmt);
    mgmtTotal=APP.round2(mgmtTotal+segMgmt);
    var act=active.filter(function(a){ return a.from<=segFrom && segFrom<=a.to; });
    var caps={}, capA=0;
    act.forEach(function(a){
      var c=APP.partnerCapitalAt(a.p, segFrom);
      caps[a.p.id]=c; capA=APP.round2(capA+c);
    });
    act.forEach(function(a){ if(capA>0 && caps[a.p.id]>0) shares[a.p.id]=APP.round2(shares[a.p.id]+segPool*(caps[a.p.id]/capA)); });
    out.segments.push({
      from:segFrom, to:segTo,
      days:Math.round((APP.parse(segTo)-APP.parse(segFrom))/86400000)+1,
      realized:segReal, expenses:segExp, base:segBase, mgmt:segMgmt, pool:segPool,
      partners:act.map(function(a){ return a.p.name||'مساهم'; })
    });
  }
  out.base=totalBase;
  out.mgmt=APP.round2(mgmtTotal);
  out.pool=APP.round2(totalBase-mgmtTotal);
  /* ضبط فرق التقريب على أكبر حصة عشان مجموع الحصص + نصيب الإدارة = الربح القابل للتوزيع */
  var sum=0; Object.keys(shares).forEach(function(k){ sum=APP.round2(sum+shares[k]); });
  var diff=APP.round2(out.pool-sum);
  if(Math.abs(diff)>=0.01){
    /* الفرق بيتظبط على أكبر حصة من اللي لسه موجودين آخر الفترة — مش على مساهم خرج */
    var cand=active.filter(function(a){ return a.to>=to; });
    if(!cand.length) cand=active;
    var big=cand.slice().sort(function(a,b){ return shares[b.p.id]-shares[a.p.id]; })[0];
    if(big) shares[big.p.id]=APP.round2(shares[big.p.id]+diff);
  }
  var capAll=P.reduce(function(x,p){ return APP.round2(x+APP.partnerAmount(p)); },0);
  var today=APP.today();
  out.partners=P.map(function(p){
    var amt=APP.partnerAmount(p), a=active.filter(function(x){ return x.p.id===p.id; })[0];
    var dcount=a? (Math.round((APP.parse(a.to)-APP.parse(a.from))/86400000)+1) : 0;
    if(dcount<0) dcount=0;
    var endDate=p.endDate||'';
    return {id:p.id, name:p.name, amount:amt, amountDate:p.amountDate||'', endDate:endDate,
            ended:!!(endDate && endDate<today), days:Math.max(0,dcount),
            share:shares[p.id]||0, pct:(capAll>0 && amt>0)? APP.round2(amt/capAll*(100-APP.adminPct())) : 0, incomplete:!a};
  });
  return out;
};

/* صفوف شاشة التوزيع (حصة + مسحوبات الفترة + مسحوب من البداية) */
APP.partnerSplitRows=function(from, to){
  var sp=APP.profitSplit(from, to);
  var rows=sp.partners.map(function(x){
    var wd=APP.round2((APP.db.withdrawals||[]).filter(function(w){
      return w.partnerId===x.id && w.date>=from && w.date<=to; }).reduce(function(a,w){ return a+(+w.amount||0); },0));
    var wdAll=APP.round2((APP.db.withdrawals||[]).filter(function(w){
      return w.partnerId===x.id && (!w.date || w.date<=to); }).reduce(function(a,w){ return a+(+w.amount||0); },0));
    var wdS=APP.wdSplitTotals(x.id, from, to);
    return {id:x.id, name:x.name, amount:x.amount, pct:x.pct, amountDate:x.amountDate, days:x.days,
            endDate:x.endDate||'', ended:!!x.ended,
            share:x.share, withdrawn:wd, withdrawnAll:wdAll, net:APP.round2(x.share-wd), incomplete:x.incomplete,
            wdProfit:wdS.profit, wdCapital:wdS.capital};
  });
  /* النسبة الفعلية لكل مساهم = نصيبه من ربح الفترة ÷ الباقي للمساهمين (مش وزن رأس المال).
     مجموعها ١٠٠٪ بالظبط: فرق التقريب على أكبر حصة. */
  (function(){
    var pool=APP.round2(sp.pool===undefined? sp.base : sp.pool);
    var sumP=0;
    rows.forEach(function(r){ r.effPct=pool>0.005? APP.round2((+r.share||0)/pool*100) : 0; sumP=APP.round2(sumP+r.effPct); });
    if(rows.length && pool>0.005){
      var d=APP.round2(100-sumP);
      if(Math.abs(d)>=0.005){
        var big=rows.slice().sort(function(a,b){ return (+b.share||0)-(+a.share||0); })[0];
        big.effPct=APP.round2(big.effPct+d);
      }
    }
  })();
  /* سطر إدارة الشركة الأول — نسبتها من الربح، والباقي على المساهمين.
     مسحوباتها بتتخصم من نصيبها هي، مش من نصيب المساهمين. */
  var mgRow=APP.mgmtRow(0, from, to);
  mgRow.share=APP.round2(sp.mgmt||0); mgRow.pct=APP.adminPct(); mgRow.days=0;
  (function(){ var wdS=APP.wdSplitTotals(APP.MGMT_ID, from, to); mgRow.wdProfit=wdS.profit; mgRow.wdCapital=wdS.capital; })();
  mgRow.net=APP.round2(mgRow.share-mgRow.withdrawn); mgRow.incomplete=false;
  rows=[mgRow].concat(rows);
  return {rows:rows, incomplete:sp.incomplete, reasons:sp.reasons, base:sp.base, days:sp.days,
          segments:sp.segments, mgmt:sp.mgmt||0, pool:(sp.pool===undefined?sp.base:sp.pool)};
};

/* لقطة التقفيل: أول ما تقفل سنة، أرقامها بتتحفظ. بعد كده الشاشة بتعرض اللقطة،
   فمش ممكن حركة تتسجل بعد القفل تغيّر أرقام سنة اتقفلت. */
APP.closingSnap=function(y){
  var c=(APP.db.settings||{}).closingSnaps||{};
  var s=c[+y];
  return (s && s.s)? s : null;
};
/* اللقطة المحفوظة تبقى للأرشيف لما السنة تتفتح، مش مصدر لأرقامها الحية. */
APP.lockedClosingSnap=function(y){
  return APP.isYearLocked(y)?APP.closingSnap(y):null;
};
APP.closingSourceLabel=function(locked, snapAt){
  if(!locked) return 'أرقام الدفاتر الحالية';
  if(!snapAt) return 'سنة مقفولة — مفيش تاريخ لقطة قفل متاح';
  var d=new Date(snapAt);
  return 'لقطة القفل المحفوظة'+(isNaN(d.getTime())?'':' بتاريخ '+APP.fmtDate(APP.iso(d)));
};
/* تفاصيل أسماء الإدارة بنفس حسبة الشاشة الحالية، لكن مسحوبات الفترة فقط. */
APP.closingAdminDetails=function(rows, from, to){
  var mg=(rows||[]).filter(function(x){ return x.isMgmt; })[0];
  if(!mg || !APP.adminMembers) return [];
  var names=APP.adminMembers(), used=0;
  return names.map(function(n,i){
    var share=(i===names.length-1)?APP.round2(mg.share-used):APP.round2(mg.share/names.length);
    used=APP.round2(used+share);
    var wd=APP.adminMemberWithdrawnIn(n.id,from,to);
    return {name:n.name, share:share, withdrawn:wd, net:APP.round2(share-wd)};
  });
};
APP.saveClosingSnap=function(y){
  y=+y; if(!y) return null;
  if(!APP.db.settings) APP.db.settings={};
  if(!APP.db.settings.closingSnaps) APP.db.settings.closingSnaps={};
  var r=APP.periodRange(y,0);
  var s=APP.periodStats(r.from,r.to);
  var clean={};
  Object.keys(s).forEach(function(k){ if(k!=='_odCust') clean[k]=s[k]; });
  var pr=APP.partnerSplitRows(r.from, r.to);
  APP.db.settings.closingSnaps[y]={at:new Date().toISOString(), s:clean,
    partners:pr.rows, splitIncomplete:pr.incomplete, splitReasons:pr.reasons,
    splitBase:pr.base, splitSegments:pr.segments||[], adminDetails:APP.closingAdminDetails(pr.rows,r.from,r.to)};
  return APP.db.settings.closingSnaps[y];
};

/* نموذج التقفيل: نفس البنود ونفس الترتيب للسنوي والربع */
/* بند «ترحيل»: مجموع حركات نوع diff جوه الفترة — بند مستقل، مش ربح ومش داخل في التوزيع */
APP.carryIn=function(from,to){
  var sum=0;
  try{
    APP.cashLedger(to).rows.forEach(function(r){
      if(r.type==='diff' && r.date>=from && r.date<=to) sum=APP.round2(sum+(+r.change||0));
    });
  }catch(e){}
  return APP.round2(sum);
};
APP.closingModel=function(year,q){
  var r=APP.periodRange(year,q);
  var isAnnual=!r.q, locked=isAnnual && APP.isYearLocked(r.year);
  var snap=isAnnual? APP.lockedClosingSnap(r.year) : null;
  var s=snap? snap.s : APP.periodStats(r.from,r.to);
  var cap=(APP.db.partners||[]).reduce(function(a,p){ return a+(+p.amount||0); },0);
  var pct=cap>0? APP.round2(s.realized/cap*100) : null;
  var pr=(snap && snap.partners)?
    {rows:snap.partners, incomplete:!!snap.splitIncomplete, reasons:snap.splitReasons||[], base:(snap.splitBase!=null?snap.splitBase:s.netAfterExpenses), days:null, segments:snap.splitSegments||[]} :
    APP.partnerSplitRows(r.from, r.to);
  var partners=pr.rows;
  var kpis=[
    {lbl:'صافي الربح المحقّق', val:APP.money(s.realized), note:'الربح من المحصّل', tone:'green'},
    {lbl:'المحصّل', val:APP.money(s.collected), note:s.paymentsCount+' دفعة', tone:''},
    {lbl:'النقدي المتاح', val:APP.money(s.cash), note:'من سجل الخزنة · '+APP.fmtDate(s.cashAsOf), tone:'green'},
    {lbl:'متبقي على العملاء', val:APP.money(s.balanceEnd), note:(s.asOf? ('حتى '+APP.fmtDate(s.asOf)) : 'آخر الفترة')+(s.overdueAmt>0.005? (' · منه متأخر '+APP.money(s.overdueAmt)) : ' · مفيش متأخر'), tone:'red'},
    {lbl:'مصروفات الفترة', val:APP.money(s.expenses), note:'بند منفصل', tone:''},
    {lbl:'الصافي بعد المصروفات والتسويات', val:APP.money(s.netFinal),
     note:(Math.abs(s.settlements)>0.005? ('بعد تسويات '+APP.money(s.settlements)) : 'مفيش تسويات'), tone:'green'}
  ];
  var rows=[
    ['عدد العقود', s.contracts, ''],
    ['قيمة العقود', APP.money(s.contractsValue), ''],
    ['المقدمات اللي دخلت', APP.money(s.deposits), ''],
    ['محصّل من الأقساط', APP.money(s.collected), ''],
    ['منها دفعات من غير تاريخ (اتحسبت على سنة العقد)', APP.money(s.undatedCollected)+' · '+s.undatedCount+' دفعة', (s.undatedCount?'gold':'')],
    ['صافي الربح المحقّق', APP.money(s.realized), 'green'],
    ['مصروفات الفترة', APP.money(s.expenses), 'red'],
    ['صافي بعد المصروفات', APP.money(s.netAfterExpenses), 'green'],
    ['الربح القابل للتوزيع (بعد المصروفات)', APP.money(pr.base), 'green', 'ربح كل فترة بعد خصم مصروفات نفس الفترة؛ التسويات بتظهر كبند لوحدها ومش بتتوزع'],
    ['نصيب إدارة الشركة ('+APP.pctFmt(APP.adminPct())+'%)', APP.money(pr.mgmt!==undefined?pr.mgmt:APP.adminShare(pr.base)), '', 'نسبة من الربح المحقّق — قابلة للتعديل من إعدادات المساهمين'],
    ['الباقي للمساهمين بنسب مبالغهم', APP.money(pr.pool!==undefined?pr.pool:APP.partnerPool(pr.base)), 'green'],
    ['تسويات من سنوات مقفولة', APP.money(s.settlements), (Math.abs(s.settlements)>0.005?'gold':'')],
    (Math.abs(APP.carryIn(r.from,r.to))>0.005 ? ['ترحيل (فرق تسوية دفتر الخزنة)', APP.money(APP.carryIn(r.from,r.to)), 'gold', 'مش ربح ومش بيتوزع — فرق تسوية بين معادلة التمويل والخزنة المسجلة'] : null),
    ['الصافي بعد المصروفات والتسويات', APP.money(s.netFinal), 'green'],
    ['ربح متوقع (معلومة)', APP.money(s.expected), 'gold'],
    ['النقدي المتاح', APP.money(s.cash), (s.cash<0?'red':'green'), 'من سجل الخزنة لحد '+APP.fmtDate(s.cashAsOf)+(s.cashChecked?'':' · لسه مفيش مطابقة نقد فعلي')],
    ['متبقي على العملاء'+(s.asOf?(' حتى '+APP.fmtDate(s.asOf)):''), APP.money(s.balanceEnd), 'red'],
    ['منه متأخر حتى نفس التاريخ', APP.money(s.overdueAmt)+' · '+s.overdueCount+' قسط', (s.overdueAmt>0.005?'red':''), s.overdueCustomers+' عميل عليهم متأخر'],
    ['رصيد للعملاء (دفع زيادة)', APP.money(s.creditEnd||0), ((s.creditEnd||0)>0.005?'gold':''), 'بند مستقل — مش بيتسوّى تلقائيًا'],
    ['إجمالي أصول النشاط (نقدي + أرصدة − رصيد دائن)', APP.money(s.assets), 'green'],
    ['رأس مال المساهمين', APP.money(s.capital), '', 'قيمة المساهمات المسجلة + الأرباح اللي اترحّلت لرأس المال؛ النقد اللي دخل فعلاً بيتسجل في الخزنة'],
    (function(){ var rl=APP.distRollTotalUntil(r.to); return rl>0.005 ? ['منها أرباح مرحّلة لرأس المال', APP.money(rl), 'gold', 'ترحيل أنصبة المساهمين من توزيعات سابقة — مش كاش'] : null; })(),
    (function(){ var pr=APP.payableRemainingAll(); return pr>0.005 ? ['أرباح مستحقة غير مدفوعة (التزام)', APP.money(pr), 'red', 'أقساط أرباح مجدولة لسه ما اتدفعتش — بتتسدد من شاشة التقفيل'] : null; })(),
    ['مسحوبات المساهمين من البداية', APP.money(s.cashWithdrawals), '', 'كل اللي اتسحب لحد آخر الفترة'],
    ['عائد رأس المال على الفترة', (pct===null?'—':(pct+'%')), '', (cap>0? (APP.money(s.realized)+' ربح على رأس مال '+APP.money(cap)) : 'مفيش مساهمين مسجلين')]
  ];
  rows=rows.filter(function(x){ return !!x; });
  return {range:r, s:s, kpis:kpis, rows:rows, partners:partners, cap:cap, locked:locked, isAnnual:isAnnual, year:r.year, q:r.q, snapshotAt:(snap?snap.at:null),
          splitIncomplete:pr.incomplete, splitReasons:pr.reasons||[], distributable:pr.base,
          splitSegments:pr.segments||[],
          adminDetails:snap?(Array.isArray(snap.adminDetails)?snap.adminDetails:[]):APP.closingAdminDetails(partners,r.from,r.to),
          adminDetailsUnavailable:!!(snap && !Array.isArray(snap.adminDetails))};
};

/* ================= توزيع أرباح السنة: مستحق بجدول + ترحيل لرأس المال ================= */
/* قرار أحمد (٢ يناير ٢٠٢٧): نصيب إدارة الشركة يفضل «مستحق» ويتجدول على ٣ شهور بحد أقصى،
   ونصيب المساهمين يترحّل لرأس المال (إعادة تدوير) بدل ما يتدفع كاش.
   الترحيل بيتسجل إيداع بتاريخ ١/١ من السنة اللي بعدها، فمبيغيّرش توزيع السنة المقفولة،
   وبيزوّد نسبة المساهم في السنوات اللي بعدها. السداد بيتسجل حركة خزنة «سداد أرباح مستحقة». */
APP.DIST_MAX_MONTHS=3;
APP.distList=function(){ if(!Array.isArray(APP.db.distributions)) APP.db.distributions=[]; return APP.db.distributions; };
APP.payableList=function(){ if(!Array.isArray(APP.db.payables)) APP.db.payables=[]; return APP.db.payables; };
APP.distOf=function(year){ return APP.distList().filter(function(d){ return +d.year===+year; })[0]||null; };
/* تواريخ أقساط المستحق.
   الافتراضي: أول ٣ شهور بعد تاريخ التنفيذ.
   وللمساهم اللي بيتصفّى (ليه تاريخ نهاية) خيارين:
   (أ) «نفس يوم آخر عقد» — الجدول بيمشي على نفس يوم الشهر اللي خرج فيه، من الشهر اللي بعده.
   (ب) «يبدأ من تاريخ آخر عقد» — أول قسط في يوم خروجه نفسه، وبعده شهري. */
APP.distStartOf=function(year, row, mode){
  var n=APP.DIST_MAX_MONTHS, end=(row&&row.endDate)?row.endDate:'';
  var out=[], i;
  if(end && mode==='fromEnd'){ for(i=0;i<n;i++) out.push(APP.addMonths(end,i)); return out; }
  if(end){ for(i=1;i<=n;i++) out.push(APP.addMonths(end,i)); return out; }
  return APP.distDues(APP.today(), n);
};
/* تواريخ أقساط المستحق: أول ٣ شهور بعد تاريخ التنفيذ */
APP.distDues=function(from, n){
  var d=String(from||APP.today()), y=+d.slice(0,4), mo=+d.slice(5,7), out=[];
  var start=(mo>=12) ? (y+1)+'-01-01' : y+'-'+('0'+(mo+1)).slice(-2)+'-01';
  for(var i=0;i<n;i++) out.push(APP.addMonths(start,i));
  return out;
};
/* اختيار كل مستفيد: «ترحيل لرأس المال» أو «جدولة مستحق». الافتراضي: المساهم → ترحيل،
   والإدارة والمساهم اللي بيتصفّى → مستحق. الاختيار بيتحفظ في الجلسة لحد التنفيذ. */
APP._distPick={};
APP.distPickKey=function(year,id){ return year+':'+id; };
APP._distStart={};
APP.distSetStart=function(year,id,mode){
  year=+year;
  APP._distStart[APP.distPickKey(year,id)] = (mode==='fromEnd'?'fromEnd':'afterEnd');
  if(APP.VIEWS.closing) APP.VIEWS.closing(year,0);
};
APP.distSetAction=function(year,id,action){
  year=+year;
  var p=APP.distPlan(year);
  var row=null;
  if(p.mgmt && String(p.mgmt.id)===String(id)) row=p.mgmt;
  else row=p.partners.filter(function(x){ return String(x.id)===String(id); })[0];
  if(!row) return;
  if(row.isMgmt && action==='capital'){
    APP.toast('إدارة الشركة مالهاش رأس مال — سيبها مستحقة');
    return;
  }
  APP._distPick[APP.distPickKey(year,id)]=action;
  if(APP.VIEWS.closing) APP.VIEWS.closing(year,0);
};
APP.distPlan=function(year){
  year=+year;
  var m=APP.closingModel(year,0), prs=m.partners||[];
  var plan={year:year, base:APP.round2(m.distributable||0), mgmt:null, partners:[],
            rollTotal:0, payableTotal:0, applied:!!APP.distOf(year)};
  prs.forEach(function(r){
    var net=APP.round2(r.net||0);
    var row={id:r.id, name:r.name, isMgmt:!!r.isMgmt, share:APP.round2(r.share||0),
             withdrawn:APP.round2(r.withdrawn||0), net:net, ended:!!(r.endDate&&r.endDate!==''),
             endDate:r.endDate||'', startMode:(APP._distStart[APP.distPickKey(year,r.id)]||'afterEnd'), action:'none'};
    var pick=APP._distPick[APP.distPickKey(year,r.id)];
    if(net>0.005){
      if(row.isMgmt) row.action='payable';                       /* الإدارة مستحقة دايمًا */
      else if(pick==='payable' || pick==='capital') row.action=pick;
      else row.action = row.ended ? 'payable' : 'capital';       /* الافتراضي */
    }
    if(row.action==='payable') plan.payableTotal=APP.round2(plan.payableTotal+net);
    else if(row.action==='capital') plan.rollTotal=APP.round2(plan.rollTotal+net);
    if(row.isMgmt) plan.mgmt=row; else plan.partners.push(row);
  });
  return plan;
};
/* تنفيذ الخطة: ترحيل أنصبة المساهمين لرأس المال + جدول مستحق للإدارة (والمساهم المنتهي) */
APP.distApply=function(year, ack){
  year=+year;
  if(APP.distOf(year)){ APP.toast('توزيع '+year+' اتنفذ خلاص'); return null; }
  var p=APP.distPlan(year);
  var payableRows=[];
  if(p.mgmt && p.mgmt.net>0.005) payableRows.push(p.mgmt);
  p.partners.forEach(function(r){ if(r.action==='payable') payableRows.push(r); });
  if(!ack){
    var lines=['ترحيل لرأس المال: '+APP.money(p.rollTotal)+' ج.م ('+p.partners.filter(function(r){return r.action==='capital';}).length+' مساهم)',
               'مستحق بجدول '+APP.DIST_MAX_MONTHS+' شهور: '+APP.money(p.payableTotal)+' ج.م ('+payableRows.map(function(r){return r.name;}).join(' · ')+')'];
    APP.askBox('تنفيذ توزيع '+year,
      'الربح القابل للتوزيع: '+APP.money(p.base)+' ج.م\n\n'+lines.join('\n')+
      '\n\nالترحيل مش بيخرج كاش — بيزوّد رأس مال كل مساهم من ١/١/'+(year+1)+'. والمستحق بيتسجل التزام بجدول شهري، وبيتسدد من شاشة «الأرباح المستحقة».',
      function(){ APP.distApply(year, true); }, 'نفّذ التوزيع');
    return null;
  }
  var at=new Date().toISOString(), rollDate=(year+1)+'-01-01';
  var rec={id:APP.uid('dist'), year:year, at:at, base:p.base, rollTotal:p.rollTotal, payableTotal:p.payableTotal,
           partners:p.partners.map(function(r){ return {id:r.id,name:r.name,net:r.net,action:r.action}; }),
           mgmt:(p.mgmt? {id:p.mgmt.id,name:p.mgmt.name,net:p.mgmt.net,action:p.mgmt.action}:null), payableIds:[]};
  APP.ensureDeposits();
  p.partners.forEach(function(r){
    if(r.action!=='capital' || r.net<=0.005) return;
    APP.db.deposits.push({id:APP.uid('d'), partnerId:r.id, amount:r.net, date:rollDate,
      note:'ترحيل أرباح '+year+' لرأس المال', source:'profit', year:year, createdAt:at});
  });
  payableRows.forEach(function(r){
    var net=r.net, n=(net<=500 ? 1 : APP.DIST_MAX_MONTHS);   /* مبلغ صغير ما يتقسمش على ٣ شهور */
    var dues=APP.distStartOf(year, r, r.startMode).slice(0,n);
    var per=Math.floor(net/n*100)/100, rem=APP.round2(net-per*(n-1));
    var insts=[];
    for(var i=0;i<n;i++) insts.push({n:i+1, due:dues[i], amount:(i===n-1?rem:per), paid:0, paidAt:'', moveId:''});
    var pay={id:APP.uid('pay'), kind:'profit', year:year, ownerId:r.id, owner:r.name,
             startMode:r.startMode||'', endDate:r.endDate||'',
             title:'أرباح '+year+' — '+r.name, total:net, createdAt:at, installments:insts};
    APP.payableList().push(pay);
    rec.payableIds.push(pay.id);
  });
  APP.distList().push(rec);
  if(APP.audit) APP.audit('تنفيذ توزيع أرباح', year+' — ترحيل لرأس المال '+APP.money(p.rollTotal)+' · مستحق مجدول '+APP.money(p.payableTotal));
  APP.save();
  APP.toast('اتنفذ التوزيع');
  return rec;
};
/* سداد قسط من المستحق: حركة خزنة «سداد أرباح مستحقة» — بتتسجل مرة واحدة لكل قسط */
APP.payPayable=function(payId, n, ack){
  var pay=APP.payableList().filter(function(x){ return x.id===payId; })[0];
  if(!pay) return;
  var inst=(pay.installments||[]).filter(function(x){ return +x.n===+n; })[0];
  if(!inst || (+inst.paid||0)>0.005){ APP.toast('القسط ده اتسدد خلاص'); return; }
  var amt=APP.round2(inst.amount);
  if(!ack){
    var cash=APP.round2(APP.cashLedger(APP.today()).balance), after=APP.round2(cash-amt);
    APP.askBox('سداد قسط مستحق',
      pay.title+'\nالقسط '+inst.n+' من '+pay.installments.length+' · '+APP.money(amt)+' ج.م · استحقاق '+APP.fmtDate(inst.due)+
      '\n\nهيتسجل خروج '+APP.money(amt)+' من الخزنة بتاريخ النهاردة.'+
      '\nالكاش المتاح: '+APP.money(cash)+' ج.م · بعد السداد: '+APP.money(after)+' ج.م.'+
      (after<0 ? '\n\n⚠ الرصيد هيبقى سالب — الكاش اللي في الخزنة مش كافي لسداد القسط ده دلوقتي.' : ''),
      function(){ APP.payPayable(payId, n, true); }, 'سدّد '+APP.money(amt));
    return;
  }
  var date=APP.today();
  if(APP.isYearLocked(APP.yearOf(date))){ APP.toast('السنة مقفولة — غيّر تاريخ السداد لسنة مفتوحة'); return; }
  var mv={id:APP.uid('cm'), type:'profitPay', date:date, note:pay.title+' · قسط '+inst.n+'/'+pay.installments.length,
          change:-amt, payableId:pay.id, inst:inst.n, createdAt:new Date().toISOString()};
  if(!Array.isArray(APP.db.cashMoves)) APP.db.cashMoves=[];
  APP.db.cashMoves.push(mv);
  inst.paid=amt; inst.paidAt=date; inst.moveId=mv.id;
  if(APP.audit) APP.audit('سداد أرباح مستحقة', pay.title+' — قسط '+inst.n+' · '+APP.money(amt));
  APP.save();
  APP.toast('اتسدد القسط');
};
APP.payableRemaining=function(pay){
  return APP.round2((pay.installments||[]).reduce(function(a,i){ return a+Math.max(0,(+i.amount||0)-(+i.paid||0)); },0));
};
APP.payablesOpen=function(){
  return APP.payableList().filter(function(p){ return APP.payableRemaining(p)>0.005; });
};
APP.payableRemainingAll=function(){
  return APP.round2(APP.payableList().reduce(function(a,p){ return a+APP.payableRemaining(p); },0));
};
/* إجمالي الأرباح اللي اترحّلت لرأس المال لحد تاريخ معيّن (من سجلات الإيداع source=profit) */
APP.distRollTotalUntil=function(d){
  var t=0;
  (APP.db.deposits||[]).forEach(function(x){
    if(x.source!=='profit') return;
    if(d && x.date && x.date>d) return;
    t=APP.round2(t+(+x.amount||0));
  });
  return t;
};
/* كارت الخطة في شاشة التقفيل السنوي */
APP.distCardHtml=function(year){
  year=+year;
  var rec=APP.distOf(year);
  var h='';
  if(rec){
    h+='<div class="card" style="padding:12px 13px"><div class="nm">توزيع '+year+' اتنفذ '+APP.fmtWhen(rec.at)+'</div>'+
       '<div style="font-size:11.5px;line-height:1.9;color:#3E4C43;margin-top:6px">'+
       'ترحيل لرأس المال: <b>'+APP.money(rec.rollTotal)+'</b> (من ١/١/'+(year+1)+') · مستحق مجدول: <b>'+APP.money(rec.payableTotal)+'</b>'+
       '</div></div>';
    h+=APP.payablesHtml(rec.payableIds);
    return h;
  }
  var p=APP.distPlan(year);
  h+='<div class="card" style="padding:12px 13px"><div class="nm">خطة التوزيع (قرار ٢ يناير): مستحق مجدول + ترحيل لرأس المال</div>'+
     '<table style="margin-top:8px"><thead><tr><th>المساهم</th><th>نصيبه</th><th>مسحوب</th><th>الصافي</th><th>يتعمل فيه إيه</th></tr></thead><tbody>';
  var rows=[];
  if(p.mgmt) rows.push(p.mgmt);
  rows=rows.concat(p.partners);
  h+=rows.map(function(r){
    var act;
    if(r.net<=0.005) act='<span class="chip n">مفيش مبلغ</span>';
    else if(r.isMgmt) act='<span class="chip g">مستحق — جدول '+APP.DIST_MAX_MONTHS+' شهور</span><div style="font-size:9.5px;color:#8A968D;margin-top:2px">الإدارة مالهاش رأس مال، فالترحيل مش بيمشي عليها</div>';
    else act='<div class="methods" style="margin:0">'+
      '<button class="m '+(r.action==='capital'?'on':'')+'" onclick="APP.distSetAction('+year+',\''+r.id+'\',\'capital\')">ترحيل لرأس المال</button>'+
      '<button class="m '+(r.action==='payable'?'on':'')+'" onclick="APP.distSetAction('+year+',\''+r.id+'\',\'payable\')">مستحق ٣ شهور</button>'+
      '</div>'+
      (r.action==='payable' && r.endDate ?
        '<div style="font-size:9.5px;color:#8A968D;margin-top:4px">خارج في '+APP.fmtDate(r.endDate)+' — بداية الجدول:</div>'+
        '<div class="methods" style="margin:2px 0 0">'+
        '<button class="m '+(r.startMode!=='fromEnd'?'on':'')+'" onclick="APP.distSetStart('+year+',\''+r.id+'\',\'afterEnd\')">نفس يوم آخر عقد</button>'+
        '<button class="m '+(r.startMode==='fromEnd'?'on':'')+'" onclick="APP.distSetStart('+year+',\''+r.id+'\',\'fromEnd\')">يبدأ من تاريخ آخر عقد</button>'+
        '</div>'+
        '<div style="font-size:9.5px;color:#6B7A70;margin-top:2px">أول قسط: '+APP.fmtDate(APP.distStartOf(year,r,r.startMode)[0])+'</div>' : '');
    return '<tr><td>'+APP.esc(r.name)+'</td><td class="num">'+APP.money(r.share)+'</td><td class="num">'+APP.money(r.withdrawn)+'</td><td class="num" style="font-weight:700">'+APP.money(r.net)+'</td><td>'+act+'</td></tr>';
  }).join('');
  h+='</tbody></table>'+
     '<div style="font-size:11px;color:#6B7A70;line-height:1.85;margin-top:8px">'+
     'الترحيل: <b>'+APP.money(p.rollTotal)+'</b> بيزوّد رأس مال كل مساهم من ١/١/'+(year+1)+' (مش كاش، ومش بيغيّر توزيع '+year+'). '+
     'المستحق: <b>'+APP.money(p.payableTotal)+'</b> على '+APP.DIST_MAX_MONTHS+' أقساط شهرية تبدأ '+APP.fmtDate(APP.distDues(APP.today(),1)[0])+'.'+
     '</div>'+
     '<button class="btn" style="margin-top:10px" onclick="APP.distApply('+year+')">تنفيذ خطة التوزيع</button></div>';
  return h;
};
APP.payablesHtml=function(ids){
  var list=APP.payableList().filter(function(p){ return !ids || ids.indexOf(p.id)>=0; });
  if(!list.length) return '';
  return list.map(function(p){
    var rem=APP.payableRemaining(p);
    return '<div class="card" style="padding:11px 13px;margin-top:8px"><div class="nm">'+APP.esc(p.title)+'</div>'+
      '<div style="font-size:11px;color:#6B7A70;margin-top:3px">إجمالي '+APP.money(p.total)+' · متبقي <b>'+APP.money(rem)+'</b></div>'+
      (p.installments||[]).map(function(i){
        var paid=(+i.paid||0)>0.005;
        return '<div style="display:flex;align-items:center;gap:8px;margin-top:7px;font-size:11.5px">'+
          '<div style="flex:1">قسط '+i.n+' · '+APP.fmtDate(i.due)+' · '+APP.money(i.amount)+'</div>'+
          (paid ? '<span class="chip g">مسدد '+APP.fmtDate(i.paidAt)+'</span>'
                : '<button class="m" onclick="APP.payPayable(\''+p.id+'\','+i.n+')">سدّد</button>')+
          '</div>';
      }).join('')+'</div>';
  }).join('');
};

/* تصدير نفس بنود الشاشة (سنوي) — أرقام مش نصوص عشان تتحسب في الإكسل */
APP.exportClosingPeriod=function(year,q){
  var m=APP.closingModel(year,q), r=m.range, s=m.s;
  var rows1=[
    ['عدد العقود', s.contracts],
    ['قيمة العقود', s.contractsValue],
    ['المقدمات اللي دخلت', s.deposits],
    ['محصّل من الأقساط', s.collected],
    ['منها دفعات من غير تاريخ', s.undatedCollected],
    ['عدد الدفعات من غير تاريخ', s.undatedCount],
    ['صافي الربح المحقّق', s.realized],
    ['مصروفات الفترة', s.expenses],
    ['صافي بعد المصروفات', s.netAfterExpenses],
    ['تسويات من سنوات مقفولة', s.settlements],
    ['ترحيل (فرق تسوية دفتر الخزنة)', APP.carryIn(r.from,r.to)],
    ['الصافي بعد المصروفات والتسويات', s.netFinal],
    ['ربح متوقع (معلومة)', s.expected],
    ['النقدي المتاح', s.cash],
    ['تاريخ رصيد الخزنة', APP.fmtDate(s.cashAsOf)],
    ['متبقي على العملاء آخر الفترة', s.balanceEnd],
    ['منه متأخر آخر الفترة', s.overdueAmt],
    ['عدد الأقساط المتأخرة', s.overdueCount],
    ['عدد العملاء اللي عليهم متأخر', s.overdueCustomers],
    ['إجمالي أصول النشاط (نقدي + أرصدة)', s.assets],
    ['رأس مال المساهمين', s.capital],
    ['مسحوبات المساهمين من البداية', s.cashWithdrawals],
    ['الربح القابل للتوزيع (بعد المصروفات)', m.distributable],
    ['مصدر أرقام الملخص والتوزيع', APP.closingSourceLabel(m.locked,m.snapshotAt)]
  ];
  var rows2=m.partners.map(function(x){
    var nm=x.name+((x.ended&&!x.isMgmt)?' (منتهي)':'');
    return [nm, x.amount, (x.isMgmt? x.pct : APP.round2(x.effPct||0)), (x.amountDate? APP.fmtDate(x.amountDate):''),
            (x.endDate? APP.fmtDate(x.endDate):''), x.share, x.withdrawn,
            APP.round2(+x.wdProfit||0), APP.round2(+x.wdCapital||0), x.withdrawnAll, x.net];
  });
  rows2.push(['الإجمالي',
    m.partners.reduce(function(a,x){ return APP.round2(a+x.amount); },0), '', '', '',
    m.partners.reduce(function(a,x){ return APP.round2(a+x.share); },0),
    m.partners.reduce(function(a,x){ return APP.round2(a+x.withdrawn); },0),
    m.partners.reduce(function(a,x){ return APP.round2(a+(+x.wdProfit||0)); },0),
    m.partners.reduce(function(a,x){ return APP.round2(a+(+x.wdCapital||0)); },0),
    m.partners.reduce(function(a,x){ return APP.round2(a+x.withdrawnAll); },0),
    m.partners.reduce(function(a,x){ return APP.round2(a+x.net); },0)]);
  var sheets=[
    {name:'ملخص '+r.label, title:'تقفيل '+r.label+' — '+((APP.db.settings||{}).company||''),
     cols:[{h:'البند',w:38,num:false},{h:'المبلغ',w:16}], rows:rows1},
    {name:'توزيع '+r.label, title:'توزيع أرباح '+r.label+' على المساهمين — إدارة الشركة '+APP.pctFmt(APP.adminPct())+'% والباقي بنسب المبالغ',
     cols:[{h:'المساهم',w:22,num:false},{h:'المبلغ',w:13},{h:'النسبة %',w:10},{h:'من تاريخ',w:13,num:false},
           {h:'إلى تاريخ',w:13,num:false},
           {h:'نصيبه من ربح الفترة',w:18},{h:'مسحوبات الفترة',w:14},{h:'من الربح',w:13},{h:'من رأس المال',w:13},
           {h:'مسحوب من البداية',w:15},{h:'الصافي اللي يستلمه',w:17}], rows:rows2}
  ];
  sheets.push(APP.cashSheet(s.cashAsOf,r.from));
  var stl=APP.settlementsList(r.from,r.to);
  if(stl.length) sheets.push({name:'تسويات '+r.label, title:'تسويات على سنوات مقفولة في '+r.label,
    cols:[{h:'التاريخ',w:12,num:false},{h:'على سنة',w:10},{h:'المبلغ',w:14},{h:'الملاحظة',w:34,num:false}],
    rows:stl.map(function(x){ return [APP.fmtDate(x.date), x.forYear||'', x.amount, x.note||'']; })});
  APP.exportSheets(sheets, 'Taysir-تقفيل-'+r.label.replace(/ /g,'-')+'-'+APP.today()+'.xlsx');
};

/* صورة التوزيع من نفس نموذج التقفيل، مش صورة تقرير المساهمين أو أول جدول في الشاشة. */
APP.closingDistributionDoc=function(year,q){
  var m=APP.closingModel(year,q), r=m.range, rows=[];
  var money=function(x){ return APP.money(+x||0); };
  var meta=[['الفترة','من '+APP.fmtDate(r.from)+' إلى '+APP.fmtDate(r.to)],
            ['الربح المحقّق',money(m.s.realized)+' ج.م'],
            ['مصروفات الفترة',money(m.s.expenses)+' ج.م'],
            ['الربح القابل للتوزيع',money(m.distributable)+' ج.م'],
            ['مصدر الأرقام',APP.closingSourceLabel(m.locked,m.snapshotAt)]];
  if(m.splitIncomplete) meta.push(['حالة التوزيع','ناقص: راجع بيانات المساهمين في شاشة التقفيل']);
  var mg=null;
  m.partners.forEach(function(x){
    if(x.isMgmt) mg=x;
    rows.push([x.name+((x.ended&&!x.isMgmt)?' (منتهي)':''),x.isMgmt?'—':money(x.amount),
      x.amountDate?APP.fmtDate(x.amountDate):'—',
      x.incomplete&&!x.share?'—':money(x.share),money(x.withdrawn),money(x.wdProfit||0),money(x.wdCapital||0),money(x.net)]);
    if(x.isMgmt){
      m.adminDetails.forEach(function(d){ rows.push(['• '+d.name,'—','—',money(d.share),money(d.withdrawn),'—','—',money(d.net)]); });
    }
  });
  var notes=[];
  if(mg) notes.push('إدارة الشركة: '+APP.pctFmt(mg.pct)+'%');
  if(m.adminDetailsUnavailable) notes.push('لقطة القفل دي ما حفظتش أسماء الإدارة منفردة');
  else if(mg && !m.adminDetails.length) notes.push('مفيش أسماء إدارة مسجلة');
  if(mg && m.adminDetails.length) notes.push('أسماء الإدارة جزء من السطر المجمع، ومش متكررة في الإجمالي');
  var total=function(k){ return m.partners.reduce(function(a,x){ return APP.round2(a+(+x[k]||0)); },0); };
  return {width:1480,title:'توزيع أرباح '+r.label,meta:meta,
    table:{cols:[{h:'المساهم / الإدارة',w:1.6},{h:'رأس المال',w:1.0,num:true},
      {h:'تاريخ الدخول',w:0.95,num:true},{h:'نصيبه من الربح',w:1.15,num:true},
      {h:'مسحوبات الفترة',w:1.1,num:true},{h:'من الربح',w:1.0,num:true},{h:'من رأس المال',w:1.0,num:true},
      {h:'صافي المستحق',w:1.1,num:true}],rows:rows},
    totals:[['إجمالي الأنصبة',total('share')],['إجمالي المسحوبات',total('withdrawn')],
      ['من الربح',total('wdProfit')],['من رأس المال',total('wdCapital')],['إجمالي الصافي المستحق',total('net')]],
    note:notes.join(' · ')};
};
APP.shareClosingDistribution=function(year,q){
  APP.shareDocImage(APP.closingDistributionDoc(year,q));
};

/* ---------- الشاشة ---------- */
APP.VIEWS.closing=function(year,q){
  year=+year; q=+q||0;
  if(!year){ APP.VIEWS.repClosing(); return; }
  var m=APP.closingModel(year,q), r=m.range, s=m.s;
  var h=APP.header({back:'APP.go(\'#/rep-closing\')',
    title:(m.isAnnual?'تقفيل سنة '+year:'تقرير '+r.label),
    sub:(m.isAnnual?(m.locked?'مقفولة — قراءة بس':'مفتوحة'):'تقرير دوري — مش قفل')});
  h+='<div class="scroll">';
  /* فترات السنة: سنة كاملة + الأرباع */
  h+='<div class="methods" style="margin:2px 0 8px">'+
     '<button class="m '+(q===0?'on':'')+'" onclick="APP.go(\'#/closing/'+year+'\')">سنة كاملة</button>'+
     [1,2,3,4].map(function(i){ return '<button class="m '+(q===i?'on':'')+'" onclick="APP.go(\'#/closing/'+year+'/q'+i+'\')">ر'+i+'</button>'; }).join('')+
     '</div>';
  h+='<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(r.label)+'</div>'+
     '<div class="meta">من '+APP.fmtDate(r.from)+' إلى '+APP.fmtDate(r.to)+
     (m.isAnnual?(m.locked?' · مقفولة':' · مفتوحة'):' · تقرير دوري من الدفاتر')+'</div>'+
     '<div class="meta" style="margin-top:3px">'+APP.esc(APP.closingSourceLabel(m.locked,m.snapshotAt))+'</div></div>';
  h+='<div class="grid">'+m.kpis.map(function(k){
     return '<div class="kpi '+(k.tone||'')+'"><div class="lbl">'+k.lbl+'</div><div class="val">'+k.val+'</div>'+(k.note?'<div class="note">'+k.note+'</div>':'')+'</div>';
  }).join('')+'</div>';
  h+='<div class="sectionhead"><h2>بنود '+r.label+'</h2></div><div class="card">'+
     m.rows.map(function(x){
       var color = x[2]==='green'?'#1B6B3A':(x[2]==='red'?'#B3261E':(x[2]==='gold'?'#8A6A1F':''));
       return '<div class="tt"'+(x[3]?' style="align-items:flex-start"':'')+'><span>'+x[0]+
         (x[3]?'<div style="font-size:10px;color:#8A968D;margin-top:2px;font-weight:400">'+x[3]+'</div>':'')+
         '</span><b'+(color?' style="color:'+color+'"':'')+'>'+x[1]+'</b></div>';
     }).join('')+'</div>';
  var stl=APP.settlementsList(r.from,r.to);
  if(stl.length){
    h+='<div class="sectionhead"><h2>التسويات في الفترة</h2></div><div class="card" style="padding:6px 0"><table><thead><tr><th>التاريخ</th><th>على سنة</th><th>المبلغ</th><th>الملاحظة</th></tr></thead><tbody>'+
      stl.map(function(x){ return '<tr><td>'+APP.fmtDate(x.date)+'</td><td>'+(x.forYear||'—')+'</td><td class="num">'+APP.money(x.amount)+'</td><td style="font-size:11px">'+APP.esc(x.note||'')+'</td></tr>'; }).join('')+
      '</tbody></table></div>';
  }
  h+='<div class="sectionhead"><h2>توزيع أرباح '+r.label+'</h2></div>';
  if(m.partners.length && m.splitIncomplete) h+='<div class="card" style="padding:10px 13px;background:#FBF7EC;border-color:#EFE3C8">'+
    '<div class="nm" style="color:#7A5B14">التوزيع ناقص</div>'+
    '<div class="meta">'+((m.splitReasons||[]).length?m.splitReasons.map(function(x){ return APP.esc(x); }).join('<br>'):'بيانات المساهمين مش كاملة')+
    '<br>الأرقام تحت مش نهائية — كمّل بيانات المساهمين من «إعدادات المساهمين» عشان التوزيع يبقى صح.</div></div>';
  if(!m.partners.length) h+='<div class="card"><div class="empty">مفيش مساهمين مسجلين — ضيفهم من شاشة المساهمين</div></div>';
  else {
    var sumCap=m.partners.reduce(function(a,x){ return a+x.amount; },0);
    var sumShare=m.partners.reduce(function(a,x){ return a+x.share; },0);
    var sumWd=m.partners.reduce(function(a,x){ return a+x.withdrawn; },0);
    var sumWdP=m.partners.reduce(function(a,x){ return a+(+x.wdProfit||0); },0);
    var sumWdC=m.partners.reduce(function(a,x){ return a+(+x.wdCapital||0); },0);
    var sumNet=m.partners.reduce(function(a,x){ return a+x.net; },0);
    var sumPct=m.partners.reduce(function(a,x){ return a+(x.isMgmt?0:(+x.effPct||0)); },0);
    /* كارت لكل مساهم — كل الأرقام بتبان على عرض الموبايل من غير جدول يتقطع */
    h+='<div class="card" style="padding:0">'+m.partners.map(function(x){
        var fromTxt = x.amountDate? (APP.fmtDate(x.amountDate)+(x.days?(' · '+x.days+' يوم'):'')) : 'مش مسجل';
        var isM=!!x.isMgmt;
        return '<div style="padding:11px 13px;border-bottom:1px solid #F1F4F1'+(isM?';background:#F6F8F6':'')+'">'+
          '<div style="display:flex;align-items:flex-start;gap:8px">'+
            '<div style="flex:1;min-width:0"><div class="nm" style="line-height:1.5">'+APP.esc(x.name)+'</div>'+
              '<div class="meta" style="margin-top:3px">'+(isM?('نسبة من الربح المحقّق · '+APP.pctFmt(x.pct)+'%'):('مسحوب من البداية '+APP.money(x.withdrawnAll)))+'</div>'+
              ((x.ended&&!isM)? '<div class="meta" style="margin-top:4px;color:#8A5A00">منتهي من '+APP.fmtDate(x.endDate)+' — نصيبه وقف عند تاريخ النهاية</div>':'')+'</div>'+
            '<div class="end" style="flex:none;text-align:left"><div class="amt" style="font-size:13px">'+(x.incomplete&&!x.share? '—' : APP.money(x.share))+'</div>'+
              '<div class="meta">نصيبه من ربح الفترة</div></div>'+
          '</div>'+
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+
            (isM?'':'<span class="chip n" style="font-size:10px">المبلغ '+APP.money(x.amount)+'</span>')+
            (isM?'':'<span class="chip n" style="font-size:10px">'+APP.pctHtml(APP.capPctOf(x.id))+' من رأس المال</span>')+
            (isM? '<span class="chip n" style="font-size:10px">نصيب الإدارة '+APP.pctHtml(x.pct)+' من الربح</span>'
                 : '<span class="chip n" style="font-size:10px">النسبة '+APP.pctHtml(x.effPct||0)+' من الباقي للمساهمين</span>')+
            (isM?'':'<span class="chip n" style="font-size:10px">من تاريخ '+APP.esc(fromTxt)+'</span>')+
            ((x.ended&&!isM)?'<span class="chip y" style="font-size:10px">منتهي '+APP.fmtDate(x.endDate)+'</span>':'')+
            '<span class="chip n" style="font-size:10px">مسحوبات الفترة '+APP.money(x.withdrawn)+'</span>'+
            '<span class="chip g" style="font-size:10px">من الربح '+APP.money(x.wdProfit||0)+'</span>'+
            '<span class="chip '+(Math.abs(x.wdCapital||0)>0.005?'y':'n')+'" style="font-size:10px">'+(isM?'زيادة عن السقف':'من رأس المال')+' '+APP.money(x.wdCapital||0)+'</span>'+
            '<span class="chip '+(isM?'g':'y')+'" style="font-size:10px">الصافي اللي يستلمه '+APP.money(x.net)+'</span>'+
          '</div>'+
          ((isM && x.withdrawn>x.share+0.005)? '<div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:#FDECEA;color:#B3261E;font-size:11px;line-height:1.8">'+
            '<b>تحذير: مسحوبات إدارة الشركة أكبر من نصيبها في الفترة بـ '+APP.money(APP.round2(x.withdrawn-x.share))+'</b></div>':'')+
          (isM? '<div style="margin-top:8px"><button class="btn ghost" style="width:100%;padding:7px;font-size:11.5px" onclick="APP.editWithdrawal(null,\'__mgmt__\',\'#/closing/'+year+(q?('/q'+q):'')+'\')">تسجيل سحب لإدارة الشركة</button></div>':'')+
          (function(){
            var pp=(APP.db.partners||[]).filter(function(z){ return z.id===x.id; })[0];
            var ms=x.isMgmt? (APP.adminMembers?APP.adminMembers():[]) : [];
            if(ms.length<2) return '';
            var rr=APP.periodRange(year,q);
            var usedP=0, usedS=0;
            return '<div style="margin-top:8px;border-top:1px dashed #DCE7DF;padding-top:6px">'+ms.map(function(mm,i){
              var wd=x.isMgmt? APP.adminMemberWithdrawnIn(mm.id, rr.from, rr.to) : APP.memberWithdrawnIn(x.id, mm.id, rr.from, rr.to);
              var last=(i===ms.length-1);
              var pctM=last? APP.round2((+x.pct||0)-usedP) : APP.round2((+x.pct||0)/ms.length);
              var shM=last? APP.round2((+x.share||0)-usedS) : APP.round2((+x.share||0)/ms.length);
              usedP=APP.round2(usedP+pctM); usedS=APP.round2(usedS+shM);
              return '<div style="display:flex;align-items:center;gap:8px;font-size:11px;color:#3C4A42;margin:4px 0;padding-right:6px">'+
                '<span style="flex:1">• '+APP.esc(mm.name)+'</span>'+
                '<span>'+APP.pctHtml(pctM)+'</span>'+
                '<span>'+APP.money(shM)+'</span>'+
                '<span style="color:#8A6A1F">مسحوبات '+APP.money(wd)+'</span></div>';
            }).join('')+'</div>';
          })()+
          '</div>';
      }).join('')+'</div>';
    h+='<div class="card" style="padding:12px 13px;background:#0E3D22;border-color:#0E3D22">'+
      '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1"><div style="color:#fff;font-weight:700;font-size:13px">الإجمالي</div>'+
      '<div style="color:#CFE0D3;font-size:10.5px;margin-top:3px">'+m.partners.length+' سطر · نسب المساهمين '+APP.pctHtml(sumPct)+' من الباقي · الإدارة '+APP.pctHtml(APP.adminPct())+' من الربح</div></div>'+
      '<div style="text-align:left"><div style="color:#fff;font-family:\'Noto Kufi Arabic\',sans-serif;font-size:15px;font-weight:700">'+APP.money(sumShare)+'</div>'+
      '<div style="color:#CFE0D3;font-size:10px;margin-top:3px">إجمالي الأنصبة</div></div></div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;color:#CFE0D3;font-size:10px">'+
      '<span>إجمالي المبالغ '+APP.money(sumCap)+'</span><span>·</span>'+
      '<span>مسحوبات الفترة '+APP.money(sumWd)+'</span><span>·</span>'+
      '<span>من الربح '+APP.money(sumWdP)+'</span><span>·</span>'+
      '<span>من رأس المال '+APP.money(sumWdC)+'</span><span>·</span>'+
      '<span>الصافي '+APP.money(sumNet)+'</span></div></div>';
  }
  if(m.isAnnual && m.partners.length){
    h+='<div class="sectionhead"><h2>خطة توزيع '+year+' — ترحيل لرأس المال أو جدولة مستحق</h2></div>'+APP.distCardHtml(year);
  }
  h+='<button type="button" class="btn ghost" onclick="APP.shareClosingDistribution('+year+','+q+')">صورة توزيع الأرباح</button>';
  if(m.partners.length && (m.splitSegments||[]).length){
    /* كارت لكل فترة — نفس فكرة كروت المساهمين */
    h+='<div class="sectionhead"><h2>إزاي اتوزّع ربح '+r.label+'</h2></div>';
    h+='<div class="card" style="padding:0">'+m.splitSegments.map(function(x){
        var mgmt=(x.mgmt!==undefined? x.mgmt : APP.adminShare(x.base));
        var pool=(x.pool!==undefined? x.pool : APP.round2(x.base-mgmt));
        return '<div style="padding:11px 13px;border-bottom:1px solid #F1F4F1">'+
          '<div style="display:flex;align-items:flex-start;gap:8px">'+
            '<div style="flex:1;min-width:0"><div class="nm" style="line-height:1.5">'+APP.fmtDate(x.from)+' — '+APP.fmtDate(x.to)+'</div>'+
              '<div class="meta" style="margin-top:3px">'+x.days+' يوم · على '+APP.esc((x.partners||[]).join(' · '))+'</div></div>'+
            '<div class="end" style="flex:none;text-align:left"><div class="amt" style="font-size:13px">'+APP.money(pool)+'</div>'+
              '<div class="meta">للمساهمين</div></div>'+
          '</div>'+
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+
            '<span class="chip n" style="font-size:10px">ربح '+APP.money(x.realized)+'</span>'+
            '<span class="chip n" style="font-size:10px">مصروفات '+APP.money(x.expenses)+'</span>'+
            '<span class="chip n" style="font-size:10px">الصافي '+APP.money(x.base)+'</span>'+
            '<span class="chip g" style="font-size:10px">إدارة الشركة '+APP.money(mgmt)+'</span>'+
          '</div></div>';
      }).join('')+'</div>';
  }
  if(m.partners.length) h+='<div class="card" style="padding:11px 13px"><div class="meta" style="line-height:1.9">'+
    'الربح اللي بيتوزع = صافي ربح الفترة <b>بعد خصم المصروفات</b> ('+APP.money(m.distributable)+'). '+
    'والحساب <b>يوم بيوم</b>: الفترة بتتقسم على تواريخ الدخول والخروج، وكل فترة ليها ربحها ومصروفاتها لوحدها، والموجودين فيها بس هما اللي بيتوزع عليهم صافيها — فأي ربح أو مصروف قبل تاريخ دخول مساهم مش بيتحسب عليه، وأي فترة بعد تاريخ نهايته مش من حقه. '+
    'نصيب كل مساهم من <b>تاريخ دخوله</b> لحد <b>تاريخ نهايته</b> لو ليه تاريخ نهاية: اللي قبل تاريخه مش من حقه ولا عليه، ولو دخل أو خرج في نص الفترة بيتحسب بالأيام. '+
    'النسبة = مبلغه ÷ إجمالي مبالغ المساهمين الموجودين في الفترة. «الصافي اللي يستلمه» = نصيبه ناقص مسحوباته في الفترة، وتحت اسمه مسحوباته من البداية.'+
    (m.isAnnual? ' وقت القفل بتتحفظ حصص الفترة. لو فتحت السنة للتعديل هتشوف الأرقام الحالية، والقفل من جديد بيحفظ لقطة جديدة.' : '')+
    '</div></div>';
  if(m.isAnnual){
    h+='<button class="btn" onclick="APP.exportClosingPeriod('+year+',0)">تصدير Excel</button>';
    h+='<button class="btn ghost" onclick="APP.toggleYearLock('+year+')">'+(m.locked?'فتح السنة للتعديل':'قفل السنة')+'</button>';
    h+='<button class="btn ghost" onclick="APP.openSettlement('+year+')">تسوية على سنة مقفولة</button>';
    if(m.locked) h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">السنة مقفولة: مفيش تعديل على عقود '+year+' ولا دفعاتها ولا مصروفاتها. أي تصحيح بيتسجل «تسوية» بتاريخ في سنة مفتوحة، وبيظهر في بنود السنة اللي بعدها.</div>';
  } else {
    h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">ده تقرير مش قفل: نفس بنود التقفيل السنوي بالحرف وبنفس الترتيب عشان تقدر تقارن، والأرقام بتتحدث لو صلّحت أي حاجة. القفل على السنة بس.</div>';
  }
  var nd=APP.nodateStats?APP.nodateStats():null;
  if(nd && nd.count && m.isAnnual) h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">بره الحساب: '+APP.money(nd.collected)+' دفعات على عقد من غير تاريخ بيع (ربح '+APP.money(nd.realized)+').</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* ---------- تسوية على سنة مقفولة ---------- */
APP.openSettlement=function(year){
  var locked=(APP.lockedYears?APP.lockedYears():[]).filter(function(y){ return +y<=(+year||9999); });
  if(!locked.length){ APP.toast('مفيش سنة مقفولة — اقفل السنة الأول'); return; }
  var today=APP.today(), y=APP.yearOf(today), target=+year;
  /* لو النهاردة جوه سنة مقفولة، التسوية بتتسجل أول سنة مفتوحة بعديها */
  if(APP.isYearLocked(y)){
    var guard=0;
    while(APP.isYearLocked(y) && guard++<50){ y++; }
    today=y+'-01-01';
  }
  APP._st={forYear:target, date:today, amount:'', note:''};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تسوية على سنة '+target+'</h1></div>'+
    '<div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="meta">السنة '+target+' مقفولة، فمينفعش تتعدل. التسوية بتتسجل بتاريخ النهاردة (سنة '+y+') وبتظهر في بنود سنة '+y+' كسطر «تسويات من سنوات مقفولة»، وبتحمل رقم السنة اللي بتتصحح.</div></div>'+
    '<div class="inp"><label>المبلغ (+زيادة / −نقص)</label><input type="number" inputmode="decimal" id="st-amount" placeholder="0" oninput="APP._st.amount=this.value"></div>'+
    '<div class="inp"><label>التاريخ (في سنة مفتوحة)</label><input type="date" value="'+today+'" onchange="APP._st.date=this.value"></div>'+
    '<div class="inp"><label>الملاحظة</label><input type="text" id="st-note" placeholder="مثال: تصحيح دفعة مسجلة بالزيادة" oninput="APP._st.note=this.value"></div>'+
    '<button class="btn" onclick="APP.saveSettlement()">حفظ التسوية</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button><div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};

APP.saveSettlement=function(){
  var st=APP._st||{}, amt=APP.round2(+st.amount||0);
  if(!amt){ APP.toast('اكتب مبلغ (موجب أو سالب)'); return; }
  if(!st.date){ APP.toast('اختار التاريخ'); return; }
  var y=APP.yearOf(st.date);
  if(APP.isYearLocked(y)){ APP.toast('التاريخ في سنة مقفولة — اختار سنة مفتوحة'); return; }
  if(!APP.db.settlements) APP.db.settlements=[];
  var id=APP.uid('st');
  APP.db.settlements.push({id:id, date:st.date, amount:amt, note:st.note||'', forYear:+st.forYear||null, createdAt:new Date().toISOString()});
  if(APP.audit) APP.audit('تسوية على سنة مقفولة', 'سنة '+st.forYear+' — '+APP.money(amt)+' في '+APP.fmtDate(st.date)+(st.note?(' · '+st.note):''));
  APP.save(); APP.closeOverlay();
  APP.toast('اتسجلت التسوية في سنة '+y);
  APP.route();
};
})();
