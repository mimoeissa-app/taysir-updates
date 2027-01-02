/* Al-Taysir — views: home, customers, customer, collect */
(function(){
'use strict';
var APP=window.APP;

function kpi(lbl, val, note, cls, dot){
  return '<div class="kpi '+(cls||'')+'"><div class="lbl">'+(dot?'<span class="dot '+dot+'"></span>':'')+lbl+'</div>'+
    '<div class="val">'+val+'</div><div class="note">'+(note||'')+'</div></div>';
}

function dueList(rows){
  if(!rows.length) return '<div class="card"><div class="empty">لا يوجد مستحق اليوم</div></div>';
  return '<div class="card">'+rows.map(function(r){
    return '<button class="row" onclick="APP.go(\'#/customer/'+r.cid+'\')">'+
      '<div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.esc(r.name)+'</div><div class="meta">'+APP.esc(r.item)+' · القسط '+r.n+' من '+r.months+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(r.amount)+'</div><span class="chip y">مستحق اليوم</span></div></button>';
  }).join('')+'</div>';
}

APP.VIEWS = APP.VIEWS || {};

APP.VIEWS.home = function(){
  /* ترحيل مشتريات العقود القديمة بيحصل مرة واحدة لوحده، والإشعار بيظهر تحت */
  try{ if(APP.autoLegacyCash) APP.autoLegacyCash(); }catch(e){}
  /* تصحيح مشتريات عقد 28/12 — مرة واحدة تلقائي مع التحديث لو الشروط متطابقة */
  try{ if(APP.autoCashOutFix) APP.autoCashOutFix(); }catch(e){}
  APP._q='';   /* بحث الرئيسية بيبدأ فاضي كل مرة — عشان ما يفلترش شاشة العملاء من غير ما يكون مكتوب */
  var s=APP.stats(), mk=APP.today().slice(0,7), i, c, st;
  var dueRows=[], over=[];
  for(i=0;i<APP.db.customers.length;i++){
    c=APP.db.customers[i]; st=APP.customerState(c);
    st.contracts.forEach(function(k){
      var ks=APP.contractState(k);
      ks.sch.forEach(function(it){
        if(it.status==='due') dueRows.push({cid:c.id,name:c.name,item:k.item,n:it.n,months:k.months,amount:it.amount-it.paid,due:it.due});
        if(it.status==='overdue') over.push({cid:c.id,name:c.name,item:k.item,amount:it.amount-it.paid,due:it.due});
      });
    });
  }
  dueRows.sort(function(a,b){ return a.due<b.due?-1:1; });
  var overByCust={};
  over.forEach(function(o){ overByCust[o.cid]=overByCust[o.cid]||{cid:o.cid,name:o.name,amount:0,count:0,oldest:o.due};
    overByCust[o.cid].amount+=o.amount; overByCust[o.cid].count++; if(o.due<overByCust[o.cid].oldest) overByCust[o.cid].oldest=o.due; });
  var overList=Object.keys(overByCust).map(function(k){ return overByCust[k]; }).sort(function(a,b){ return b.amount-a.amount; }).slice(0,3);

  var h=APP.header({logo:true,title:APP.db.settings.company,sub:APP.db.settings.subtitle});
  h+='<div class="scroll">';
  /* خانة بحث واحدة بس في الرئيسية: شريط البحث العام اللي في الهيدر (بيفتح البحث الشامل).
     خانة «البحث السريع» القديمة اتشالت عشان ميبقاش فيه خانتين فوق بعض. */
  h+='<div class="bigbtns">'+
     '<button class="bigbtn g" onclick="APP.openPay(null,null)">تسجيل دفعة</button>'+
     '<button class="bigbtn" onclick="APP.go(\'#/new\')">عقد جديد</button>'+
     '<button class="bigbtn" onclick="APP.openNewCustomer()">عميل جديد</button>'+
     '<button class="bigbtn" onclick="APP.go(\'#/rep-remind\')">تذكير المتأخرين</button>'+
     '<button class="bigbtn" onclick="APP.backupAndShare()">نسخة احتياطية</button>'+
     '<button class="bigbtn" onclick="APP.go(\'#/restore-list\')">استرجاع نسخة</button>'+
     '</div>';
  try{
    var _u=(APP.updLast?APP.updLast():null)||{};
    var _upd=_u.error?(' · آخر فحص فشل') : (_u.vc?(_u.newer?(' · فيه إصدار أحدث '+(_u.name||'')):' · إنت على آخر إصدار'):'');
    h+='<div class="verchip">الإصدار <b>'+APP.esc(APP.VER||'')+'</b>'+_upd+'</div>';
  }catch(e){}
  /* كارت أحمر واحد على الرئيسية بيفتح «التحذيرات المهمة» (مساهمين · نسخة احتياطية · تأخيرات) */
  if(APP.partnerWarnHtml) h+=APP.partnerWarnHtml();
  try{
    var _tl=(APP.licCode && APP.licCode()) ? 0 : (APP.licTrialLeft ? APP.licTrialLeft() : 0);
    var _tlLbl=(APP.licTrialLabel && APP.licTrialLeft()>0) ? APP.licTrialLabel() : '';
    if(_tl>0 && _tl<=7) h+='<button class="card" style="display:block;width:100%;text-align:right;padding:12px 13px;background:#FFF7E6;border-color:#F3E2BE;margin-top:10px" onclick="APP.go(\'#/activate\')">'+
      '<div style="font-size:12.5px;font-weight:700;color:#8A5A00">'+(_tlLbl?(_tlLbl+' · باقي '+_tl+' يوم'):('باقي '+_tl+' يوم في نسخة التجربة'))+'</div>'+
      '<div style="font-size:11px;color:#7A5A20;margin-top:4px;line-height:1.7">بعد كده التطبيق هيطلب كود تفعيل. ابعت رقم الجهاز للمورد وخد الكود قبل الميعاد.</div></button>';
  }catch(e){}
  /* تذكير: نسخة التجربة */
  h+='<div style="display:flex;gap:8px;margin-bottom:10px">'+
     '<button class="btn ghost" style="flex:1" onclick="APP.go(\'#/today\')">لوحة النهاردة</button>'+
     '<button class="btn ghost" style="flex:1" onclick="APP.go(\'#/quote\')">حاسبة عرض سعر</button></div>';
  try{ if(APP.legacyNoticeHtml) h+=APP.legacyNoticeHtml(); }catch(e){}
  try{ if(APP.cashOutFixNoticeHtml) h+=APP.cashOutFixNoticeHtml(); }catch(e){}
  h+='<div class="grid">'+
     kpi('مستحق اليوم', s.dueCount+' قسط', APP.money(s.dueAmt)+' ج.م','','y')+
     kpi('متأخر', APP.money(s.overdueAmt), s.overdueCount+' قسط · '+s.overdueCustomers+' عميل','red','r')+
     '</div>';

  h+='<div class="sectionhead"><h2>مستحق اليوم</h2><button onclick="APP.go(\'#/collect\')">عرض الكل</button></div>';
  h+=dueList(dueRows);
  if(overList.length){
    h+='<div class="sectionhead"><h2>متأخرات</h2><button onclick="APP.go(\'#/collect\')">عرض الكل</button></div><div class="card">';
    h+=overList.map(function(o){
      return '<button class="row" onclick="APP.go(\'#/customer/'+o.cid+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.esc(o.name)+'</div><div class="meta">'+o.count+' قسط متأخر · أقدم قسط '+APP.fmtDate(o.oldest)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(o.amount)+'</div><span class="chip r">متأخر</span></div></button>';
    }).join('')+'</div>';
  }
  var nd=APP.nearDoneContracts();
  if(nd.length){
    h+='<div class="sectionhead"><h2>عقود قربت تخلص</h2><span style="font-size:11px;color:#6B7A70">'+nd.length+' عقد</span></div><div class="card">';
    h+=nd.slice(0,4).map(function(x){
      return '<button class="row" onclick="APP.go(\'#/customer/'+x.c.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
        '<div><div class="nm">'+APP.esc(x.c.name)+'</div><div class="meta">'+APP.esc(x.k.item||'عقد')+' · '+
        (x.left===1?'باقي آخر قسط':'باقي قسطين')+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(x.next.amount)+'</div><span class="chip y">'+APP.fmtDate(x.next.due)+'</span></div></button>';
    }).join('')+'</div>';
  }
  h+='</div>';
  APP.render(h,'home');
};

/* صفوف العملاء بعد البحث والفلتر — من غير أي رسم للشاشة (عشان الكيبورد ما يقفلش) */
APP.custRows = function(){
  var q=(APP._q||'').trim();
  var filter=APP._filter||'all';
  var activeC=APP.db.customers.filter(function(c){ return !c.archived; });
  var baseC = (filter==='arch') ? APP.db.customers.filter(function(c){ return c.archived; }) : activeC;
  var rows=baseC.map(function(c){ var st=APP.customerState(c); return {c:c, st:st, cls:APP.custClass(st)}; });
  if(q) rows=rows.filter(function(r){ return APP.nameMatch(r.c.name||'', r.c.phone||'', q); });
  if(filter==='good') rows=rows.filter(function(r){ return r.cls.key==='good'; });
  if(filter==='over') rows=rows.filter(function(r){ return r.st.overdueCount>0; });
  if(filter==='bad') rows=rows.filter(function(r){ return r.cls.key==='bad'; });
  if(filter==='due') rows=rows.filter(function(r){ return r.st.dueCount>0; });
  if(filter==='paid') rows=rows.filter(function(r){ return r.st.balance<=0.5; });
  /* الترتيب التلقائي: اللي عليه متأخر الأول (بالمتأخر)، وبعدين بالأكبر رصيد */
  rows.sort(function(a,b){
    var ao=+a.st.overdueAmt||0, bo=+b.st.overdueAmt||0;
    if(Math.abs(bo-ao)>0.005) return bo-ao;
    return (b.st.balance-a.st.balance);
  });
  return rows;
};

/* القايمة بس — بتترسم لوحدها جوه #cust-list من غير ما خانة البحث تتبني تاني */
APP.custListHtml = function(){
  var rows=APP.custRows();
  if(!rows.length) return '<div class="card"><div class="empty">لا يوجد عملاء مطابقون</div></div>';
  return '<div class="card">'+rows.map(function(r){
    var st=r.st, cls=r.cls;
    var chip = cls.key==='bad' ? '<span class="chip x">مشكلة</span>'
            : cls.key==='late' ? '<span class="chip r">متأخر '+APP.money(st.overdueAmt)+'</span>'
            : (st.balance<=0.5 ? '<span class="chip g">مسدد</span>' : '<span class="chip n">منتظم</span>');
    var meta = st.contracts.length+' عقد · التالي '+(st.next?APP.fmtDate(st.next):'—');
    if(cls.key!=='good' && st.lateDays) meta += ' · متأخر '+st.lateDays+' يوم';
    if(r.c.archived){ meta='مؤرشف '+(r.c.archivedAt?APP.fmtDate(r.c.archivedAt):'')+' · '+st.contracts.length+' عقد'; chip='<span class="chip n">مؤرشف</span>'; }
    return '<button class="row" onclick="APP.go(\'#/customer/'+r.c.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+(r.c.vip?'<span class="vipstar">★</span>':'')+APP.esc(r.c.name)+'</div><div class="meta">'+meta+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(st.balance)+'</div>'+chip+'</div></button>';
  }).join('')+'</div>';
};

APP.VIEWS.customers = function(){
  var q=(APP._q||'').trim();
  var filter=APP._filter||'all';
  var archCount=APP.db.customers.filter(function(c){ return c.archived; }).length;
  var activeC=APP.db.customers.filter(function(c){ return !c.archived; });
  var overCount=activeC.filter(function(c){ return APP.customerState(c).overdueCount>0; }).length;
  var badCount=activeC.filter(function(c){ return APP.custClass(APP.customerState(c)).key==='bad'; }).length;

  var h=APP.header({title:'العملاء',sub:activeC.length+' عميل'+(archCount?(' · '+archCount+' مؤرشف'):''),action:'<button class="iconbtn" onclick="APP.go(\'#/new\')">+</button>'});
  h+='<div class="scroll">';
  h+='<div class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="cust-q" placeholder="ابحث بالاسم أو رقم التليفون" value="'+APP.esc(q)+'" oninput="APP.searchCustomers(this.value)"></div>';
  h+='<div class="filters">'+
     '<button class="f '+(filter==='all'?'on':'')+'" onclick="APP.setFilter(\'all\')">الكل</button>'+
     '<button class="f '+(filter==='good'?'on':'')+'" onclick="APP.setFilter(\'good\')">منتظم</button>'+
     '<button class="f '+(filter==='over'?'onr':'')+'" onclick="APP.setFilter(\'over\')">متأخر '+overCount+'</button>'+
     '<button class="f '+(filter==='bad'?'onr':'')+'" onclick="APP.setFilter(\'bad\')">مشكلة '+badCount+'</button>'+
     '<button class="f '+(filter==='due'?'on':'')+'" onclick="APP.setFilter(\'due\')">مستحق اليوم</button>'+
     '<button class="f '+(filter==='paid'?'on':'')+'" onclick="APP.setFilter(\'paid\')">مسدد</button>'+
     (archCount?('<button class="f '+(filter==='arch'?'on':'')+'" onclick="APP.setFilter(\'arch\')">الأرشيف '+archCount+'</button>'):'')+'</div>';
  h+='<div id="cust-list">'+APP.custListHtml()+'</div>';
  h+='</div>';
  APP.render(h,'customers');
};

/* الكتابة بتعيد رسم القايمة بس — خانة البحث نفسها ما بتتبنيش تاني، فالكيبورد بيفضل مفتوح */
APP.searchCustomers = function(v){
  APP._q=v;
  var el=document.getElementById('cust-list');
  if(el){ el.innerHTML=APP.custListHtml(); }
  else { APP.VIEWS.customers(); }
};
APP.setFilter = function(f){ APP._filter=f; APP.VIEWS.customers(); };

/* كارت تجميع العقود المفتوحة — باين أول حاجة عند فتح ملف العميل */
/* كارت ١ في ملف العميل: الرصيد المتبقي + المدفوع + المتأخر + عدد العقود + إجمالي التعاقد
   + شريط المسدد + آخر دفعة + القسط الجاي. كل رقم بيظهر مرة واحدة بس في الشاشة. */
APP.custTopCard = function(c, st){
  var a=APP.openAggOf(c.id);
  var pct = st.total ? Math.min(100, Math.round(st.paid/st.total*100)) : 0;
  var cell=function(k,v,d){ return '<div class="c"><div class="k">'+k+'</div><div class="v">'+v+'</div>'+(d?'<div class="d">'+d+'</div>':'')+'</div>'; };
  var h='<div class="hero" id="cust-top">'+
    '<div class="l">الرصيد المتبقي</div><div class="v">'+APP.money(st.balance)+'</div>'+
    '<div class="s">مسدد '+pct+'% من قيمة العقود</div>'+
    '<div style="height:6px;background:rgba(255,255,255,.2);border-radius:4px;margin-top:9px"><div style="height:6px;width:'+pct+'%;background:#E1A02E;border-radius:4px"></div></div>'+
    '<div class="hero2">'+
      cell('المدفوع', APP.money(st.paid), '')+
      cell('المتأخر', APP.money(st.overdueAmt), (st.overdueAmt>0.5?('أقدم متأخر من '+(st.lateDays||0)+' يوم'):'مفيش أقساط متأخرة'))+
    '</div>'+
    '<div class="hero2">'+
      cell('عدد العقود', String(st.contracts.length), (a.closed?('منها '+a.count+' مفتوحة'):'كلها مفتوحة'))+
      cell('المستحق الشهري', APP.money(a.monthly), 'مجموع أقساط المفتوحة')+
    '</div>'+
    '<div class="hero2">'+
      cell('آخر دفعة', (st.lastPay?APP.money(st.lastPay.amount):'—'), (st.lastPay?APP.fmtDate(st.lastPay.date):'مفيش دفعات'))+
      cell((st.nextUp?'القسط الجاي':'أقدم متأخر'), (st.nextUp?APP.money(st.nextUpAmt):(st.next?APP.money(st.nextAmt):'—')),
           (st.nextUp?APP.fmtDate(st.nextUp):(st.next?APP.fmtDate(st.next):'مفيش أقساط')))+
    '</div>'+
    (st.credit>0.005?('<div class="hero2">'+cell('رصيد للعميل', APP.money(st.credit), 'دفعة زيادة')+'<div class="c"></div></div>'):'')+
    '<div class="herlink" onclick="APP.go(\'#/statement/'+c.id+'\')"><span class="a">كشف حساب العميل</span><span class="b">عرض ›</span></div></div>';
  return h;
};

/* كارت «تجميع العقود المفتوحة» اتشال — المستحق الشهري بقى جوه كارت الرصيد فوق */

APP.VIEWS.customer = function(id){
  var c=APP.customerOf(id);
  if(!c){ APP.go('#/customers'); return; }
  var st=APP.customerState(c), cls=APP.custClass(st);
  var clsChip = cls.key==='bad'?'x':(cls.key==='late'?'r':'g');
  var vipBtn='<button class="vipbtn'+(c.vip?' on':'')+'" style="margin-left:6px" onclick="APP.toggleVip(\''+c.id+'\')" aria-label="عميل مميز">★</button>';
  var _kblock='';
  _kblock+='<div class="search" style="margin:8px 0 10px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="cq" placeholder="دوّر جوه ملف العميل: صنف · تاريخ · حالة" oninput="APP.custSearch(this.value)"></div>';
  _kblock+='<div class="sectionhead"><h2>العقود</h2></div>';
  if(!st.contracts.length) _kblock+='<div class="card"><div class="empty">لا توجد عقود</div></div>';
  st.contracts.forEach(function(k,idx){
    var ks=APP.contractState(k);
    var instAmt = ks.sch.length ? ks.sch[0].amount : 0;
    var rawFirst = APP.round2((+k.total||0)/(+k.months||1));
    var rndTag = (instAmt%10===0 && APP.round2(instAmt)!==rawFirst) ? ' (مقرّب ١٠)' : '';
    var qs=[k.item||'', APP.fmtDate(k.date), (k.months||0)+' قسط', APP.money(ks.balance), APP.money(k.total),
             (k.cancelled?'ملغي':(k.freezeFrom?'مجمّد':(ks.overdue?'متأخر':'منتظم')))].join(' ')+' '+
             ks.sch.map(function(it){ return APP.fmtDate(it.due); }).join(' ');
    _kblock+='<div class="card ccard" id="kcard-'+k.id+'" data-q="'+APP.esc(qs)+'"><div style="padding:11px 13px;display:flex;align-items:flex-start;gap:10px">'+
       '<div style="flex:1"><div class="nm" style="font-size:13.5px">'+APP.esc(k.item||'عقد')+'</div>'+
       '<div class="meta">'+(ks.sch.length||k.months)+' قسط · القسط '+APP.money(instAmt)+rndTag+' · نسبة '+APP.money(k.markup)+'%</div>'+
       '<div class="meta" style="font-size:10px">بداية العقد '+APP.fmtDate(k.date)+' · تسجيل '+APP.fmtDate(APP.regDateOf(k))+'</div>'+
       (APP.rescheduleOf&&APP.rescheduleOf(k)? '<div class="meta" style="font-size:10px;color:#8A6D00">إعادة جدولة '+APP.fmtDate(APP.rescheduleOf(k).date)+' · '+(APP.rescheduleOf(k).months||ks.sch.length)+' قسط · المدفوع على الجدول ده '+APP.money(ks.settled||0)+' من '+APP.money(ks.schedTotal||ks.total)+' (المدفوع كله '+APP.money(ks.paid)+')</div>':'')+
       ((k.dev&&(k.dev.serial||k.dev.model||k.dev.photo))?'<div class="meta" style="font-size:10px">'+((k.dev.model||k.dev.type)?(APP.esc(k.dev.type||'')+(k.dev.type&&k.dev.model?' · ':'')+APP.esc(k.dev.model||'')):'')+((k.dev.serial)?((k.dev.model||k.dev.type)?' · ':'')+'سيريال '+APP.esc(k.dev.serial):'')+((k.dev.photo)?' · صورة ✓':'')+'</div>':'')+'</div>'+
       '<div class="end"><div class="amt">'+APP.money(ks.balance)+'</div>'+
       (Math.abs(ks.total-APP.round2((+k.total||0)+(+k.adjTotal||0)))>0.005?'<span class="chip n">إجمالي '+APP.money(ks.total)+'</span>':'')+
       ((+k.adjTotal||0)?'<span class="chip n">تعديل '+((+k.adjTotal>0?'+':'')+APP.money(k.adjTotal))+'</span>':'')+
       (k.freezeFrom?'<span class="chip y">مجمّد</span>':'')+
       (ks.overdue? '<span class="chip r">'+ks.overdue+' متأخر</span>' : (ks.balance<=0.5?'<span class="chip g">مسدد</span>':'<span class="chip n">منتظم</span>'))+
       '</div></div>';
    _kblock+='<div style="display:flex;gap:6px;padding:0 13px 10px">'+
       '<button class="m" onclick="APP.toggleSched(\''+k.id+'\')">جدول الأقساط</button>'+
       '<button class="m" onclick="APP.openPay(\''+k.id+'\')">دفعة</button>'+
       '<button class="m" onclick="APP.photosOverlay(\'k\',\''+k.id+'\')">العقد الورقي'+((APP.photosOf(k)||[]).length?(' · '+APP.photosOf(k).length):'')+'</button>'+
       '<button class="m" onclick="APP.editDevice(\''+k.id+'\')">بيانات الجهاز</button>'+
       '<button class="m" onclick="APP.contractMenu(\''+k.id+'\')">خيارات</button></div>';
    _kblock+='<div style="display:flex;gap:6px;padding:0 13px 10px">'+
       '<button class="m" onclick="APP.printDoc(\'schedule\',\''+k.id+'\')">طباعة جدول الأقساط</button>'+
       '<button class="m" onclick="APP.imgSchedule(\''+k.id+'\')">الجدول كصورة</button></div>';
    _kblock+='<div style="display:flex;gap:6px;padding:0 13px 10px;align-items:center">'+
       '<button class="m" style="flex:1" onclick="APP.waRemindContract(\''+k.id+'\')">تذكير واتساب بضغطة</button>'+
       '</div>';
    _kblock+='<div id="sch-'+k.id+'" style="display:none">'+schedHtml(k, ks)+'</div>';
    _kblock+='</div>';
  });
  _kblock+='<div id="cq-none" class="card" style="display:none"><div class="empty">مفيش عقود مطابقة للبحث</div></div>';
  _kblock+=APP.promiseCardHtml(c.id);
  var h=APP.header({back:'APP.go(\'#/customers\')',title:c.name,sub:(c.phone?APP.ltrNum(c.phone):'بدون رقم تليفون'),
    action:vipBtn+'<span class="chip '+clsChip+'" style="margin-top:0">'+cls.label+'</span>'});
  h+='<div class="scroll">';
  /* كارت ١: الرصيد وكل أرقام العميل في كارت واحد — من غير أي رقم متكرر */
  h+=APP.custTopCard(c, st);
  /* وبعده كارت العقود */
  h+=_kblock;
  h+='<div class="act2" style="margin-top:10px">'+
     '<button class="btn" onclick="APP.whatsapp(\''+c.id+'\')">واتساب</button>'+
     '<button class="btn ghost" onclick="APP.callCustomer(\''+c.id+'\')">اتصال</button></div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+
     '<button class="btn" style="flex:1;margin-top:0" onclick="APP.payFromCustomer(\''+c.id+'\')">تسجيل دفعة</button>'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.go(\'#/statement/'+c.id+'\')">كشف حساب</button></div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.go(\'#/new/'+c.id+'\')">عقد جديد</button>'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.editCustomer(\''+c.id+'\')">تعديل البيانات</button></div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.sendReminder(\''+c.id+'\')">تذكير نص</button>'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.imgReminder(\''+c.id+'\')">تذكير كصورة</button>'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.photosOverlay(\'c\',\''+c.id+'\')">صور العميل</button></div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.imgCustomerFile(\''+c.id+'\')">ملف العميل كصورة</button>'+
     '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.printDoc(\'custfile\',\''+c.id+'\')">طباعة الملف</button></div>';
  h+=APP.docsCardHtml(c);
  var addr=[c.area||'', c.address||''].filter(function(x){ return !!x; }).join(' — ');
  var bd=APP.birthInfo(c);
  var bdTxt = bd ? ('عيد الميلاد: '+APP.fmtDate(bd.date)+' · '+(bd.today?('النهاردة 🎂'):APP.daysLeftTxt(bd.days))+' · '+bd.age+' سنة')
                : 'تاريخ الميلاد مش متسجل';
  h+='<div class="note2">'+
     '<div class="h"><span class="t">العنوان والمنطقة</span><button class="e" onclick="APP.editCustomer(\''+c.id+'\')">تعديل</button></div>'+
     '<div class="b">'+(addr? APP.esc(addr) : '<span style="color:#9AA69D">مفيش عنوان</span>')+'</div>'+
     '<div class="meta">'+bdTxt+'</div>'+
     '<button class="m" style="margin-top:9px;width:100%" onclick="APP.birthdayGreet(\''+c.id+'\')">تهنئة عيد الميلاد</button>'+
     '</div>';
  var since=APP.daysSince(c.lastContact);
  var sinceTxt = !c.lastContact ? 'مش متسجل'
     : (since===0 ? APP.fmtDate(c.lastContact)+' (النهاردة)'
     : (since===1 ? APP.fmtDate(c.lastContact)+' (امبارح)' : APP.fmtDate(c.lastContact)+' (من '+since+' يوم)'));
  h+='<div class="note2">'+
     '<div class="h"><span class="t">ملاحظة العميل</span><button class="e" onclick="APP.custNote(\''+c.id+'\')">تعديل</button></div>'+
     '<div class="b">'+(c.note? APP.esc(c.note) : '<span style="color:#9AA69D">مفيش ملاحظة</span>')+'</div>'+
     '<div class="meta">آخر تواصل: '+sinceTxt+'</div>'+
     '<button class="m" style="margin-top:9px;width:100%" onclick="APP.markContact(\''+c.id+'\')">تم التواصل النهاردة</button>'+
     '</div>';
/* كارت المتأخر الأحمر اتشال — المتأخر بقى في كارت الرصيد فوق */
  var _cl=APP.creditLimitOf(c), _cb=APP.creditBlocked(c,0);
  h+='<div class="note2" id="cl-card">'+
     '<div class="h"><span class="t">حد الائتمان</span><button class="e" onclick="APP.creditLimitEdit(\''+c.id+'\')">تعديل</button></div>'+
     '<div class="b">'+(_cl? (APP.money(_cl)+' ج.م') : 'بدون حد')+'</div>'+
     '<div class="meta">'+( _cl ? ((_cb?'الرصيد تعدّى الحد — العقود الجديدة متوقفة':'الرصيد داخل الحد')) : 'مفيش سقف — تقدر تسجّل عقود براحتك')+'</div>'+
     '</div>';
  h+='<div class="note2" id="ar-card" style="'+(c.archived?'background:#F3F5F3':'')+'">'+
     '<div class="h"><span class="t">'+(c.archived?'عميل مؤرشف':'أرشفة العميل')+'</span></div>'+
     '<div class="b">'+(c.archived?('مؤرشف '+(c.archivedAt?APP.fmtDate(c.archivedAt):'')+' — مش ظاهر في قوايم العملاء والتحصيل'):'بيتشال من القوايم والتحصيل والتذكيرات، وعقوده ودفعاته بتفضل في السجلات')+'</div>'+
     (c.archived
       ? '<button class="m" style="margin-top:9px;width:100%" onclick="APP.unarchiveCustomer(\''+c.id+'\')">إرجاع للقوايم</button>'
       : '<button class="m" style="margin-top:9px;width:100%" onclick="APP.archiveCustomer(\''+c.id+'\')">أرشف العميل</button>')+
     '</div>';
  h+='<div class="note2"><div class="h"><span class="t">سجل مكرر؟</span></div>'+
     '<div class="b">لو العميل ده متسجل أكتر من مرة (سجل بالرقم وسجل من غيره)، ادمج السجلين في واحد: العقود والدفعات بتتنقل، والسجل التاني بيتشال.</div>'+
     '<button class="m" style="margin-top:9px;width:100%" onclick="APP.go(\'#/mergecust/'+c.id+'\')">دمج مع عميل تاني</button>'+
     '</div>';
  h+='</div>';
  APP.render(h,null);
};

function schedHtml(k, ks){
  var out='<div style="border-top:1px solid #F1F4F1">';
  /* المرونة في السداد وحد منع العمليات — مكانهم هنا بدل شاشة الإعدادات */
  var _c=APP.customerOf(k.customerId);
  if(_c){
    var _blk=APP.blockDaysOf(_c), _bcus=APP.blockDaysIsCustom(_c), _blmax=(APP.maxLateOf(_c).days||0);
    out+='<div style="padding:8px 12px;border-bottom:1px solid #F1F4F1;font-size:10.5px;color:#6B7A70;line-height:1.7">'+
      'تأجيل القسط: ٥ · ١٠ · ١٥ · ٢٠ · ٢٥ يوم أو الشهر الجاي — القسط بيفضل برقمه ومبلغه ومش بيتدمج مع اللي بعده.</div>'+
      '<div style="padding:8px 12px;border-bottom:1px solid #F1F4F1;display:flex;align-items:center;gap:8px">'+
      '<div style="flex:1;font-size:10.5px;color:#6B7A70;line-height:1.7">منع أي عملية جديدة: بعد '+_blk+' يوم تأخير ('+(_bcus?'حد العميل':'الحد العام')+') · أقصى تأخير عنده '+_blmax+' يوم'+(_blmax>_blk?' — العقود الجديدة متوقفة':'')+'</div>'+
      '<button class="m" onclick="APP.blockLimitOverlay(\''+k.customerId+'\')">تعديل</button></div>';
  }
  var rawBase=APP.round2((+k.total||0)/(+k.months||1));
  var unRounded = ks.sch.filter(function(it){ return (+it.paid||0)<=0.005 && !it.adj && APP.round2(it.amount)!==rawBase; });
  var discRows = ks.sch.filter(function(it){ return (+it.disc||0)>0.005; });
  var discSum = APP.round2(discRows.reduce(function(a,it){ return a+(+it.disc||0); },0));
  if(unRounded.length || (ks.advCut||0)>0.005 || (ks.advCredit||0)>0.005 || discSum>0.005){
    var note='كل قسط لسه ما اتدفعش مقرّب لفوق لأقرب ١٠ جنيه (القسط قبل التقريب '+APP.money(rawBase)+') — وإجمالي العقد بقى '+APP.money(ks.total)+' ج.م. أي قسط اتدفع عليه أي مبلغ فاضل بمبلغه زي ما هو.';
    if((ks.advCut||0)>0.005) note+=' وزيادة '+APP.money(ks.advCut)+' اتدفعت مع الدفعة دي واتخصمت من مبالغ الأقساط الأخيرة من الآخر للورا ('+ks.sch.filter(function(x){return (+x.advCut||0)>0.005;}).length+' قسط) — إجمالي العقد والربح زي ما هما.';
    if((ks.advCredit||0)>0.005) note+=' وفي '+APP.money(ks.advCredit)+' ج.م زيادة أكبر من آخر قسط، محفوظة رصيد للعميل (مش على أي قسط) — المتبقي على العقد محسوب بعدها.';
    if(discSum>0.005) note+=' وفي '+discRows.length+' قسط فاضل فيه '+APP.money(discSum)+' ج.م أقل من حد السماحية، فاتقفل كخصم ظاهر على القسط وفي كشف الحساب — مش مدفوع ومش متشال بالسكوت.';
    out+='<div style="padding:8px 12px;font-size:10.5px;color:#6B7A70;line-height:1.7;border-bottom:1px solid #F1F4F1">'+note+'</div>';
  }
  var gd=APP.extendMaxOf(k);
  ks.sch.forEach(function(it){
    var cls = it.status==='paid'?'done':(it.status==='due'?'due':(it.status==='overdue'?'over':(it.status==='grace'?'due':'')));
    var rest=APP.round2(it.amount-(it.paid||0));
    if(it.amount < -0.005) it.status='neg';
    var setl=APP.itLabel(it);
    var label = ((+it.advCut||0)>0.005 && it.amount<=0.005) ? 'مسدد بالزيادة' : (it.status==='neg'?'تسوية':(setl?setl:(it.status==='paid'?'مدفوع':(it.status==='due'?'مستحق اليوم':
      (it.status==='overdue'?('متأخر'+(it.lateDays?(' '+it.lateDays+' يوم'):'')):(it.status==='partial'?'مدفوع جزئي':'قادم'))))));
    var color = (it.status==='paid'||setl)?'#1B6B3A':(it.status==='due'?'#8A5A11':(it.status==='grace'?'#8A5A11':(it.status==='overdue'?'#B3261E':'#9AA69D')));
    out+='<div class="sched '+cls+'" data-n="'+it.n+'"><div class="n">'+it.n+'</div><div class="dt">'+APP.fmtDate(it.due)+'</div>'+
      '<div class="st" style="color:'+color+'">'+label+
        ((+it.disc||0)>0.005 ? '<div style="font-size:9px;color:#8A5A11;margin-top:1px">خصم '+APP.money(it.disc)+'</div>' : '')+
        ((+it.advCut||0)>0.005 ? '<div style="font-size:9px;color:#8A5A11;margin-top:1px">⚠ مدفوع مقدمًا '+APP.money(it.advCut)+' — متخصم من القسط</div>' : '')+
        ((it.status==='partial'||it.status==='overdue')&&rest>0.005 ? '<div style="font-size:9px;color:#8A5A11;margin-top:1px">متبقي '+APP.money(rest)+'</div>' : '')+
      '</div><div class="amt" style="font-size:12px;min-width:60px">'+APP.money(it.amount)+'</div></div>'+
      ((it.status==='paid'||setl) ? '' :
        '<div style="padding:0 12px 9px;display:flex;gap:6px">'+
        '<button class="m" style="flex:1" onclick="APP.editDue(\''+k.id+'\','+it.n+')">تأجيل / تعديل التاريخ</button>'+
        '<button class="m" style="flex:1" onclick="APP.editInstAmount(\''+k.id+'\','+it.n+')">تعديل المبلغ</button></div>');
  });
  return out+'</div>';
}

APP.toggleSched = function(id){
  var el=document.getElementById('sch-'+id);
  if(el) el.style.display = el.style.display==='none' ? 'block' : 'none';
};

APP.collectRowsAll = function(){
  var rows=[], i, c, st;
  for(i=0;i<APP.db.customers.length;i++){
    c=APP.db.customers[i]; st=APP.customerState(c);
    st.contracts.forEach(function(k){
      var ks=APP.contractState(k);
      var dueAmt=0, cnt=0, firstDue=null, over=false;
      /* المستحق النهاردة بس: الأقساط اللي تاريخها جه — مش القسط اللي عليه زيادة متقدمة وتاريخه لسه جاي */
      ks.sch.forEach(function(it){
        if(it.status==='due'||it.status==='overdue'||it.status==='grace'){
          dueAmt=APP.round2(dueAmt+it.amount-(it.paid||0)); cnt++;
          if(!firstDue||it.due<firstDue) firstDue=it.due;
          if(it.status==='overdue') over=true;
        }
      });
      /* أول قسط لسه ما اتدفعش — تاريخه هو اللي بيتعرض، مش تاريخ آخر العقد */
      var nx=ks.next, nxAmt=nx?APP.round2(nx.amount-(nx.paid||0)):0;
      if(dueAmt>0.5){
        rows.push({cid:c.id,name:c.name,phone:c.phone||'',item:k.item,kid:k.id,amount:dueAmt,count:cnt,
                   date:firstDue,oldest:firstDue,overdue:over,upcoming:false,balance:ks.balance});
      } else if(nx && nxAmt>0.5){
        rows.push({cid:c.id,name:c.name,phone:c.phone||'',item:k.item,kid:k.id,amount:nxAmt,count:1,
                   date:nx.due,oldest:nx.due,overdue:false,upcoming:true,balance:ks.balance});
      }
    });
  }
  rows.sort(function(a,b){
    if(a.upcoming!==b.upcoming) return a.upcoming?1:-1;
    if(a.upcoming) return ((a.date||'')<(b.date||'')?-1:((a.date||'')>(b.date||'')?1:(b.amount-a.amount)));
    return (b.amount-a.amount) || ((a.date||'')<(b.date||'')?-1:1);
  });
  return rows;
};
APP.collectRowsFiltered=function(){
  var q=(APP._colQ||'').trim();
  var rows=APP.collectRowsAll();
  if(!q) return rows;
  return rows.filter(function(r){ return APP.nameMatch(r.name||'', r.phone||'', q); });
};
APP.collectListHtml=function(){
  var rows=APP.collectRowsFiltered();
  var q=(APP._colQ||'').trim();
  var due=rows.filter(function(r){ return !r.upcoming; });
  var up=rows.filter(function(r){ return r.upcoming; });
  var total=due.reduce(function(a,r){ return a+r.amount; },0);
  var head='<div class="hero"><div class="l">'+(q?'إجمالي نتيجة البحث':'إجمالي المستحق للتحصيل')+'</div><div class="v">'+APP.money(total)+'</div>'+
     '<div class="s">'+due.length+' عقد'+(q?'':' · متأخر '+APP.money(APP.stats().overdueAmt))+(up.length?' · '+up.length+' قسط جاي':'')+'</div></div>';
  if(!rows.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش أقساط مطابقة للبحث':'لا يوجد شيء للتحصيل اليوم')+'</div></div>';
  var h=head;
  if(due.length){
    h+='<div class="sectionhead"><h2>مستحق الآن</h2><span style="font-size:11px;color:#6B7A70">'+due.length+' عقد · '+APP.money(total)+'</span></div><div class="card">'+due.map(function(r){
      return '<div class="row"><div class="av" onclick="APP.go(\'#/customer/'+r.cid+'\')">'+APP.PERSON+'</div>'+
        '<div onclick="APP.go(\'#/customer/'+r.cid+'\')"><div class="nm">'+APP.esc(r.name)+'</div><div class="meta">'+APP.esc(r.item)+' · '+r.count+' قسط · أول قسط '+APP.fmtDate(r.date)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(r.amount)+'</div>'+
        (r.overdue?'<span class="chip r">متأخر</span>':'<span class="chip y">مستحق</span>')+'</div>'+
        '<button class="paybtn" onclick="APP.openPay(\''+r.kid+'\')">دفع</button></div>';
    }).join('')+'</div>';
  } else if(!q){
    h+='<div class="card"><div class="empty">لا يوجد شيء للتحصيل اليوم</div></div>';
  }
  if(up.length){
    h+='<div class="sectionhead"><h2>القسط الجاي</h2><span style="font-size:11px;color:#6B7A70">'+up.length+' عقد · لسه في ميعاده</span></div><div class="card">'+up.map(function(r){
      return '<div class="row"><div class="av" onclick="APP.go(\'#/customer/'+r.cid+'\')">'+APP.PERSON+'</div>'+
        '<div onclick="APP.go(\'#/customer/'+r.cid+'\')"><div class="nm">'+APP.esc(r.name)+'</div><div class="meta">'+APP.esc(r.item)+' · القسط الجاي '+APP.fmtDate(r.date)+' · متبقي '+APP.money(r.balance)+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(r.amount)+'</div><span class="chip n">قادم</span></div>'+
        '<button class="paybtn" onclick="APP.openPay(\''+r.kid+'\')">دفع</button></div>';
    }).join('')+'</div>';
  }
  return h;
};
APP.searchCollect=function(v){
  APP._colQ=v;
  var el=document.getElementById('collect-list');
  if(el) el.innerHTML=APP.collectListHtml(); else APP.VIEWS.collect();
};
APP.VIEWS.collect = function(){
  var h=APP.header({title:'تحصيل',sub:APP.monthName(APP.today().slice(0,7))});
  h+='<div class="scroll">';
  h+='<div class="search" style="margin-bottom:10px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="collect-q" placeholder="ابحث باسم العميل أو رقم التليفون" value="'+APP.esc(APP._colQ||'')+'" oninput="APP.searchCollect(this.value)"></div>';
  h+='<div style="display:flex;gap:8px;margin:0 0 10px"><button class="m" onclick="APP.go(\'#/due-tomorrow\')">مستحق بكره</button><button class="m" onclick="APP.go(\'#/wa-bulk\')">رسالة جماعية للمتأخرين</button></div>';
  h+='<div id="collect-list">'+APP.collectListHtml()+'</div>';
  h+='</div>';
  APP.render(h,'collect');
};
})();
