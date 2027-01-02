/* Al-Taysir — رسالة جماعية للمتأخرين (واحدة واحدة على واتساب، مفيش إرسال تلقائي) */
(function(){
'use strict';
var APP=window.APP;

APP.overdueCustomers=function(){
  var rows=[];
  APP.db.customers.forEach(function(c){
    var st=APP.customerState(c);
    if(st.overdueAmt>0.5) rows.push({c:c, amt:st.overdueAmt, cnt:st.overdueCount, bal:st.balance,
      phone:APP.waDigits(c.phone)});
  });
  rows.sort(function(a,b){ return b.amt-a.amt; });
  return rows;
};
APP.wbState=function(){
  if(!APP._wb) APP._wb={sel:null, queue:[], idx:0};
  if(!APP._wb.sel){
    APP._wb.sel={};
    APP.overdueCustomers().forEach(function(r){ if(r.phone && r.phone.length>=9) APP._wb.sel[r.c.id]=true; });
  }
  return APP._wb;
};
APP.wbCount=function(){ var s=APP.wbState().sel, n=0; for(var k in s) if(s[k]) n++; return n; };
APP.wbToggle=function(cid, on){ var s=APP.wbState().sel; if(on) s[cid]=true; else delete s[cid]; APP.VIEWS.waBulk(); };
APP.wbAll=function(on){
  var s=APP.wbState().sel; APP._wb.sel={};
  if(on) APP.overdueCustomers().forEach(function(r){ if(r.phone && r.phone.length>=9) APP._wb.sel[r.c.id]=true; });
  APP.VIEWS.waBulk();
};

APP.VIEWS.waBulk=function(){
  var st=APP.wbState(), rows=APP.overdueCustomers(), s=st.sel;
  var selN=APP.wbCount();
  var noPhone=rows.filter(function(r){ return !(r.phone && r.phone.length>=9); });
  var h=APP.header({back:"APP.go('#/reports')", title:'رسالة جماعية للمتأخرين', sub:rows.length+' عميل · متبقي '+APP.money(APP.stats().overdueAmt)});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:11px 13px"><div style="font-size:12px;line-height:1.7;color:#3E4C43">'+
     'اختار مين تبعته، وبعدها التطبيق يفتح واتساب لكل عميل لوحده والرسالة جاهزة — انت بس تدوس إرسال. مفيش إرسال تلقائي.</div></div>';
  h+='<div class="card" style="padding:11px 13px"><div class="nm">القالب من الإعدادات</div>'+
     '<div class="meta" style="white-space:pre-line;margin-top:5px">'+APP.esc(APP.waTemplate())+'</div>'+
     '<div style="display:flex;gap:8px;margin-top:8px"><button class="m" onclick="APP.go(\'#/settings\')">تعديل القالب</button>'+
     '<button class="m" onclick="APP.wbAll(true)">تحديد الكل</button>'+
     '<button class="m" onclick="APP.wbAll(false)">إلغاء التحديد</button></div></div>';
  if(!rows.length) h+='<div class="card"><div class="empty">مفيش عملاء متأخرين</div></div>';
  else{
    h+='<div class="card">'+rows.map(function(r){
      var on=!!s[r.c.id], ok=!!(r.phone && r.phone.length>=9);
      var sentToday=(r.c.waBulkAt===APP.today());
      return '<div class="row"><input type="checkbox" '+(on?'checked':'')+(ok?'':' disabled')+
        ' style="width:20px;height:20px;margin-left:2px;accent-color:#1B6B3A" onchange="APP.wbToggle(\''+r.c.id+'\',this.checked)">'+
        '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(r.c.name)+'</div>'+
        '<div class="meta">'+r.cnt+' قسط متأخر'+(ok?' · '+APP.esc(APP.ltrNum(r.c.phone)):' · رقم ناقص')+(sentToday?' · اتبعتله النهاردة':'')+'</div></div>'+
        '<div class="end"><div class="amt">'+APP.money(r.amt)+'</div>'+
        (ok?'':'<span class="chip r">بدون رقم</span>')+'</div></div>';
    }).join('')+'</div>';
  }
  if(noPhone.length) h+='<button class="btn ghost" onclick="APP.go(\'#/phones\')">'+noPhone.length+' عميل من غير رقم — زوّد الأرقام</button>';
  h+='<button class="btn" onclick="APP.wbStart()">ابدأ — '+selN+' رسالة</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

APP.wbStart=function(){
  var st=APP.wbState(), q=[];
  APP.overdueCustomers().forEach(function(r){ if(st.sel[r.c.id] && r.phone && r.phone.length>=9) q.push(r.c.id); });
  if(!q.length){ APP.toast('اختار عميل واحد على الأقل'); return; }
  st.queue=q; st.idx=0;
  APP.wbStep();
};
APP.wbStep=function(){
  var st=APP.wbState(), q=st.queue;
  if(st.idx>=q.length){ APP.wbFinish(); return; }
  var c=APP.customerOf(q[st.idx]); if(!c){ st.idx++; APP.wbStep(); return; }
  var link=APP.waLink(c.id);
  if(link){ APP.openLink(link); c.waBulkAt=APP.today(); APP.save(); }
  APP.closeOverlay();
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.wbFinish()">'+APP.BACK+'</button>'+
    '<h1>رسالة '+(st.idx+1)+' من '+q.length+'</h1></div><div class="scroll">'+
    '<div class="card" style="padding:13px"><div class="nm" style="font-size:15px">'+APP.esc(c.name)+'</div>'+
    '<div class="meta">'+APP.esc(c.phone?APP.ltrNum(c.phone):'')+'</div>'+
    '<div class="meta" style="white-space:pre-line;margin-top:8px">'+APP.esc(APP.waText(c.id))+'</div></div>'+
    '<button class="btn" onclick="APP.wbNext()">التالي — '+(st.idx+2<=q.length?('عميل '+(st.idx+2)+' من '+q.length):'خلصت')+'</button>'+
    '<button class="btn ghost" onclick="APP.wbOpenCurrent()">افتح واتساب تاني</button>'+
    '<button class="btn ghost" onclick="APP.wbFinish()">وقف هنا</button></div></div>';
  document.body.appendChild(ov);
};
APP.wbOpenCurrent=function(){
  var st=APP.wbState(), c=APP.customerOf(st.queue[st.idx]||'');
  if(!c) return;
  var link=APP.waLink(c.id); if(link) APP.openLink(link);
};
APP.wbNext=function(){ var st=APP.wbState(); st.idx++; APP.closeOverlay(); APP.wbStep(); };
APP.wbFinish=function(){
  var st=APP.wbState(), n=Math.min(st.idx+(st.queue.length&&st.idx<st.queue.length?1:0), st.queue.length);
  APP.closeOverlay();
  if(n>0) APP.audit('رسالة جماعية للمتأخرين', n+' رسالة واتساب');
  APP._wb=null;
  APP.toast(n>0?('اتفتح '+n+' رسالة'):'اتوقفت');
  APP.route();
};

/* ================= تعديل عقد موجود ================= */
APP.editContract=function(kid, keep){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var c=APP.customerOf(k.customerId)||{name:''};
  if(!keep || !APP._ec || APP._ec.kid!==kid){
    APP._ec={kid:kid, cash:+k.cash||0, deposit:+k.deposit||0, markup:+k.markup||0,
             date:k.date||APP.today(), dateAck:'', oldTotal:APP.contractState(k).total};
  }
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تعديل العقد</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(c.name)+'</div>'+
      '<div class="meta">'+APP.esc(k.item||'عقد')+' · '+k.months+' قسط · الإجمالي الحالي '+APP.money(APP._ec.oldTotal)+'</div></div>'+
    '<div class="lbl2">سعر الكاش</div>'+
    '<div class="inp"><input type="number" id="ec-cash" value="'+APP._ec.cash+'" oninput="APP._ec.cash=this.value;APP.ecCalc()"></div>'+
    '<div class="lbl2">المقدم</div>'+
    '<div class="inp"><input type="number" id="ec-dep" value="'+APP._ec.deposit+'" oninput="APP._ec.deposit=this.value;APP.ecCalc()"></div>'+
    '<div class="lbl2">نسبة الزيادة %</div>'+
    '<div class="inp"><input type="number" id="ec-mk" value="'+APP._ec.markup+'" oninput="APP._ec.markup=this.value;APP.ecCalc()"></div>'+
    '<div class="lbl2">تاريخ بداية العقد</div>'+
    '<div class="inp"><input type="date" id="ec-date" value="'+APP.esc(APP._ec.date||k.date||'')+'" onchange="APP._ec.date=this.value;APP._ec.dateAck=\'\';APP.ecCalc()"></div>'+
    '<div style="font-size:10.5px;color:#6B7A70;margin:-2px 2px 8px;line-height:1.7">تاريخ التسجيل '+APP.fmtDate(APP.regDateOf(k))+' — ثابت ومش بيتغير. سنة العقد والتقفيل السنوي ماشيين عليه.</div>'+
    '<div class="lbl2">مشتريات العقد من الخزنة</div>'+
    '<div class="card" style="padding:11px 13px"><div style="display:flex;align-items:center;gap:10px">'+
      '<div style="flex:1"><div class="nm">تمن البضاعة خرج من الخزنة؟</div><div class="meta">'+
        (k.cashOut
          ? ('مسجل: خروج '+APP.money(+k.cash||0)+' ج.م من الخزنة بتاريخ '+APP.fmtDate(k.date||APP.regDateOf(k))+' — حركة واحدة على العقد.')
          : 'مسجل: مفيش حركة خزنة على العقد. لو الفلوس خرجت فعلًا، سجّلها من هنا.')+
      '</div></div>'+
      '<button class="switch '+(k.cashOut?'on':'')+'" onclick="APP.ecCashOutAsk()"></button>'+
    '</div></div>'+
    '<div id="ec-dateres"></div>'+
    '<div id="ec-res"></div>'+
    '<button class="btn" onclick="APP.ecSave()">تنفيذ التعديل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="font-size:10.5px;color:#8A968D;margin:10px 2px;line-height:1.7">الفرق بين الإجمالي القديم والجديد بيتحط على آخر قسط غير مدفوع، والمدفوع مبيتغيّرش. وتغيير تاريخ بداية العقد بيعيد جدول الأقساط من التاريخ الجديد، والدفعات المسجلة زي ما هي.</div>'+
    '</div></div>';
  document.body.appendChild(ov);
  APP.ecCalc();
};
APP.ecImpact=function(k, newDate){
  var old=k.date;
  k.date=newDate;
  var st;
  try{ st=APP.contractState(k); } finally { k.date=old; }
  return st;
};
APP.ecDateDiff=function(k, nd){
  var before=APP.contractState(k), after=APP.ecImpact(k, nd), became=0, cleared=0;
  (after.sch||[]).forEach(function(it,i){
    var b=(before.sch||[])[i];
    if(!b) return;
    if(it.status==='overdue' && b.status!=='overdue') became++;
    if(b.status==='overdue' && it.status!=='overdue') cleared++;
  });
  return {before:before, after:after, became:became, cleared:cleared,
          yReg:APP.yearOfContract(k), yNew:APP.yearOf(nd)};
};
APP.ecCalc=function(){
  var f=APP._ec, el=document.getElementById('ec-res'); if(!f||!el) return;
  var k0=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0];
  var nd=f.date||(k0?k0.date:APP.today());
  var base=APP.contractTotal(+f.cash||0,+f.deposit||0,+f.markup||0);
  var schN=(base>0 && k0 && +k0.months) ? APP.roundUnpaid(APP.schedule({total:base, months:+k0.months, date:nd, roundMode:k0.roundMode||'pound'})) : [];
  var nt=schN.length?APP.schTotal(schN):base;
  var d=APP.round2(nt-f.oldTotal);
  f.newTotal=nt; f.delta=d;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0];
  var ks=k?APP.contractState(k):null, target='—';
  if(ks&&ks.sch.length){
    for(var i=ks.sch.length-1;i>=0;i--){
      if((ks.sch[i].paid||0) < ks.sch[i].amount-0.005){ target='قسط '+(i+1)+' — '+APP.fmtDate(ks.sch[i].due); break; }
    }
    if(target==='—') target='قسط جديد في آخر الجدول';
  }
  el.innerHTML='<div class="card" style="padding:11px 13px">'+
    '<div class="tt"><span>الإجمالي الجديد</span><b>'+APP.money(nt)+'</b></div>'+
    '<div class="tt"><span>الفرق</span><b style="color:'+(d>0?'#B3261E':(d<0?'#1B6B3A':'#6B7A70'))+'">'+(d>0?'+':'')+APP.money(d)+'</b></div>'+
    '<div class="tt"><span>هيتحط على</span><b>'+target+'</b></div>'+
    '<div class="tt"><span>المدفوع (ثابت)</span><b>'+APP.money(ks?ks.paid:0)+'</b></div></div>';
  APP.ecDateCalc();
};
APP.ecDateCalc=function(){
  var f=APP._ec, el=document.getElementById('ec-dateres'); if(!f||!el) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k){ el.innerHTML=''; return; }
  var oldDate=k.date||APP.today(), nd=f.date||oldDate;
  if(nd===oldDate){
    el.innerHTML='<div style="font-size:10.5px;color:#8A968D;margin:0 2px 8px;line-height:1.7">تاريخ بداية العقد الحالي '+APP.fmtDate(oldDate)+' — لو غيّرته، الجدول هيتعاد من التاريخ الجديد والدفعات المسجلة والمدفوع زي ما هما.</div>';
    return;
  }
  var df=APP.ecDateDiff(k, nd), after=df.after;
  var row=function(a,b){ return '<div class="tt" style="padding:4px 0"><span>'+a+'</span><b>'+b+'</b></div>'; };
  var rows='';
  rows+=row('تاريخ بداية العقد', APP.fmtDate(oldDate)+' ← '+APP.fmtDate(nd));
  rows+=row('أول قسط غير مدفوع', (after.next? (APP.fmtDate(after.next.due)+' · '+APP.money(after.next.amount)) : 'مفيش — العقد اتسدد'));
  rows+=row('متأخرات العقد', after.overdue+' قسط · '+APP.money(after.overdueAmt));
  rows+=row('اللي بقى متأخر', df.became? (df.became+' قسط') : 'مفيش');
  rows+=row('اللي رجع منتظم', df.cleared? (df.cleared+' قسط') : 'مفيش');
  rows+=row('سنة العقد', APP.yearOfContract(k)+' — ماشية على تاريخ التسجيل ومش بتتغير');
  var warn='';
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOfContract(k))) warn='سنة '+APP.yearOfContract(k)+' مقفولة — العقد للقراءة بس ومينفعش يتعدّل.';
  else if(APP.isYearLocked && APP.isYearLocked(df.yNew)) warn='سنة '+df.yNew+' مقفولة — مينفعش تحط بداية العقد في سنة مقفولة.';
  else if(nd>APP.today()) warn='تاريخ في المستقبل — الأقساط كلها هتتأجل معاه.';
  if(APP.rescheduleOf && APP.rescheduleOf(k)) warn='العقد ده معمول له إعادة جدولة — الجدول ماشي على أول قسط اللي اتحدد فيها، فتغيير تاريخ بداية العقد مش هيحرّك الأقساط. عشان تحرّكها استخدم «إعادة جدولة».';
  el.innerHTML='<div class="card" style="padding:11px 13px;border-color:#DCEBE0;background:#F7FBF8">'+
    '<div style="font-size:11px;color:#3E4C43;font-weight:700;margin-bottom:4px">اللي هيتغيّر في الجدول</div>'+rows+
    '<div style="font-size:10.5px;color:#6B7A70;margin-top:6px;line-height:1.7">الإجمالي '+APP.money(after.total)+' والمدفوع '+APP.money(after.paid)+' زي ما هما — الدفعات المسجلة بتتوزع على الأقساط بنفس الترتيب.</div>'+
    (warn? ('<div style="font-size:10.5px;color:#B3261E;margin-top:6px;line-height:1.7">'+warn+'</div>') : '')+
    '</div>';
};
/* شاشة تأكيد قبل ما تاريخ بداية العقد يتغيّر — بتقول الجدول هيبقى إيه بالظبط */
APP.ecAsk=function(nd){
  var f=APP._ec; if(!f) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k) return;
  var oldDate=k.date||APP.today(), df=APP.ecDateDiff(k, nd), after=df.after;
  APP.closeOverlay();
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.ecBack()">'+APP.BACK+'</button><h1>تأكيد تغيير تاريخ بداية العقد</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px;background:#FFF6E5;border-color:#F3E2BC">'+
      '<div style="font-size:12.5px;font-weight:700;color:#7A5B12">تاريخ بداية العقد من '+APP.fmtDate(oldDate)+' لـ '+APP.fmtDate(nd)+'</div>'+
      '<div style="font-size:11.5px;color:#7A5B12;margin-top:6px;line-height:1.95">'+
        'أول قسط غير مدفوع: <b>'+(after.next? (APP.fmtDate(after.next.due)+' · '+APP.money(after.next.amount)) : '— العقد مسدد')+'</b><br>'+
        'أقساط بقت متأخرة: <b>'+df.became+'</b><br>'+
        'أقساط رجعت منتظمة: <b>'+df.cleared+'</b><br>'+
        'سنة العقد: <b>'+APP.yearOfContract(k)+' — ثابتة (ماشية على تاريخ التسجيل)</b><br>'+
        'تاريخ التسجيل: <b>'+APP.fmtDate(APP.regDateOf(k))+' — مش بيتغير</b>'+
      '</div></div>'+
    '<div class="card" style="padding:11px 13px">'+
      '<div class="tt"><span>إجمالي العقد</span><b>'+APP.money(after.total)+'</b></div>'+
      '<div class="tt"><span>المدفوع</span><b>'+APP.money(after.paid)+'</b></div>'+
      '<div class="tt"><span>المتبقي</span><b>'+APP.money(after.balance)+'</b></div>'+
      '<div style="font-size:10.5px;color:#8A968D;margin-top:6px;line-height:1.7">الدفعات المسجلة والمدفوع زي ما هما — بيتوزعوا على الأقساط بنفس الترتيب، واللي بيتغيّر تواريخ الاستحقاق بس.</div></div>'+
    (APP.rescheduleOf && APP.rescheduleOf(k)? '<div class="card" style="padding:11px 13px"><div style="font-size:11px;color:#B3261E;line-height:1.7">العقد ده معمول له إعادة جدولة — الأقساط ماشية على أول قسط اللي اتحدد فيها، فالتاريخ الجديد مش هيحرّكها.</div></div>':'')+
    '<button class="btn" onclick="APP.ecApply()">تأكيد التعديل</button>'+
    '<button class="btn ghost" onclick="APP.ecBack()">رجوع للتعديل</button>'+
    '</div></div>';
  document.body.appendChild(d);
};
APP.ecBack=function(){ var f=APP._ec; APP.closeOverlay(); if(f) APP.editContract(f.kid, true); };
/* تغيير إجابة سؤال الخزنة بعد الحفظ: حركة واحدة على العقد، مسجلة في سجل التعديلات، ومش بتتكرر */
APP.ecCashOutAsk=function(){
  var f=APP._ec; if(!f) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k) return;
  var amt=APP.round2(+k.cash||0), d=k.date||APP.regDateOf(k), on=!!k.cashOut;
  if(amt<=0){ APP.toast('سعر الكاش صفر — مفيش مبلغ يتسجل'); return; }
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOf(d))){ APP.toast('سنة '+APP.yearOf(d)+' مقفولة — مينفعش تغيّر حركة الخزنة فيها'); return; }
  APP.askBox('مشتريات العقد من الخزنة',
    (on
      ? ('هيتشال سطر المشتريات '+APP.money(amt)+' ج.م بتاريخ '+APP.fmtDate(d)+' من الخزنة، والرصيد هيزيد '+APP.money(amt)+' ج.م.')
      : ('هيتسجل خروج '+APP.money(amt)+' ج.م من الخزنة كمشتريات على العقد بتاريخ '+APP.fmtDate(d)+'. الرصيد هينقص '+APP.money(amt)+' ج.م مرة واحدة، ومش هيتسجل تاني.'))+
    '\n\nالحركة بتتسجل في سجل التعديلات.',
    function(){ APP.ecCashOut(); }, on? 'شيل المشتريات' : 'سجّل المشتريات');
};
APP.ecCashOut=function(){
  var f=APP._ec; if(!f) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k) return;
  var was=!!k.cashOut, amt=APP.round2(+k.cash||0), d=k.date||APP.regDateOf(k);
  k.cashOut = was?0:1;
  var c=(APP.customerOf(k.customerId)||{}).name||'';
  if(APP.audit) APP.audit('مشتريات العقد من الخزنة', c+' — '+(k.cashOut?'اتسجل خروج ':'اتشال خروج ')+APP.money(amt)+' ج.م بتاريخ '+APP.fmtDate(d)+' ('+(was?'كان مسجل':'ما كانش مسجل')+' ← '+(k.cashOut?'مسجل':'مش مسجل')+') · حركة واحدة على العقد');
  APP.save();
  APP.closeOverlay();
  APP.editContract(k.id);
  APP.toast(k.cashOut? 'اتسجلت المشتريات — حركة واحدة بس' : 'اتشالت المشتريات من الخزنة');
};
APP.ecSave=function(ack){
  var f=APP._ec; if(!f) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k) return;
  APP.ecCalc();
  var d=f.delta, oldDate=k.date||APP.today(), nd=f.date||oldDate;
  var dateChanged=(nd!==oldDate), totalChanged=(Math.abs(d)>0.005);
  if(!dateChanged && !totalChanged){ APP.toast('مفيش أي تغيير'); return; }
  if(!dateChanged){ APP.ecApply(); return; }
  if(!f.date){ APP.toast('اختار تاريخ بداية العقد'); return; }
  var yReg=APP.yearOfContract(k), yNew=APP.yearOf(nd);
  if(APP.isYearLocked && APP.isYearLocked(yReg)){ APP.toast('سنة '+yReg+' مقفولة — العقد للقراءة بس'); return; }
  if(APP.isYearLocked && APP.isYearLocked(yNew)){ APP.toast('سنة '+yNew+' مقفولة — مينفعش تحط بداية العقد في سنة مقفولة'); return; }
  if(nd>APP.today() && f.dateAck!==nd){
    if(!ack){
      APP.askBox('تأجيل الأقساط',
        'تاريخ بداية العقد الجديد '+APP.fmtDate(nd)+' بعد النهاردة ('+APP.fmtDate(APP.today())+').\nالأقساط هتتأجل معاه.',
        function(){ APP.ecSave(true); }, 'أكمل');
      return;
    }
    f.dateAck=nd;
  }
  APP.ecAsk(nd);
};
APP.ecApply=function(){
  var f=APP._ec; if(!f) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===f.kid; })[0]; if(!k) return;
  APP.ecCalc();
  var nt=f.newTotal, d=f.delta;
  var oldDate=k.date||APP.today(), nd=f.date||oldDate;
  var dateChanged=(nd!==oldDate);
  var oldTotal=APP.contractState(k).total;
  var paidBefore=APP.paidOf(k.id);
  var c=APP.customerOf(k.customerId);
  var fold=null;
  if(Math.abs(d)>0.005){
    k.cash=APP.round2(+f.cash||0);
    k.deposit=APP.round2(+f.deposit||0);
    k.markup=+f.markup||0;
    k.adjTotal=APP.round2((+k.adjTotal||0)+d);
    if(!k.adjHistory) k.adjHistory=[];
    k.adjHistory.push({ts:new Date().toISOString(), from:oldTotal, to:nt, diff:d});
    /* الفرق بيتوزع على آخر قسط غير مدفوع وبيتثبت على العقد في نفس الحفظ — الإجمالي = مجموع الأقساط */
    fold=APP.foldContractTotals(k);
    if(!fold){ APP.toast('مش قادر أظبط جدول العقد — التعديل ما اتحفظش'); return; }
    if(Math.abs(APP.round2(fold.after-(+k.total||0)))>0.005){ APP.toast('الإجمالي مش مطابق لمجموع الأقساط — التعديل ما اتحفظش'); return; }
    APP.audit('تعديل عقد', (c?c.name:'')+' — '+(k.item||'عقد')+': الإجمالي من '+APP.money(oldTotal)+' إلى '+APP.money(fold.after)+
      ' (فرق '+(d>0?'+':'')+APP.money(d)+') اتحمّل على قسط '+fold.lastN+' ('+APP.money(fold.target.amount)+'). المدفوع '+APP.money(paidBefore)+' زي ما هو.', null, {k:k.id, c:k.customerId});
  }
  if(dateChanged){
    var df=APP.ecDateDiff(k, nd);
    k.date=nd;
    APP.audit('تعديل تاريخ بداية العقد', (c?c.name:'')+' — '+(k.item||'عقد')+': تاريخ بداية العقد من '+APP.fmtDate(oldDate)+' إلى '+APP.fmtDate(nd)+
      ' · أول قسط غير مدفوع '+APP.fmtDate(df.after.next?df.after.next.due:'—')+
      ' · متأخرات: '+df.before.overdue+' ← '+df.after.overdue+
      ' · المدفوع '+APP.money(paidBefore)+' زي ما هو'+
      ' · تاريخ التسجيل '+APP.fmtDate(APP.regDateOf(k))+' وسنة العقد '+APP.yearOfContract(k)+' زي ما هما', null, {k:k.id, c:k.customerId});
  }
  APP.save(); APP.closeOverlay();
  APP.toast(Math.abs(d)>0.005
    ? ('الإجمالي بقى '+APP.money(k.total)+' — الفرق '+(d>0?'+':'')+APP.money(d)+' على قسط '+fold.lastN)
    : (dateChanged ? 'اتعدّل تاريخ بداية العقد — الجدول اتجدد' : 'اتعدّل العقد'));
  APP.route();
};

})();
