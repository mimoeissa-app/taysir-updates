/* Al-Taysir — سجل المعاملات المالية سنة بسنة (ملف إكسل للسنة الجديدة) */
(function(){
'use strict';
var APP=window.APP;

var LEDGER_COLS=[
  {h:'التاريخ',w:12},{h:'نوع العملية',w:14},{h:'العميل',w:24},{h:'رقم العقد',w:12},
  {h:'المبلغ',w:13},{h:'طريقة الدفع',w:12},{h:'ملاحظات',w:26},{h:'مين سجّل',w:14},
  {h:'مرجع (متسيبوش)',w:20}
];

function who(){ try{ return (window.A && A.deviceName && A.deviceName()) || 'التطبيق'; }catch(e){ return 'التطبيق'; } }
function kOf(id){ return (APP.db.contracts||[]).filter(function(k){ return k.id===id; })[0] || null; }
function custOfContract(k){ return k ? APP.customerOf(k.customerId) : null; }
function yearOf(d){ return String(d||'').slice(0,4); }
function num(n){ return APP.round2(+n||0); }

/* سنوات السجل: أي سنة فيها دفعات + السنة الحالية + السنة الجديدة */
APP.ledgerYears=function(){
  var set={};
  (APP.db.payments||[]).forEach(function(p){ var y=yearOf(p.date); if(y) set[y]=1; });
  var now=APP.yearOf(APP.today()), next=String(+now+1);
  set[String(now)]=1; set[next]=1;
  return Object.keys(set).sort();
};

/* دفعات سنة معيّنة كسجل معاملات */
APP.ledgerRows=function(year){
  var out=[];
  (APP.db.payments||[]).forEach(function(p){
    if(yearOf(p.date)!==String(year)) return;
    var k=kOf(p.contractId), c=custOfContract(k);
    out.push({d:p.date, r:[APP.fmtDate(p.date), 'دفعة', c?c.name:'', k?('#'+String(k.id).slice(-6)):'',
              num(p.amount), p.method||'كاش', p.note||'', who(), p.id+'|'+(k?k.id:'')]});
  });
  (APP.db.withdrawals||[]).forEach(function(w){
    if(yearOf(w.date)!==String(year)) return;
    var pr=(APP.db.partners||[]).filter(function(x){ return x.id===w.partnerId; })[0];
    out.push({d:w.date, r:[APP.fmtDate(w.date), 'مسحوبات المساهمين', pr?pr.name:'', '',
              num(w.amount), '', w.note||'', who(), w.id+'|'+(w.partnerId||'')]});
  });
  (APP.db.expenses||[]).forEach(function(e){
    if(yearOf(e.date)!==String(year)) return;
    out.push({d:e.date, r:[APP.fmtDate(e.date), 'مصروف', (e.cat||'أخرى'), '',
              num(e.amount), e.method||'كاش', e.note||'', who(), e.id+'|exp']});
  });
  out.sort(function(a,b){ return (a.d||'')<(b.d||'')?-1:1; });
  return out.map(function(x){ return x.r; });
};

/* كل الأقساط في كل السنوات */
APP.ledgerDueRows=function(){
  var out=[];
  APP.db.contracts.forEach(function(k){
    var c=custOfContract(k), st=APP.contractState(k);
    (st.sch||[]).forEach(function(it){
      var stt=(it.status==='paid')?'مدفوع':(it.status==='overdue'?'متأخر':(it.paid>0?'جزئي':'مستحق'));
      out.push([yearOf(it.due), APP.fmtDate(it.due), c?c.name:'', '#'+String(k.id).slice(-6),
                num(it.amount), stt, (k.item||''), num(it.paid)]);
    });
  });
  out.sort(function(a,b){ return a[1]<b[1]?-1:1; });
  return out;
};

/* ملخص سنة */
APP.ledgerSummary=function(year){
  var collected=0, payCount=0;
  (APP.db.payments||[]).forEach(function(p){
    if(yearOf(p.date)!==String(year)) return;
    collected=APP.round2(collected+num(p.amount)); payCount++;
  });
  var due=0, dueCount=0, paidOnDue=0;
  APP.db.contracts.forEach(function(k){
    (APP.contractState(k).sch||[]).forEach(function(it){
      if(yearOf(it.due)!==String(year)) return;
      due=APP.round2(due+num(it.amount)); dueCount++;
      paidOnDue=APP.round2(paidOnDue+num(it.paid));
    });
  });
  var withdrawn=0, wdCount=0;
  (APP.db.withdrawals||[]).forEach(function(w){
    if(yearOf(w.date)!==String(year)) return;
    withdrawn=APP.round2(withdrawn+num(w.amount)); wdCount++;
  });
  var balance=0;
  APP.db.customers.forEach(function(c){ balance=APP.round2(balance+APP.customerState(c).balance); });
  return {collected:collected, payCount:payCount, due:due, dueCount:dueCount, paidOnDue:paidOnDue,
          withdrawn:withdrawn, wdCount:wdCount, expenses:withdrawn,
          net:APP.round2(collected-withdrawn), balance:balance};
};

/* أرصدة افتتاحية للسنة الجديدة: المتبقي على كل عميل آخر السنة السابقة */
APP.ledgerOpening=function(fromYear){
  var out=[];
  APP.db.customers.forEach(function(c){
    var st=APP.customerState(c);
    if(st.balance<=0.5) return;
    out.push([c.name||'', c.phone||'', st.contracts.length, APP.round2(st.balance),
              'رصيد مرحّل من '+fromYear+' — مايتسجلش كدفعة في السنة الجديدة']);
  });
  out.sort(function(a,b){ return b[3]-a[3]; });
  return out;
};

APP.ledgerSheets=function(){
  var now=APP.yearOf(APP.today()), next=String(+now+1), nowS=String(now);
  var years=APP.ledgerYears();
  var sheets=[];

  sheets.push({name:'تعليمات', title:'سجل المعاملات المالية — إزاي تستخدمه',
    cols:[{h:'البند',w:24},{h:'الشرح',w:64}],
    rows:[
      ['الغرض','سجل معاملات مالية لكل سنة على حدة. السنة '+nowS+' أرشيف كامل، والسنة '+next+' فاضية جاهزة للتسجيل.'],
      ['ورقة كل سنة','ورقة باسم السنة فيها كل معاملاتها بنفس الأعمدة: التاريخ · نوع العملية · العميل · رقم العقد · المبلغ · طريقة الدفع · ملاحظات · مين سجّل.'],
      ['الأقساط','ورقة «الأقساط» فيها كل قسط في كل السنوات: السنة، الاستحقاق، العميل، العقد، المبلغ، الحالة، المدفوع.'],
      ['الترحيل','ورقة «أرصدة افتتاحية '+next+'» فيها المتبقي على كل عميل آخر '+nowS+'. الرصيد ده مرحّل، ومايتسجلش كدفعة في '+next+' عشان مايتحسبش مرتين.'],
      ['الملخص','ورقة «ملخص <السنة>»: إجمالي المحصّل · إجمالي المستحق · إجمالي المصروفات · الصافي.'],
      ['مسحوبات المساهمين','البند الوحيد للمصروفات في التطبيق. كل سحب بيتسجل باسم المساهم وتاريخه ومبلغه، وبيتخصم من المحصّل: الصافي = المحصّل − مسحوبات المساهمين.'],
      ['مصدر البيانات','الملف ده تصدير من التطبيق. البيانات الأصلية في التطبيق زي ما هي — التصدير مايحذفش ولا يصفّر أي حاجة.'],
      ['الاستيراد','لو عدّلت الملف وعايز ترجّعه للتطبيق: التقارير ← تصدير Excel ← «استيراد تعديلات من ملف السجل». التطبيق يعرض معاينة قبل أي تغيير: كام صف جديد وكام مكرر وكام صف فيه مشكلة، والأرقام قبل وبعد.'],
      ['عمود «مرجع»','آخر عمود فيه رقم الحركة ورقم العقد — متغيّروش ومتمسحوش. عليه التطبيق يعرف إن الصف اتستورد قبل كده، فمستحيل نفس الدفعة تتضاف مرتين. الصفوف اللي بتضيفها بإيدك سيب عمود المرجع فاضي.'],
      ['الحذف','لو شلت صف من الملف، التطبيق مايحذفش الحركة اللي عنده — بيقولك في الملخص إن فيه صفوف في التطبيق مش في الملف وسابها زي ما هي.']
    ]});

  years.forEach(function(y){
    var isFuture=(+y>+now);
    sheets.push({name:y, title:'معاملات سنة '+y+(isFuture?' — جاهزة للتسجيل':' — أرشيف كامل'),
      cols:LEDGER_COLS, rows:isFuture?[]:APP.ledgerRows(y)});
  });

  years.forEach(function(y){
    var s=APP.ledgerSummary(y);
    sheets.push({name:'ملخص '+y, title:'ملخص سنة '+y,
      cols:[{h:'البند',w:26},{h:'القيمة',w:18}],
      rows:[
        ['إجمالي المحصّل', APP.round2(s.collected)],
        ['عدد الدفعات', s.payCount],
        ['إجمالي المستحق (أقساط السنة)', APP.round2(s.due)],
        ['عدد الأقساط', s.dueCount],
        ['المدفوع من أقساط السنة (من كل الدفعات، أي سنة)', APP.round2(s.paidOnDue)],
        ['إجمالي مسحوبات المساهمين', APP.round2(s.withdrawn)],
        ['عدد حركات السحب', s.wdCount],
        ['الصافي (المحصّل − مسحوبات المساهمين)', APP.round2(s.net)],
        ['إجمالي المصروفات المسجلة', APP.round2(APP.expenseTotal?APP.expenseTotal(y):0)],
        ['صافي بعد المسحوبات والمصروفات', APP.round2(s.net-(APP.expenseTotal?APP.expenseTotal(y):0))],
        ['مصروفات تانية (مش مسجلة في التطبيق)', 0],
        ['إجمالي المتبقي على العملاء آخر السنة', APP.round2(s.balance)]
      ]});
  });

  sheets.push({name:'الأقساط', title:'كل الأقساط — كل السنوات',
    cols:[{h:'السنة',w:8},{h:'الاستحقاق',w:12},{h:'العميل',w:24},{h:'رقم العقد',w:12},
          {h:'المبلغ',w:13},{h:'الحالة',w:11},{h:'الصنف',w:24},{h:'المدفوع',w:13}],
    rows:APP.ledgerDueRows()});

  sheets.push({name:'أرصدة افتتاحية '+next, title:'أرصدة افتتاحية '+next+' — المتبقي على كل عميل آخر '+nowS,
    cols:[{h:'العميل',w:24},{h:'التليفون',w:15},{h:'عدد العقود',w:11},{h:'الرصيد المرحّل',w:15},{h:'ملاحظة',w:44}],
    rows:APP.ledgerOpening(nowS)});

  return sheets;
};

APP.exportYearLedger=function(){
  var sheets=APP.ledgerSheets();
  APP.exportSheets(sheets, 'Taysir-سجل-المعاملات-'+APP.yearOf(APP.today())+'-'+String(+APP.yearOf(APP.today())+1)+'.xlsx');
};

})();
