/* Al-Taysir — شاشة الترحيب + توقيع التصميم + طابعة بلوتوث حرارية + تصدير كل البيانات */
(function(){
'use strict';
var APP=window.APP;
var F='"Noto Sans Arabic",sans-serif', FK='"Noto Kufi Arabic",sans-serif';

APP.VER = '5.29';
/* احتياطي بس — boot.js بياخد رقم الإصدار الحقيقي من الأندرويد */
APP.VC = 62;
/* آخر تحديث: مصدر واحد لشاشة الإعدادات وللدليل. حدّث القايمة دي مع كل بناء،
   وبس بالحاجات اللي اتعدلت فيه فعلاً — مفيش قايمة نسخ قديمة ولا لستة مميزات. */
APP.LAST_UPDATE = {items:[
  'تجربة ٧ أيام للعميل الجديد: أي جهاز جديد يتثبت عليه التطبيق ومش مفعّل بيفتح على تجربة ٧ أيام من أول تشغيل، ومربوطة بالجهاز — وبعدها شاشة القفل زي دلوقتي. الأجهزة المفعّلة أو اللي عليها بيانات مش بتتأثر، والتجارب القديمة اللي خلصت ٣١ ديسمبر ٢٠٢٦ مش بتتجدد.',
  'إشعارات الأقساط: المنبّه اليومي بقى بيصحّي الجهاز الساعة ٩ الصبح (RTC_WAKEUP + exact لو الإذن مسموح)، وبيرجع يجدول بكره بعد كل تنبيه — بدل المنبّه القديم اللي أندرويد كان بيأجّله في وضع السكون. وفي الإعدادات سطر حالة (الإذن · القناة · المنبّه · آخر تنبيه) وزرار «جرّب إشعار دلوقتي» وزرار «اسمح بالمنبهات».',
  'العملاء اللي بلا رقم: زرار في الإعدادات بينزّل Excel بكل عميل التليفون بتاعه فاضي (بمعرّف مخفي في عمود عرضه صفر)، و«استيراد الأرقام» بيحدّث خانة التليفون بس بمطابقة المعرّف — بمعاينة قبل الحفظ (كام هيتحدّث · كام اتخطى · كام اترفض وليه)، وأي رقم بصيغة غلط بيترفض الصف. مفيش أي خانة تانية ولا مبلغ بيتلمس.',
  'دمج سجلين لنفس العميل: من ملف العميل ← «دمج مع عميل تاني» ← اختار السجل التاني ← شاشة «قبل الدمج» بأرقام السجلين والنتيجة بعد الدمج (عقود · دفعات · رصيد · أول وآخر حركة · هل فيه دفعة هتتكرر) ← تأكيد. العقود بتتنقل والسجل التاني بيتشال والحركة تتسجل في سجل التعديلات.',
  'الرفع المباشر على درايف: زرار «ارفع على درايف دلوقتي» في الإعدادات بيرفع نسخة ZIP الكاملة على مجلد درايف ثابت بضغطة، بعد إعداد مرة واحدة (رابط الرفع + مفتاح الرفع) — وحالات واضحة: نجاح · فشل بالسبب · «اتبعتت اتأكد من المجلد».'
]};
APP.SIGN = 'تصميم مهندس/ أحمد عيسى';

/* ================= شاشة الترحيب ================= */
/* شاشة الترحيب بتظهر دايمًا — مفيش إلغاء */
APP.splashOn = function(){ return true; };
/* مدة شاشة الترحيب ثابتة ٣ ثواني — مفيش إعداد للمستخدم */
APP.SPLASH_SECS = 3;
APP.splashSecs = function(){ return APP.SPLASH_SECS; };
/* المفتاح اتشال — الدالة موجودة كno-op لو حاجة قديمة نادتها */
APP.setSplashOn = function(){ return true; };
APP.setSplashSecs = function(){ return APP.SPLASH_SECS; };
APP.showSplash = function(ms){
  if(document.getElementById('splash')) return null;
  var S=APP.db.settings || {};
  var d=document.createElement('div');
  d.id='splash';
  d.innerHTML =
    '<div class="splate"><img class="slogo" src="logo.png" alt=""></div>'+
    '<div class="sname">'+APP.esc(S.company || 'التيسير للتقسيط')+'</div>'+
    '<div class="ssub">'+APP.esc(S.subtitle || '')+'</div>'+
    '<div class="sline"></div>'+
    '<div class="ssig">'+APP.SIGN+'</div>'+
    '<div class="sver">إصدار '+APP.VER+'</div>';
  document.body.appendChild(d);
  var hold = (ms === undefined) ? APP.splashSecs()*1000 : ms;
  setTimeout(function(){
    d.classList.add('out');
    setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 420);
  }, hold);
  return d;
};
APP.hideSplash = function(){
  var d=document.getElementById('splash');
  if(!d) return;
  d.classList.add('out');
  setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 420);
};

