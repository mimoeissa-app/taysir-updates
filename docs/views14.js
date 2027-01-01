/* Al-Taysir — شاشة الترحيب + توقيع التصميم + طابعة بلوتوث حرارية + تصدير كل البيانات */
(function(){
'use strict';
var APP=window.APP;
var F='"Noto Sans Arabic",sans-serif', FK='"Noto Kufi Arabic",sans-serif';

APP.VER = '5.27';
/* احتياطي بس — boot.js بياخد رقم الإصدار الحقيقي من الأندرويد */
APP.VC = 60;
/* آخر تحديث: مصدر واحد لشاشة الإعدادات وللدليل. حدّث القايمة دي مع كل بناء،
   وبس بالحاجات اللي اتعدلت فيه فعلاً — مفيش قايمة نسخ قديمة ولا لستة مميزات. */
APP.LAST_UPDATE = {items:[
  'شاشة التفعيل بقى فيها QR تحت رقم الجهاز — تمسحه بكاميرا أي موبايل وتاخده للمولّد بدل ما تكتب الرقم بإيدك.',
  'زرار «امسح الكود (كاميرا)» في شاشة التفعيل: تصوّر QR الكود بكاميرا الموبايل، والتطبيق يقرا الكود من الصورة ويفعّل على طول — من غير أي صلاحية كاميرا للتطبيق نفسه.',
  'الكود الخاص: كود واحد موقّع بيفتح التطبيق على أي جهاز، ومش مربوط برقم جهاز ولا بتاريخ — بيظهر في الإعدادات «مفعّلة — ترخيص خاص». كود جهاز عادي زي ما هو، والكود المتلاعب فيه بيترفض زي الأول.',
  'شريط «فيه إصدار جديد» في نسخة الويب اتظبط شكله: بقى كارت في نص الشاشة بعرض معقول، الكلام في سطر والزرار جنبه، ومش بيتمط على عرض الشاشة كله.',
  'الرئيسية بقى فيها سطر صغير تحت الأزرار بيقول إنت على أي إصدار، ولو التطبيق على آخر إصدار بيكتب كده — عشان تعرف النسخة اللي شغالة من غير ما تدخل الإعدادات.',
  'شاشة التفعيل بقت تقول سبب الرفض الحقيقي: المتصفح مش بيدعم التحقق الآمن، أو الكود ناقص/زيادة حروف، أو التوقيع مش مطابق للجهاز، أو مش قادر يحفظ الترخيص. وتحت الشاشة سطر صغير فيه اسم المتصفح وإصداره وهل التحقق الآمن متاح.',
  'نسخة الكمبيوتر بقت متناسبة مع شاشة الديسكتوب: التطبيق بيتعرض في إطار في نص الشاشة بعرض معقول بدل ما يتمط على العرض كله، والخط والمسافات والأزرار كبرت مع العرض، والقوايم الطويلة بقت كروت في عمودين، والجداول بتستغل العرض. الموبايل زي ما هو بالحرف.',
  'نسخة الويب (الكمبيوتر) بقت بتفحص التحديث بنفسها من غير جسر أندرويد: لو فيه إصدار أحدث بيظهر شريط تحت «فيه إصدار جديد — اضغط تحديث»، ولو الفحص فشل مفيش رسالة خطأ بتظهر على الصفحة.',
  'سقف السحب الشهري بقى ٥٠٪ من نصيب المساهم في ربح الشهر المحصّل بعد مصروفاته — شهر بشهر من غير ترحيل، والشهر الخاسر أو اللي من غير تحصيل سقفه صفر.',
  'شاشة تسجيل السحب بتوري نصيب الشهر والسقف وسحب الشهر والباقي، وانقسام المبلغ: من نصيب الربح ومن رأس المال — وتحذير قبل الحفظ.',
  'بند «مسحوبات من رأس المال» منفصل عن «من الربح» في المساهمين والتقفيل والإكسل وصورة التوزيع، وزرار «إعادة حساب المسحوبات على القاعدة الجديدة» بشاشة قبل/بعد.',
  'اتشالت خاصية غرامة التأخير من التطبيق بالكامل.',
  'ملف العميل: كارت واحد فوق فيه كل أرقام العميل (الرصيد · المدفوع · المتأخر · عدد العقود · المستحق الشهري · شريط المسدد · آخر دفعة · القسط الجاي) بدل كارت الأربع خلايا والكارت الأخضر، وكارت «تجميع العقود المفتوحة» اتشال — مفيش رقم متكرر في الشاشة.',
  'شاشة الإعدادات اتقصّرت: تقريب القسط اتشال (القاعدة ثابتة ومكتوبة في خيارات العقد)، ملخص الفتح بقى مفعّل دايمًا، المرونة وحد منع العمليات اتنقلوا لجدول الأقساط، والتذكير بقى شغال تلقائي كل ٣ أيام.',
  'قاعدة «المقدم يُخصم قبل حساب الزيادة» اتنقلت من الإعدادات لشاشة «عقد جديد» وبقت بتتسجل على العقد نفسه.',
  'رقم التليفون بقى بيتعرض في اتجاهه الصح: علامة + في أول الرقم مش في آخره — في الشاشة وفي الطباعة وفي الصورة.',
  'كارت «تجميع العقود المفتوحة» في أول ملف العميل: عدد العقود · المستحق الشهري (مجموع قيم الأقساط) · المتبقي من العقود · المدفوع من العقود — للعقود المفتوحة بس، والمقفول والمسدد مش داخل في الحساب. نفس الأرقام بقت في ملف العميل المطبوع وكصورة.',
  'كل عقد جديد بيسجل خروج نقدي تلقائي من الخزنة بسعر الكاش بتاعه بتاريخ العقد — المقدم بيفضل داخل زي ما هو، والعقود القديمة مش بتترحّل.',
  'كل سحب مساهم بيتسجل نقدي من الخزنة وبيتخصم منها على طول: اتشالت خانة «طريقة السحب» من الفورم، والسحوبات القديمة اللي كانت بطريقة تانية بقت بتتحسب في الخزنة زيها زي الباقي.',
  'كل شاشات التأكيد بقت ديالوج جوه التطبيق بعنوان عربي واضح («فرق في النقد» · «فرق في المطابقة» · «قفل سنة» · «تأجيل الأقساط» · «تصدير ملف غير مشفّر» …) بدل ديالوج أندرويد اللي كان بيعرض «تعرض الصفحة في file:///».',
  'ملف العميل بقى يفتح على كارت العقود أول حاجة فوق، وتحتيه الأرصدة والزراير وباقي الكروت.',
  'كارت المساهم: زرار «تفصيل» جنب كل مساهم — شاشة سنة واحدة فيها نصيبه من الربح المحصل (الرقم الكبير)، مبلغه ونسبته، إيداعاته ومسحوباته، والصافي اللي ليه، ومن فين الرقم ده، وإزاي نسبته اتغيّرت بالفترات. مع طباعة وإرسال كصورة.',
  'إيداع للمساهم: زرار «إيداع» جنب كل مساهم — المبلغ والتاريخ والملاحظة. مبلغه بيزيد من تاريخ الإيداع ونسبته بتتغيّر من نفس اليوم: الربح اللي قبل التاريخ بالنسبة القديمة واللي بعده بالجديدة، يوم بيوم. وقايمة «إيداعات المساهمين» تحت المسحوبات بتوريك كل إيداع بتاريخه ومبلغه وملاحظته.',
  'شاشة التحصيل: التاريخ اللي في كل صف بقى تاريخ أول قسط مستحق على العقد — مش تاريخ آخر العقد. والقايمة اتقسمت قسمين: «مستحق الآن» (اللي تاريخه جه فعلًا وبس) و«القسط الجاي» (مرتب بالتاريخ، وفيه ميعاد القسط الجاي والمتبقي على العقد).',
  'إجمالي المستحق للتحصيل بقى يحسب اللي تاريخه جه فعلًا بس — القسط اللي عليه زيادة متقدمة وتاريخه لسه مجاش مش بيتحسب مستحق زي الأول.',
  'النسخة الاحتياطية من الرئيسية بضغطة: بتتحفظ في مجلد Taysir جوه التنزيلات باسم فيه التاريخ والوقت، وبتتفتح نافذة الإرسال على طول تبعتها واتساب أو درايف.',
  'استرجاع نسخة من الرئيسية: التطبيق بيلاقي النسخ اللي على الجهاز (التنزيلات ومجلد واتساب) ويعرض آخر ٥ بالتاريخ وعدد العملاء والعقود والدفعات — تدوس واحدة وتشوف قبل/بعد وتوافق.',
  'بيانات الجهاز في العقد: النوع والموديل والسيريال وتاريخ الشراء وصورة واحدة للجهاز. السيريال والموديل بيطلعوا في العقد المطبوع وكشف الحساب، والصورة جوه البرنامج على ملف العميل بس.',
  'شاشة «مستحق بكره»: كل اللي عليهم قسط بكره في شاشة واحدة، وزرار واتساب لكل واحد برسالة جاهزة باسمه ومبلغه وتاريخه — الإرسال بإيدك.',
  'إيصال الدفع بقى يتبعت كصورة على واتساب بعد تسجيل الدفعة، ونسخة احتياطية تلقائية كل يوم على التليفون مع تنبيه لو عدّى أسبوع من غير نسخة.',
  'جدول المساهمين بيرتب نفسه من الأعلى نسبة للأقل، والترتيب بيتحدث لوحده مع أي تعديل في المبالغ.'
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
