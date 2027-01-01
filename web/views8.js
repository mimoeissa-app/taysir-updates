/* Al-Taysir — yearly closing (تقفيل سنوي) */
(function(){
'use strict';
var APP=window.APP;

APP.lockedYears=function(){
  if(!APP.db.settings) APP.db.settings={};
  if(!APP.db.settings.lockedYears) APP.db.settings.lockedYears=[];
  return APP.db.settings.lockedYears;
};
APP.yearOf=function(d){ return d ? +String(d).slice(0,4) : 0; };
APP.isYearLocked=function(y){ return APP.lockedYears().indexOf(+y)>=0; };
APP.rateOf=function(k){
  var profit=(+k.total||0)+(+k.deposit||0)-(+k.cash||0);
  return (+k.total>0)? profit/(+k.total) : 0;
};
APP.yearsList=function(){
  var set={};
  APP.db.contracts.forEach(function(k){ var y=APP.yearOfContract(k); if(y) set[y]=1; });
  APP.db.payments.forEach(function(p){ var y=APP.yearOf(p.date); if(y) set[y]=1; });
  var list=Object.keys(set).map(Number).sort(function(a,b){ return b-a; });
  return list;
};
APP.yearStats=function(Y){
  Y=+Y;
  var end=Y+'-12-31', out={year:Y, contracts:0, contractsValue:0, deposits:0, collected:0,
    realized:0, balanceEnd:0, expected:0, paymentsCount:0, contractsList:[],
    undatedCount:0, undatedCollected:0, undatedRealized:0, expenses:0, netAfterExpenses:0};
  APP.db.contracts.forEach(function(k){
    if(APP.yearOfContract(k)!==Y) return;
    out.contracts++;
    out.contractsValue=APP.round2(out.contractsValue+(+k.total||0));
    out.deposits=APP.round2(out.deposits+(+k.deposit||0));
  });
  APP.db.contracts.forEach(function(k){
    var regD=APP.regDateOf(k);
    if(!regD || regD>end) return;
    var paidIn=0, paidToEnd=0;
    APP.db.payments.forEach(function(p){
      if(p.contractId!==k.id) return;
      if(p.date && p.date>end) return;
      paidToEnd+=+p.amount||0;
      var py=APP.yearOf(p.date) || APP.yearOf(APP.regDateOf(k));
      if(py===Y) paidIn+=+p.amount||0;
    });
    var bal=APP.round2((+k.total||0)-paidToEnd);
    if(bal<0) bal=0;
    out.balanceEnd=APP.round2(out.balanceEnd+bal);
    out.expected=APP.round2(out.expected+bal*APP.rateOf(k));
    if(APP.yearOfContract(k)===Y){
      out.contractsList.push({id:k.id, name:(APP.customerOf(k.customerId)||{}).name||'', item:k.item||'',
        date:k.date, cash:+k.cash||0, deposit:+k.deposit||0, total:+k.total||0,
        paidIn:APP.round2(paidIn), balance:bal});
    }
  });
  out.realized=APP.realizedIn(Y+'-01-01', Y+'-12-31');
  APP.db.payments.forEach(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
    var py=APP.yearOf(p.date);
    var undated=!py;
    if(undated) py=k?APP.yearOf(APP.regDateOf(k)):0;
    if(py!==Y) return;
    out.paymentsCount++;
    out.collected=APP.round2(out.collected+(+p.amount||0));
    if(undated){
      out.undatedCount++;
      out.undatedCollected=APP.round2(out.undatedCollected+(+p.amount||0));
    }
  });
  out.expenses=APP.expenseTotal?APP.expenseTotal(Y):0;
  out.netAfterExpenses=APP.round2(out.realized-out.expenses);
  return out;
};
APP.nodateStats=function(){
  var out={count:0, collected:0, realized:0, contracts:0};
  APP.db.contracts.forEach(function(k){
    if(k.date) return;
    out.contracts++;
    var paid=APP.paidOf(k.id);
    if(!paid) return;
    out.count++;
    out.collected=APP.round2(out.collected+paid);
    out.realized=APP.round2(out.realized+paid*APP.rateOf(k));
  });
  return out;
};
APP.yearPartners=function(Y){
  var st=APP.yearStats(Y), a=APP.partnerAlloc();
  /* مع تواريخ النهاية: الحصة بتتحسب بالفترات عشان نصيب المساهم يقف عند تاريخه */
  if((APP.partnerNeedsSplit && APP.partnerNeedsSplit()) || (APP.hasPartnerEnds && APP.hasPartnerEnds())){
    var sp=APP.partnerSplitRows(Y+'-01-01', Y+'-12-31');
    var wbY=(APP.withdrawByPartner?APP.withdrawByPartner(Y):{});
    var rowsE=sp.rows.filter(function(r){ return !r.isMgmt; }).map(function(r){
      var src=a.list.filter(function(y){ return y.id===r.id; })[0]||{};
      var wd=APP.round2(wbY[r.id]||0);
      return {id:r.id, name:r.name, amount:APP.round2(r.amount), pct:r.pct, share:APP.round2(r.share),
              withdrawn:wd, amountDate:r.amountDate||'', endDate:r.endDate||'', ended:!!r.ended, note:src.note||'',
              net:APP.round2(r.share-wd), total:APP.round2(r.amount+r.share)};
    });
    var mgY=APP.mgmtRow(0, Y+'-01-01', Y+'-12-31');
    mgY.share=APP.round2(sp.mgmt||0); mgY.net=APP.round2(mgY.share-mgY.withdrawn);
    return [mgY].concat(rowsE);
  }
  var pool=APP.partnerPool(st.realized);
  var shares=APP.splitProfit(pool, a.pcts);
  var dispPcts=APP.partnerPcts(a.amounts, 100-APP.adminPct());
  var wb=(APP.withdrawByPartner?APP.withdrawByPartner(Y):{});
  var rows=a.list.map(function(p,i){
    var amount=APP.round2(a.amounts[i]), share=APP.round2(shares[i]), wd=APP.round2(wb[p.id]||0);
    return {id:p.id, name:p.name, amount:amount, pct:dispPcts[i], share:share, withdrawn:wd,
            amountDate:p.amountDate||'', note:p.note||'',
            net:APP.round2(share-wd), total:APP.round2(amount+share)};
  });
  return [APP.mgmtRow(st.realized, Y+'-01-01', Y+'-12-31')].concat(rows);
};

APP.toggleYearLock=function(Y, ack){
  Y=+Y;
  var l=APP.lockedYears(), i=l.indexOf(Y);
  if(i>=0){
    if(!ack){
      APP.askBox('فتح سنة '+Y,'فتح سنة '+Y+' للتعديل تاني؟', function(){ APP.toggleYearLock(Y, true); }, 'افتح السنة');
      return;
    }
    l.splice(i,1); APP.save(); APP.toast('اتفتحت سنة '+Y);
  } else {
    if(!ack){
      APP.askBox('قفل سنة '+Y,'قفل سنة '+Y+'؟ السنة هتبقى للقراءة بس: مفيش تعديل على عقودها ولا دفعاتها. الأرصدة المفتوحة تكمّل عادي في السنة الجديدة، وتقدر تفتحها تاني في أي وقت.',
        function(){ APP.toggleYearLock(Y, true); }, 'اقفل السنة');
      return;
    }
    l.push(Y); l.sort();
    if(APP.saveClosingSnap) APP.saveClosingSnap(Y);
    APP.save(); APP.toast('اتقفلت سنة '+Y);
  }
  APP.VIEWS.closing(Y);
};

APP.VIEWS.repClosing=function(){
  var years=APP.yearsList();
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'التقفيل السنوي', sub:years.length+' سنة'});
  h+='<div class="scroll">';
  if(!years.length) h+='<div class="card"><div class="empty">مفيش بيانات</div></div>';
  h+=years.map(function(Y){
    var locked=APP.isYearLocked(Y), snap=APP.lockedClosingSnap(Y);
    var r=APP.periodRange(Y,0), s=snap?snap.s:APP.periodStats(r.from,r.to);
    return '<button class="row" onclick="APP.go(\'#/closing/'+Y+'\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M7 3h10v18H7zM10 8h4M10 12h4"/></svg></div>'+
      '<div><div class="nm">سنة '+Y+'</div><div class="meta">'+s.contracts+' عقد · محصّل '+APP.money(s.collected)+' · صافي ربح '+APP.money(s.realized)+'</div></div>'+
      '<div class="end">'+(locked?'<span class="chip r">مقفولة</span>':'<span class="chip g">مفتوحة</span>')+'</div></button>';
  }).join('');
  var nd=APP.nodateStats();
  if(nd.count) h+='<div class="card" style="padding:11px 13px"><div class="nm">دفعات على عقود من غير تاريخ بيع</div>'+
    '<div class="meta">'+nd.contracts+' عقد · '+APP.money(nd.collected)+' محصّل · ربح '+APP.money(nd.realized)+'. دي مش محسوبة في أي سنة لأن العقد نفسه من غير تاريخ.</div></div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* الشاشة دي اتنقلت لـviews25.js (تقفيل سنوي + تقارير الأرباع بنفس البنود) */