/* ================= تصدير كل البيانات في ملف واحد ================= */
APP.allDataSheets = function(portable){
  var S=APP.db.settings||{};
  var setRows=[
    ['اسم الشركة', S.company||''],
    ['الوصف', S.subtitle||''],
    ['المقدم يُخصم قبل الزيادة', (S.depositDeductsFromTotal!==false)?'نعم':'لا'],
    ['تقريب القسط', (S.installmentRounding==='exact')?'بالقرش':'جنيه صحيح'],
    ['تأكيد الدفعة', APP.payFeedbackMode?APP.payFeedbackMode():''],
    ['نسب المساهمين', 'بتتحسب من المبالغ ÷ الإجمالي'],
    ['السنوات المقفولة', (APP.lockedYears?APP.lockedYears().join(', '):'')],
    ['إجمالي العملاء', APP.db.customers.length],
    ['إجمالي العقود', APP.db.contracts.length],
    ['إجمالي الدفعات', (APP.db.payments||[]).length],
    ['تاريخ التصدير', APP.fmtDate(APP.today())]
  ];
  var cust=APP.db.customers.map(function(c){
    var st=APP.customerState(c), cl=APP.custClass?APP.custClass(st):{label:''};
    return [c.name, c.phone||'', c.area||'', c.address||'', c.birth?APP.fmtDate(c.birth):'',
            cl.label||'', st.contracts.length, APP.round2(st.total), APP.round2(st.paid),
            APP.round2(st.balance), APP.round2(st.overdueAmt), st.overdueCount||0,
            (st.lastPay?APP.fmtDate(st.lastPay.date):''), (st.nextUp?APP.fmtDate(st.nextUp):''),
            c.vip?'مميز':'', c.note||'', c.lastContact?APP.fmtDate(c.lastContact):''].concat(portable?[c.id||'']:[]);
  });
  var cons=APP.db.contracts.map(function(k){
    var ks=APP.contractState(k), c=APP.customerOf(k.customerId)||{};
    return [c.name||'', k.item||'', APP.fmtDate(k.date), APP.fmtDate(APP.regDateOf(k)), APP.round2(+k.cash||0), APP.round2(+k.deposit||0),
            +k.markup||0, +k.months||0, APP.round2(ks.total), APP.round2(ks.paid), APP.round2(ks.balance),
            k.cancelled?'ملغي':(k.freezeFrom?'مجمّد':'ساري'), (k.postpones||[]).length, (k.adjHistory||[]).length].concat(portable?[k.id||'', k.customerId||'']:[]);
  });
  var inst=[];
  APP.db.contracts.forEach(function(k){
    var ks=APP.contractState(k), c=APP.customerOf(k.customerId)||{};
    (ks.sch||[]).forEach(function(it){
      var st=(APP.itLabel(it)) ? 'تسوية' : (((+it.disc||0)>0.005) ? ('مدفوع · خصم '+APP.money(it.disc)) : ((it.status==='paid' || (+it.paid||0)>=(+it.amount||0)-0.005) ? 'مدفوع' : (it.due<APP.today()?'متأخر':'مستحق')));
      inst.push([c.name||'', k.item||'', it.n, APP.fmtDate(it.due), APP.round2(+it.amount||0),
                 st, APP.round2(+it.paid||0)].concat(portable?[k.id||'']:[]));
    });
  });
  var pays=(APP.db.payments||[]).slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; }).map(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
    var c=k?APP.customerOf(k.customerId):null;
    return [APP.fmtDate(p.date), APP.payEntryText(p), c?c.name:'', k?(k.item||''):'', APP.round2(+p.amount||0),
            portable?(p.method||''):(p.method||'كاش'), p.note||'', (p.edits||[]).length].concat(portable?[p.id||'',p.contractId||'']:[]);
  });
  var chg=(APP.changeRows?APP.changeRows({}):[]).map(function(r){
    return [APP.fmtDate(r.date), r.type, r.name, r.item, r.what, r.from, r.to, r.diff];
  });
  var aud=(APP.db.audit||[]).slice().reverse().map(function(a){
    return [(a.ts||'').slice(0,10), (a.ts||'').slice(11,16), a.action||'', a.detail||'', a.device||''];
  });
  var sheets=[
    {name:'ملخص وإعدادات', title:'ملخص وإعدادات — '+(S.company||''),
     cols:[{h:'البند',w:26},{h:'القيمة',w:30}], rows:setRows},
    {name:'المساهمين', title:'المساهمين',
     cols:[{h:'المساهم',w:24},{h:'المبلغ',w:14},{h:'تاريخ المبلغ',w:12},{h:'ملاحظة',w:20},{h:'النسبة %',w:11},
           {h:'نصيبه من الربح',w:17},{h:'المسحوبات',w:14},{h:'من الربح',w:14},{h:'من رأس المال',w:14},{h:'الصافي المستحق',w:16}],
     rows:(function(){
       return (APP.partnerRows?APP.partnerRows():[]).map(function(r){
         return [r.name, r.amount, (r.amountDate?APP.fmtDate(r.amountDate):''), r.note||'', r.pct, r.share, r.withdrawn, APP.round2(r.wdProfit||0), APP.round2(r.wdCapital||0), r.net];
       });
     })()},
    {name:'مسحوبات المساهمين', title:'مسحوبات المساهمين حتى '+APP.fmtDate(APP.today()),
     cols:[{h:'التاريخ',w:13},{h:'السنة',w:8},{h:'المساهم',w:24},{h:'المبلغ',w:14},{h:'ملاحظات',w:30}],
     rows:(function(){
       var list=(APP.withdrawalsList?APP.withdrawalsList():[]);
       return list.map(function(w){
         var pr=(APP.db.partners||[]).filter(function(x){ return x.id===w.partnerId; })[0];
         return [APP.fmtDate(w.date), String(w.date||'').slice(0,4), pr?pr.name:'', APP.round2(+w.amount||0), w.note||''];
       });
     })()},
    {name:'العملاء', title:'العملاء',
     cols:[{h:'العميل',w:24},{h:'التليفون',w:14},{h:'المنطقة',w:14},{h:'العنوان',w:22},{h:'الميلاد',w:12},
           {h:'التصنيف',w:11},{h:'عقود',w:8},{h:'إجمالي العقود',w:15},{h:'المدفوع',w:14},{h:'المتبقي',w:14},
           {h:'المتأخر',w:13},{h:'أقساط متأخرة',w:12},{h:'آخر دفعة',w:12},{h:'القسط الجاي',w:12},
           {h:'مميز',w:8},{h:'ملاحظة',w:24},{h:'آخر تواصل',w:12}],
     rows:cust},
    {name:'العقود', title:'العقود',
     cols:[{h:'العميل',w:22},{h:'الصنف',w:20},{h:'بداية العقد',w:12},{h:'تاريخ التسجيل',w:12},{h:'الكاش',w:13},{h:'المقدم',w:12},
           {h:'النسبة',w:9},{h:'الشهور',w:8},{h:'الإجمالي',w:14},{h:'المدفوع',w:13},{h:'المتبقي',w:13},
           {h:'الحالة',w:10},{h:'تأجيلات',w:9},{h:'تعديلات',w:9}],
     rows:cons},
    {name:'الأقساط', title:'جدول كل الأقساط',
     cols:[{h:'العميل',w:22},{h:'الصنف',w:18},{h:'#',w:5},{h:'الاستحقاق',w:12},{h:'المبلغ',w:13},
           {h:'الحالة',w:10},{h:'المدفوع',w:13}],
     rows:inst},
    {name:'المصروفات', title:'المصروفات',
     cols:[{h:'التاريخ',w:12},{h:'التصنيف',w:14},{h:'المبلغ',w:13},{h:'طريقة الدفع',w:12},{h:'البيان',w:30}],
     rows:(APP.expensesOfYear?APP.expensesOfYear(null):[]).map(function(e){
       return [APP.fmtDate(e.date), e.cat||'', APP.round2(+e.amount||0), e.method||'كاش', e.note||''];
     })},
    {name:'الدفعات', title:'الدفعات',
     cols:[{h:'التاريخ',w:12},{h:'تاريخ الإدخال',w:14},{h:'العميل',w:22},{h:'الصنف',w:18},{h:'المبلغ',w:13},{h:'الطريقة',w:11},
           {h:'ملاحظة',w:22},{h:'تعديلات',w:9}],
     rows:pays},
    {name:'تأجيل وتعديل', title:'الأقساط المتأجلة والمعدّلة',
     cols:[{h:'التاريخ',w:13},{h:'النوع',w:14},{h:'العميل',w:20},{h:'الصنف',w:16},{h:'البند',w:13},
           {h:'قبل',w:20},{h:'بعد',w:20},{h:'الفرق',w:12}],
     rows:chg},
    {name:'سجل التعديلات', title:'سجل التعديلات',
     cols:[{h:'التاريخ',w:12},{h:'الوقت',w:8},{h:'العملية',w:18},{h:'التفاصيل',w:40},{h:'الجهاز',w:14}],
     rows:aud}
  ];
  if(APP.cashSheet) sheets.push(APP.cashSheet());
  if(portable){
    var idCols={'العملاء':['معرّف العميل'],'العقود':['معرّف العقد','معرّف العميل'],'الأقساط':['معرّف العقد'],'الدفعات':['معرّف الدفعة','معرّف العقد']};
    sheets.forEach(function(sh){ (idCols[sh.name]||[]).forEach(function(h){sh.cols.push({h:h,w:20,num:false});}); });
    sheets.push({name:'تسويات السنوات',title:'التسويات على سنوات مقفولة',cols:[{h:'التاريخ',w:14,num:false},{h:'السنة',w:12},{h:'المبلغ',w:16},{h:'البيان',w:42,num:false}],rows:(APP.db.settlements||[]).map(function(t){return [t.date||'',t.forYear||'',t.amount||0,t.note||''];})});
    sheets.push({name:'وعود السداد',title:'وعود السداد',cols:[{h:'معرّف العميل',w:20,num:false},{h:'معرّف العقد',w:20,num:false},{h:'الموعد',w:14,num:false},{h:'المبلغ',w:16},{h:'الحالة',w:16,num:false},{h:'البيان',w:42,num:false}],rows:(APP.db.promises||[]).map(function(t){return [t.customerId||t.cid||'',t.contractId||t.kid||'',t.date||t.due||'',t.amount||0,t.status||'',t.note||''];})});
  }
  return sheets;
};
APP.exportEverything = function(){
  APP.exportSheets(APP.allDataSheets(), 'Taysir-كل-البيانات-'+APP.today()+'.xlsx');
};
APP.exportAllData = APP.exportEverything;

})();