APP.VIEWS.closingLegacy=function(Y){
  Y=+Y;
  if(!Y){ APP.VIEWS.repClosing(); return; }
  var s=APP.yearStats(Y), locked=APP.isYearLocked(Y), prs=APP.yearPartners(Y);
  var sumCap=prs.reduce(function(a,r){ return a+r.amount; },0);
  var sumShare=prs.reduce(function(a,r){ return a+r.share; },0);
  var h=APP.header({back:'APP.go(\'#/rep-closing\')', title:'تقفيل سنة '+Y, sub:locked?'مقفولة — قراءة بس':'مفتوحة'});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi green"><div class="lbl">صافي ربح السنة</div><div class="val">'+APP.money(s.realized)+'</div><div class="note">الربح المحقّق</div></div>'+
     '<div class="kpi"><div class="lbl">محصّل في السنة</div><div class="val">'+APP.money(s.collected)+'</div><div class="note">'+s.paymentsCount+' دفعة</div></div>'+
     '<div class="kpi gold"><div class="lbl">ربح متوقع (للمعلومة)</div><div class="val">'+APP.money(s.expected)+'</div><div class="note">من أقساط لسه ما اتحصلتش — مش داخل في الصافي</div></div>'+
     '<div class="kpi red"><div class="lbl">متبقي على العملاء آخر السنة</div><div class="val">'+APP.money(s.balanceEnd)+'</div></div>'+
     '<div class="kpi"><div class="lbl">مصروفات السنة</div><div class="val">'+APP.money(s.expenses)+'</div><div class="note">بند منفصل</div></div>'+
     '<div class="kpi green"><div class="lbl">صافي بعد المصروفات</div><div class="val">'+APP.money(s.netAfterExpenses)+'</div><div class="note">الربح المحقّق − المصروفات</div></div>'+
     '</div>';
  h+='<div class="sectionhead"><h2>عقود السنة</h2></div><div class="card">'+
     '<div class="tt"><span>عدد العقود</span><b>'+s.contracts+'</b></div>'+
     '<div class="tt"><span>قيمة العقود</span><b>'+APP.money(s.contractsValue)+'</b></div>'+
     '<div class="tt"><span>المقدمات اللي دخلت</span><b>'+APP.money(s.deposits)+'</b></div>'+
     '<div class="tt"><span>محصّل من الأقساط</span><b>'+APP.money(s.collected)+'</b></div>'+
     (s.undatedCount? '<div class="tt"><span>منها دفعات من غير تاريخ (على سنة العقد)</span><b>'+APP.money(s.undatedCollected)+' · '+s.undatedCount+' دفعة</b></div>':'')+
     '<div class="tt"><span>صافي الربح المحقّق</span><b style="color:#1B6B3A">'+APP.money(s.realized)+'</b></div>'+
     '<div class="tt"><span>مصروفات السنة</span><b style="color:#B3261E">'+APP.money(s.expenses)+'</b></div>'+
     '<div class="tt"><span>صافي بعد المصروفات</span><b style="color:#1B6B3A">'+APP.money(s.netAfterExpenses)+'</b></div>'+
     '<div class="tt"><span>ربح متوقع (معلومة)</span><b style="color:#8A6A1F">'+APP.money(s.expected)+'</b></div>'+
     '<div class="tt"><span>متبقي آخر السنة</span><b style="color:#B3261E">'+APP.money(s.balanceEnd)+'</b></div>'+
     (function(){ var cr=APP.capitalReturn? APP.capitalReturn(Y):null; if(!cr) return '';
        return '<div class="tt"><span>عائد رأس المال</span><b>'+(cr.pct===null?'—':cr.pct+'%')+' <span style="font-size:10px;color:#8A968D">('+APP.money(cr.profit)+' على '+APP.money(cr.capital)+')</span></b></div>'; })()+
     '</div>';
  h+='<div class="sectionhead"><h2>توزيع أرباح '+Y+'</h2></div>';
  if(!prs.length) h+='<div class="card"><div class="empty">مفيش مساهمين مسجلين — ضيفهم من شاشة المساهمين</div></div>';
  else {
    var sumWd=prs.reduce(function(a,r){ return a+r.withdrawn; },0);
    var sumNet=prs.reduce(function(a,r){ return a+r.net; },0);
    var sumPct=prs.reduce(function(a,r){ return a+r.pct; },0);
    h+='<div class="card"><table><thead><tr><th>المساهم</th><th>المبلغ</th><th>النسبة</th><th>نصيبه من ربح السنة</th><th>مسحوبات السنة</th><th>الصافي اللي يستلمه</th></tr></thead><tbody>'+
      prs.map(function(r){ return '<tr><td>'+APP.esc(r.name)+((r.amountDate||r.note)?'<div style="font-size:10px;color:#8A968D;margin-top:2px">'+(r.amountDate?APP.fmtDate(r.amountDate):'')+(r.amountDate&&r.note?' · ':'')+(r.note?APP.esc(r.note):'')+'</div>':'')+'</td><td class="num">'+APP.money(r.amount)+'</td><td class="num">'+APP.pctHtml(r.pct)+'</td><td class="num">'+APP.money(r.share)+'</td><td class="num">'+APP.money(r.withdrawn)+'</td><td class="num" style="font-weight:700">'+APP.money(r.net)+'</td></tr>'; }).join('')+
      '<tr><td style="font-weight:700">الإجمالي</td><td class="num" style="font-weight:700">'+APP.money(sumCap)+'</td><td class="num" style="font-weight:700">'+APP.pctHtml(sumPct)+'</td><td class="num" style="font-weight:700">'+APP.money(sumShare)+'</td><td class="num" style="font-weight:700">'+APP.money(sumWd)+'</td><td class="num" style="font-weight:700">'+APP.money(sumNet)+'</td></tr></tbody></table></div>';
    h+='<div class="card" style="padding:11px 13px"><div class="meta" style="line-height:1.9">نصيب كل مساهم = ربح السنة × نسبته، والنسبة جاية من مبلغه ÷ إجمالي المبالغ. مسحوبات السنة بتتخصم من نصيبه، والصافي هو اللي يستلمه فعليًا. مجموع الأنصبة قد ربح السنة بالظبط.</div></div>';
  }
  h+='<div class="doc-pair" style="display:flex;gap:8px;margin:10px 0 4px">'+
     '<button class="btn ghost" style="flex:1" onclick="APP.printDocImage(APP.distDoc('+Y+'))">طباعة كصورة</button>'+
     '<button class="btn" style="flex:1" onclick="APP.shareDocImage(APP.distDoc('+Y+'))">إرسال كصورة</button></div>';
  h+='<button class="btn" onclick="APP.exportClosing('+Y+')">تصدير Excel</button>';
  h+='<button class="btn ghost" onclick="APP.toggleYearLock('+Y+')">'+(locked?'فتح السنة للتعديل':'قفل السنة')+'</button>';
  var nd=APP.nodateStats();
  if(nd.count) h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">بره الحساب: '+APP.money(nd.collected)+' دفعات على عقد من غير تاريخ بيع (ربح '+APP.money(nd.realized)+').</div>';
  if(locked) h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 2px">السنة مقفولة: مفيش تعديل على عقود '+Y+' ولا دفعاتها. الأرصدة المتبقية بتتحصّل عادي بدفعات بتواريخ في السنة الجديدة.</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

APP.exportClosing=function(Y){
  Y=+Y;
  var s=APP.yearStats(Y), prs=APP.yearPartners(Y);
  var sum1=[
    ['عدد عقود '+Y, s.contracts],
    ['قيمة العقود', s.contractsValue],
    ['المقدمات اللي دخلت في '+Y, s.deposits],
    ['المحصّل في '+Y, s.collected],
    ['عدد الدفعات', s.paymentsCount],
    ['منها دفعات من غير تاريخ (اتحسبت على سنة العقد)', s.undatedCount],
    ['قيمة الدفعات من غير تاريخ', s.undatedCollected],
    ['صافي الربح المحقق', s.realized],
    ['مصروفات السنة', s.expenses],
    ['صافي بعد المصروفات', s.netAfterExpenses],
    ['ربح متوقع من أقساط لسه ما اتحصلتش (للمعلومة)', s.expected],
    ['المتبقي على العملاء آخر '+Y, s.balanceEnd]
  ];
  var sum2=prs.map(function(r){ return [r.name+((r.ended&&!r.isMgmt)?' (منتهي)':''), r.amount,
             (r.amountDate?APP.fmtDate(r.amountDate):''), (r.endDate?APP.fmtDate(r.endDate):''), r.note||'', r.pct, r.share, r.withdrawn, r.net]; });
  sum2.push(['الإجمالي', prs.reduce(function(a,r){return APP.round2(a+r.amount);},0), '', '', '',
             prs.reduce(function(a,r){return APP.round2(a+r.pct);},0),
             prs.reduce(function(a,r){return APP.round2(a+r.share);},0),
             prs.reduce(function(a,r){return APP.round2(a+r.withdrawn);},0),
             prs.reduce(function(a,r){return APP.round2(a+r.net);},0)]);
  var cons=s.contractsList.map(function(c){
    return [c.name, c.item, APP.fmtDate(c.date), c.cash, c.deposit, c.total, c.paidIn, c.balance];
  });
  var sheets=[
    {name:'ملخص '+Y, title:'تقفيل سنة '+Y+' — '+APP.db.settings.company,
     cols:[{h:'البند',w:34,num:false},{h:'المبلغ',w:16}], rows:sum1},
    {name:'توزيع '+Y, title:'توزيع أرباح سنة '+Y+' على المساهمين',
     cols:[{h:'المساهم',w:22,num:false},{h:'المبلغ',w:13},{h:'تاريخ المبلغ',w:12,num:false},{h:'ملاحظة',w:20,num:false},
           {h:'النسبة %',w:10},{h:'نصيبه من ربح السنة',w:18},{h:'مسحوبات السنة',w:14},{h:'الصافي اللي يستلمه',w:17}], rows:sum2},
    {name:'عقود '+Y, title:'عقود سنة '+Y,
     cols:[{h:'العميل',w:24,num:false},{h:'الصنف',w:22,num:false},{h:'التاريخ',w:12,num:false},{h:'الكاش',w:13},{h:'المقدم',w:12},{h:'الإجمالي',w:14},{h:'محصّل في السنة',w:14},{h:'متبقي آخر السنة',w:15}], rows:cons}
  ];
  APP.exportSheets(sheets, 'Taysir-تقفيل-'+Y+'-'+APP.today()+'.xlsx');
};
})();
