/* Al-Taysir — المرونة · تعديل تاريخ السداد · التذكير · المطابقة · التحديث (2.6) */
(function(){
'use strict';
var APP=window.APP;

/* ============================================================
   1) تعديل تاريخ السداد من جوه ملف العميل
   ============================================================ */
APP.dueOverrideOf=function(k,n){
  var last=null;
  (k.postpones||[]).forEach(function(p){ if(+p.n===+n) last=p; });
  return last;
};
/* أساس حساب التأجيل: تاريخ القسط لو لسه جاي، وإلا النهاردة (عشان القسط المتأخر ينفع يتأجل) */
APP.postponeBase=function(curDue){
  var t=APP.today();
  return (curDue && curDue>t) ? curDue : t;
};
/* أقصى تاريخ مسموح في المرة الواحدة: ٢٥ يوم أو شهر من تاريخ القسط الحالي (أو من النهاردة لو القسط متأخر) */
APP.postponeMaxDue=function(curDue){
  var b=APP.postponeBase(curDue);
  var byDays=APP.addDays(b,25), byMonth=APP.addMonths(b,1);
  return byMonth>byDays?byMonth:byDays;
};
APP.duePick=function(d,btn){
  var q=APP._due; if(!q) return;
  var base=APP.postponeBase(q.curDue);
  var nd=(d==='m')?APP.addMonths(base,1):APP.addDays(base,+d);
  var el=document.getElementById('ed-date'); if(el) el.value=nd;
  if(btn){ Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on'; }
  APP.duePreview();
};
APP.duePreview=function(){
  var el=document.getElementById('ed-date'), pv=document.getElementById('pd-prev');
  if(!el||!pv) return;
  var v=el.value, q=APP._due||{};
  var txt = v ? ('تاريخ القسط هيبقى '+APP.fmtDate(v)+' — القسط رقم '+q.n+' بمبلغه زي ما هو، ومش بيتدمج مع اللي بعده.') : 'اختار تاريخ للقسط';
  if(q.maxDue && v && v>q.maxDue) txt+=' · أقصى تاريخ مسموح '+APP.fmtDate(q.maxDue);
  pv.textContent=txt;
};
APP.duePayToggle=function(){
  var b=document.getElementById('pd-pay'), box=document.getElementById('pd-paybox');
  if(!b||!box) return;
  var on=b.className.indexOf('on')<0;
  b.className='switch '+(on?'on':'');
  box.style.display=on?'block':'none';
};
/* ================= تعديل مبلغ قسط واحد ================= */
APP.instAmtOf=function(k,n){
  var sch=APP.schedule(k);
  for(var i=0;i<sch.length;i++){ if(+sch[i].n===+n) return APP.round2(sch[i].amount); }
  return null;
};
APP.editInstAmount=function(kid,n){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOfContract(k))){
    APP.toast('سنة العقد '+APP.yearOfContract(k)+' مقفولة — مينفعش تعديل أقساطها'); return;
  }
  var ks=APP.contractState(k), it=null;
  (ks.sch||[]).forEach(function(x){ if(+x.n===+n) it=x; });
  if(!it){ APP.toast('القسط مش موجود'); return; }
  var paid=APP.round2(it.paid||0);
  if(it.status==='paid' || APP.round2(it.amount-paid)<=0.005){
    APP.toast('القسط ده متسدد بالكامل — مينفعش تعديل مبلغه'); return;
  }
  var c=APP.customerOf(k.customerId)||{};
  var oldAmt=APP.round2(it.amount);
  APP._ia={kid:kid, n:+n, old:oldAmt, paid:paid, amount:oldAmt};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تعديل مبلغ القسط</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+' · قسط '+it.n+'</div>'+
      '<div class="meta">'+APP.esc(k.item||'عقد')+' · الاستحقاق '+APP.fmtDate(it.due)+
      (paid>0.005?(' · مدفوع منه '+APP.money(paid)):'')+'</div>'+
      '<div style="font-size:10.5px;color:#6B7A70;margin-top:6px;line-height:1.8">المبلغ اللي هتكتبه بيتثبت زي ما هو بالظبط — مفيش تقريب ومفيش إعادة حساب. إجمالي العقد = مجموع الأقساط، فلو زوّدت ٣٠ هنا الإجمالي يزيد ٣٠، وباقي الأقساط بتفضل زي ما هي. وأي فرق تقريب لازم بيتظبط، بيظهر على القسط الأخير في الجدول — مش بيتشال بالسكوت.</div></div>'+
    '<div class="lbl2">مبلغ القسط</div>'+
    '<div class="amount"><input id="ia-amount" type="number" inputmode="decimal" value="'+oldAmt+'" oninput="APP.iaCalc(this.value)"></div>'+
    '<div class="card" style="padding:11px 13px"><div id="ia-res" style="font-size:12px;line-height:1.9"></div></div>'+
    '<button class="btn" onclick="APP.iaSave()">تنفيذ التعديل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
  APP.iaCalc(oldAmt);
};
/* الإجمالي = مجموع الأقساط، وأي فرق (تقريب مثلًا) بيظهر على القسط الأخير بدل ما يتشال بالسكوت */
APP.iaResidual=function(k, st){
  var m=APP.freezeSchedule(k);
  if(!m) return 0;
  var nums=Object.keys(m).map(function(x){ return +x; });
  if(!nums.length) return 0;
  var lastN=Math.max.apply(null, nums);
  var sum=0;
  nums.forEach(function(n){ sum=APP.round2(sum+(+m[n]||0)); });
  var res=APP.round2((+st.total||0)-sum);
  if(Math.abs(res)<=0.005) return 0;
  var lastIt=null;
  (st.sch||[]).forEach(function(x){ if(+x.n===lastN) lastIt=x; });
  var lastPaid=APP.round2(lastIt?(lastIt.paid||0):0);
  if(lastIt && (lastIt.status==='paid' || APP.round2((+m[lastN]||0)-lastPaid)<=0.005)) return 0;
  if(APP.round2((+m[lastN]||0)+res) < lastPaid-0.005) return 0;
  m[lastN]=APP.round2((+m[lastN]||0)+res);
  k.instAmts=m;
  k.total=APP.schTotal(APP.schedule(k));
  return res;
};
APP.iaCalc=function(v){
  var q=APP._ia; if(!q) return;
  q.amount=APP.round2(+v||0);
  var k=APP.db.contracts.filter(function(x){ return x.id===q.kid; })[0];
  var st=APP.contractState(k);
  var nums=(st.sch||[]).map(function(x){ return +x.n; });
  var lastN=Math.max.apply(null,nums.concat([0]));
  var curIt=null;
  (st.sch||[]).forEach(function(x){ if(+x.n===+q.n) curIt=x; });
  var cur=APP.round2(curIt?curIt.amount:q.old);
  var delta=APP.round2(q.amount-cur);
  var el=document.getElementById('ia-res');
  if(!el) return;
  var L=[];
  L.push('<div>المبلغ الجديد: <b>'+APP.money(q.amount)+'</b>'+(delta?(' · الفرق '+(delta>0?'+':'')+APP.money(delta)):' · مفيش فرق')+'</div>');
  L.push('<div>المدفوع عليه: '+APP.money(q.paid)+' · المتبقي عليه: <b>'+APP.money(Math.max(0,APP.round2(q.amount-q.paid)))+'</b></div>');
  var err='';
  if(q.amount<=0){ err='المبلغ لازم يكون أكبر من صفر'; }
  else if(q.paid>0.005 && q.amount<q.paid-0.005){ err='المبلغ أقل من المدفوع ('+APP.money(q.paid)+') — لازم يكون مساوي للمدفوع أو أكبر'; }
  var newTotal=APP.round2(st.total+delta);
  var tDiff=APP.round2(newTotal-st.total);
  if(!err){
    L.push('<div>إجمالي العقد: '+APP.money(st.total)+' ← <b>'+APP.money(newTotal)+'</b></div>');
    if(tDiff>0.005) L.push('<div style="color:#8A5A00;font-weight:700;background:#FFF7E6;border-radius:8px;padding:7px 9px;margin-top:5px">الإجمالي زاد '+APP.money(tDiff)+' جنيه بسبب تعديل القسط</div>');
    else if(tDiff<-0.005) L.push('<div style="color:#8A5A00;font-weight:700;background:#FFF7E6;border-radius:8px;padding:7px 9px;margin-top:5px">الإجمالي قل '+APP.money(-tDiff)+' جنيه بسبب تعديل القسط</div>');
    else L.push('<div style="color:#1B6B3A;font-weight:700">إجمالي العقد زي ما هو</div>');
  }
  var others=(st.sch||[]).filter(function(x){ return +x.n!==+q.n; }).map(function(x){ return '#'+x.n+' '+APP.money(x.amount); }).join(' · ');
  if(others) L.push('<div style="color:#6B7A70">باقي الأقساط زي ما هي: '+others+'</div>');
  if(err) L.push('<div style="color:#B3261E;font-weight:600">'+err+'</div>');
  el.innerHTML=L.join('');
};
APP.iaSave=function(){
  var q=APP._ia; if(!q) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===q.kid; })[0]; if(!k){ APP.closeOverlay(); return; }
  var amt=APP.round2(+q.amount||0);
  if(amt<=0){ APP.toast('المبلغ لازم يكون أكبر من صفر'); return; }
  var _ks=APP.contractState(k), _it=null;
  (_ks.sch||[]).forEach(function(x){ if(+x.n===+q.n) _it=x; });
  if(!_it){ APP.toast('القسط مش موجود'); return; }
  var _paid=APP.round2(_it.paid||0);
  if(_it.status==='paid' || APP.round2(_it.amount-_paid)<=0.005){
    APP.toast('القسط ده متسدد بالكامل — مينفعش تعديل مبلغه'); return;
  }
  if(_paid>0.005 && amt<_paid-0.005){ APP.toast('المبلغ أقل من المدفوع عليه'); return; }
  if(APP.isYearLocked && APP.isYearLocked(APP.yearOfContract(k))){ APP.toast('سنة العقد مقفولة'); return; }
  var c=APP.customerOf(k.customerId);
  /* عقد معمول له إعادة جدولة: التعديل بيمشي على جدول إعادة الجدولة نفسه (مش على الإجمالي القديم)،
     والإجمالي المخزّن بيفضل زي ما هو — اللي بيتغيّر هو المتبقي على الجدول. */
  var r=APP.rescheduleOf(k);
  if(r){
    if(!r.amts) r.amts={};
    var curS=APP.round2(r.amts[q.n]!==undefined? r.amts[q.n] : _it.amount);
    var beforeS=APP.round2(_ks.schedTotal||APP.schTotal(APP.scheduleAfter(k)));
    r.amts[q.n]=amt;
    var sch2=APP.scheduleAfter(k);
    r.base=APP.schTotal(sch2);
    var afterS=APP.round2(r.base);
    var dS=APP.round2(afterS-beforeS);
    var warnS = dS>0.005 ? ('المتبقي على الجدول زاد '+APP.money(dS)+' جنيه')
              : (dS<-0.005 ? ('المتبقي على الجدول قل '+APP.money(-dS)+' جنيه') : 'المتبقي على الجدول زي ما هو');
    if(APP.audit) APP.audit('تعديل مبلغ قسط (بعد إعادة جدولة)', (c?c.name:'')+' — '+(k.item||'عقد')+' · قسط '+q.n+': من '+APP.money(curS)+' إلى '+APP.money(amt)+
      ' · المتبقي على الجدول من '+APP.money(beforeS)+' إلى '+APP.money(afterS)+' ('+warnS+') · إجمالي العقد '+APP.money(APP.round2((+k.total||0)+(+k.adjTotal||0)))+' زي ما هو', null, {k:k.id,c:k.customerId});
    APP.save(); APP.closeOverlay();
    APP.toast(amt!==curS? warnS : 'المبلغ زي ما هو');
    APP.route(); return;
  }
  var before=APP.round2(_ks.total);
  var m=APP.freezeSchedule(k);
  if(!m){ APP.toast('مش قادر أثبّت الجدول'); return; }
  var residual=APP.iaResidual(k, _ks);      /* فرق التقريب لو موجود بيتحط على القسط الأخير ظاهر */
  var nums=Object.keys(k.instAmts).map(function(x){ return +x; });
  var lastN=Math.max.apply(null, nums);
  var cur=APP.round2(k.instAmts[q.n]);
  k.instAmts[q.n]=amt;
  k.total=APP.schTotal(APP.schedule(k));    /* الإجمالي = مجموع الأقساط */
  var after=APP.contractState(k).total;
  var diff=APP.round2(after-before);
  var warn = diff>0.005 ? ('الإجمالي زاد '+APP.money(diff)+' جنيه بسبب تعديل القسط')
           : (diff<-0.005 ? ('الإجمالي قل '+APP.money(-diff)+' جنيه بسبب تعديل القسط')
           : 'إجمالي العقد زي ما هو');
  var resNote = residual ? (' · فرق '+APP.money(residual)+' اتحمّل على القسط الأخير #'+lastN+' عشان المجموع يطابق الإجمالي') : '';
  if(APP.audit) APP.audit('تعديل مبلغ قسط', (c?c.name:'')+' — '+(k.item||'عقد')+' · قسط '+q.n+': من '+APP.money(cur)+' إلى '+APP.money(amt)+
    ' · إجمالي العقد من '+APP.money(before)+' إلى '+APP.money(after)+' ('+warn+')'+resNote, null, {k:k.id,c:k.customerId});
  APP.save(); APP.closeOverlay();
  APP.toast(amt!==cur? (warn) : 'المبلغ زي ما هو');
  APP.route();
};
APP.editDue=function(kid,n){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var ks=APP.contractState(k), it=null;
  ks.sch.forEach(function(x){ if(+x.n===+n) it=x; });
  if(!it){ APP.toast('القسط مش موجود'); return; }
  var c=APP.customerOf(k.customerId)||{};
  var base=APP.schedule(k).filter(function(x){ return +x.n===+n; })[0];
  var ov=APP.dueOverrideOf(k,n);
  var origDue=(base&&base.due)?base.due:it.due;
  var maxDue=APP.postponeMaxDue(it.due);
  var payDef=APP.round2(it.amount-(it.paid||0));
  APP._due={kid:kid, n:+n, origDue:origDue, curDue:it.due, maxDue:maxDue, amount:payDef};
  var chips=[5,10,15,20,25].map(function(dd){ return '<button class="m" onclick="APP.duePick('+dd+',this)">'+dd+' يوم</button>'; }).join('')+
             '<button class="m" onclick="APP.duePick(\'m\',this)">الشهر الجاي</button>';
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تأجيل القسط</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+' · قسط '+it.n+'</div>'+
    '<div class="meta">المبلغ '+APP.money(it.amount)+' · السداد الحالي '+APP.fmtDate(it.due)+
      (origDue!==it.due ? (' · الأصلي '+APP.fmtDate(origDue)) : '')+'</div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:6px;line-height:1.7">التأجيل بيغيّر تاريخ القسط ده بس. القسط بيفضل رقم '+it.n+' بمبلغه، ومش بيتدمج مع قسط الشهر اللي بعده، والمديونية زي ما هي. أقصى تاريخ '+APP.fmtDate(maxDue)+'.</div></div>'+
    '<div class="lbl2">تأجيل قد إيه؟</div>'+
    '<div class="methods">'+chips+'</div>'+
    '<div class="card" style="padding:9px 12px;margin-top:8px;background:#F3F8F4;border-color:#DCEBE0"><div id="pd-prev" style="font-size:11px;color:#3E4C43;line-height:1.7">تاريخ القسط هيبقى '+APP.fmtDate(it.due)+' — القسط رقم '+it.n+' بمبلغه زي ما هو، ومش بيتدمج مع اللي بعده.</div></div>'+
    '<div class="inp"><label>أو حدد التاريخ بنفسك</label><input type="date" id="ed-date" value="'+it.due+'" min="'+origDue+'" max="'+maxDue+'" onchange="APP.duePreview()"></div>'+
    '<div class="inp"><label>السبب (اختياري)</label><input class="name" id="ed-why" placeholder="مثال: طلب العميل تأجيل أسبوع" value="'+(ov&&ov.why?APP.esc(ov.why):'')+'"></div>'+
    '<div class="lbl2">دفعة اتدفعت في المدة دي؟ (اختياري)</div>'+
    '<div class="card" style="padding:11px 13px">'+
      '<div style="display:flex;align-items:center;gap:10px"><div style="flex:1"><div class="nm">سجّل الدفعة بتاريخها الحقيقي</div><div class="meta">لو استلمت المبلغ في المدة دي، بيتسجل بتاريخ الاستلام والعملية بتتقبل.</div></div>'+
      '<button class="switch" id="pd-pay" onclick="APP.duePayToggle()"></button></div>'+
      '<div id="pd-paybox" style="display:none">'+
        '<div class="inp" style="margin-top:8px"><label>المبلغ المستلم</label><input id="pd-amt" type="number" inputmode="decimal" value="'+payDef+'"></div>'+
        '<div class="inp"><label>تاريخ الاستلام</label><input id="pd-date" type="date" value="'+APP.today()+'"></div>'+
      '</div>'+
    '</div>'+
    '<button class="btn" onclick="APP.saveDue(\''+kid+'\','+it.n+')">حفظ التأجيل</button>'+
    (ov&&base?'<button class="btn ghost" onclick="APP.resetDue(\''+kid+'\','+it.n+')">رجّع التاريخ الأصلي ('+APP.fmtDate(base.due)+')</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.saveDue=function(kid,n){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var inp=document.getElementById('ed-date'), whyEl=document.getElementById('ed-why');
  var to=inp?inp.value:'', why=whyEl?(whyEl.value||''):'';
  if(!to){ APP.toast('اختار التاريخ'); return; }
  var ks=APP.contractState(k), it=null;
  ks.sch.forEach(function(x){ if(+x.n===+n) it=x; });
  if(!it) return;
  var c=APP.customerOf(k.customerId)||{};
  var q=APP._due||{};
  var origDue=q.origDue||it.due, maxDue=q.maxDue||APP.postponeMaxDue(it.due);
  if(to > maxDue){ APP.toast('أقصى تاريخ لتأجيل القسط ده '+APP.fmtDate(maxDue)); return; }
  if(to < origDue){ APP.toast('مينفعش التاريخ يكون قبل التاريخ الأصلي ('+APP.fmtDate(origDue)+')'); return; }
  var paySw=document.getElementById('pd-pay');
  var amt=0, pdate='';
  if(paySw && paySw.className.indexOf('on')>=0){
    var aEl=document.getElementById('pd-amt'), dEl=document.getElementById('pd-date');
    amt=APP.round2(+((aEl&&aEl.value)||0)); pdate=(dEl&&dEl.value)||APP.today();
    if(!(amt>0)){ APP.toast('اكتب مبلغ الدفعة'); return; }
    if(APP.isYearLocked(APP.yearOf(pdate))){ APP.toast('سنة '+APP.yearOf(pdate)+' مقفولة — غيّر تاريخ الدفعة'); return; }
  }
  if(!k.postpones) k.postpones=[];
  k.postpones.push({n:+n, from:it.due, to:to, date:APP.today(), why:why});
  if(APP.audit) APP.audit('تعديل تاريخ السداد', (c.name||'')+' — قسط '+n+' من '+APP.fmtDate(it.due)+' إلى '+APP.fmtDate(to)+(why?(' · '+why):''), null, {k:kid, n:+n, c:k.customerId});
  if(amt>0){
    var pid=APP.uid('p');
    APP.db.payments.push({id:pid, contractId:kid, amount:amt, date:pdate, createdAt:new Date().toISOString(), method:'كاش', note:'دفعة مع تأجيل القسط '+n});
    if(APP.settlePromises) APP.settlePromises(kid, amt);
    var _enp=APP.payEntryNoteForDate(pdate);
    if(APP.audit) APP.audit('تسجيل دفعة', (c.name||'')+' — '+APP.money(amt)+' في '+APP.fmtDate(pdate)+(_enp?(' · '+_enp):'')+' (مع تأجيل قسط '+n+')', null, {p:pid, k:kid, c:k.customerId});
  }
  APP.save(); APP.closeOverlay(); APP.toast(amt>0?'اتأجل القسط واتسجلت الدفعة':'اتأجل القسط'); APP.pushDueList(); APP.route();
};
APP.resetDue=function(kid,n){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var c=APP.customerOf(k.customerId)||{};
  var before=(k.postpones||[]).length;
  k.postpones=(k.postpones||[]).filter(function(p){ return +p.n!==+n; });
  if(APP.audit) APP.audit('رجوع تاريخ السداد للأصل', (c.name||'')+' — قسط '+n, null, {k:kid, n:+n, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast(before?'رجع التاريخ الأصلي':'مفيش تعديل أصلاً'); APP.pushDueList(); APP.route();
};

/* ============================================================
   2) منع أي عملية جديدة لو التأخير عدّى الحد
   ============================================================ */
APP.blockMessage=function(b, name){
  return '<div class="card" style="padding:13px;background:#FDECEA;border-color:#F7D7D2">'+
    '<div style="font-size:13px;font-weight:700;color:#B3261E">مش هينفع نعمل عملية جديدة لـ'+APP.esc(name||'العميل')+'</div>'+
    '<div style="font-size:11.5px;color:#7A2E28;margin-top:6px;line-height:1.8">عليه قسط متأخر '+(b.days||0)+' يوم'+
      (b.item?(' (قسط '+(b.item.n||'')+' — '+APP.money(b.item.amount)+' ج.م مستحق من '+APP.fmtDate(b.item.due)+')'):'')+
      '، والحد المسموح '+b.limit+' يوم'+(b.custom?' — حد خاص بالعميل':'')+'. لازم يتسدد المتأخر الأول، أو تزوّد حد العميل من '+APP.BLOCK_MIN+' لـ '+APP.BLOCK_MAX+' يوم لو دي حالة خاصة.</div></div>';
};
APP.guardNewOperation=function(c){
  var b=APP.blockedForNew(c);
  if(!b.blocked) return true;
  APP.closeOverlay();
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>العملية مرفوضة</h1></div><div class="scroll">'+
    APP.blockMessage(b, c.name)+
    '<button class="btn" onclick="APP.closeOverlay();APP.go(\'#/customer/'+c.id+'\')">افتح ملف العميل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.blockLimitOverlay(\''+c.id+'\')">عدّل حد المنع للعميل ده ('+APP.BLOCK_MIN+'–'+APP.BLOCK_MAX+' يوم)</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.go(\'#/settings\')">الإعدادات</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إغلاق</button></div></div>';
  document.body.appendChild(d);
  return false;
};
/* حد المنع الخاص بالعميل: من ٢٠ لـ ٣٠ يوم من جوه ملف العميل */
APP.blockLimitOverlay=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  APP.closeOverlay();
  var lim=APP.blockDaysOf(c), cus=APP.blockDaysIsCustom(c), m=APP.maxLateOf(c);
  var glob=APP.blockDaysOf(null);
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>حد منع العمليات</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
    '<div class="meta">الحد الحالي: '+lim+' يوم — '+(cus?'حد خاص بالعميل':'الحد العام من الإعدادات')+' · أقصى تأخير عنده: '+(m.days||0)+' يوم</div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:6px;line-height:1.7">الحالات الخاصة بس: تقدر تخلي الحد للعميل ده من '+APP.BLOCK_MIN+' لـ '+APP.BLOCK_MAX+' يوم، من غير ما تغيّر الحد العام. لو التأخير عدّى الحد، التطبيق يرفض أي عقد جديد للعميل ده.</div></div>'+
    '<div class="inp"><label>الحد العام لكل العملاء (يوم)</label><input type="number" id="blk-global" min="1" max="120" value="'+glob+'"></div>'+
    '<button class="btn ghost" onclick="APP.saveBlockGlobal()">حفظ الحد العام</button>'+
    '<div class="inp"><label>حد المنع للعميل ده (يوم)</label><input type="number" id="blk-days" min="'+APP.BLOCK_MIN+'" max="'+APP.BLOCK_MAX+'" value="'+lim+'"></div>'+
    '<button class="btn" onclick="APP.saveBlockLimit(\''+cid+'\')">حفظ</button>'+
    (cus?'<button class="btn ghost" onclick="APP.resetBlockLimit(\''+cid+'\')">رجّع للحد العام ('+glob+' يوم)</button>':'')+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.saveBlockGlobal=function(){
  var el=document.getElementById('blk-global'), v=el?Math.round(+el.value):NaN;
  if(isNaN(v)||v<1){ APP.toast('اكتب عدد أيام صحيح'); return; }
  var n=Math.max(1,Math.min(120,v)), before=APP.blockDaysOf(null);
  APP.db.settings.blockDays=n;
  if(APP.audit) APP.audit('تعديل حد المنع العام','الحد العام من '+before+' يوم إلى '+n+' يوم', null, {sec:'blk'});
  APP.save(); APP.closeOverlay(); APP.toast('الحد العام بقى '+n+' يوم'); APP.route();
};
APP.saveBlockLimit=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var el=document.getElementById('blk-days'), v=el?Math.round(+el.value):NaN;
  if(isNaN(v)){ APP.toast('اكتب عدد أيام'); return; }
  if(v<APP.BLOCK_MIN || v>APP.BLOCK_MAX){ APP.toast('الحد من '+APP.BLOCK_MIN+' لـ '+APP.BLOCK_MAX+' يوم بس'); return; }
  var before=APP.blockDaysOf(c);
  c.blockDays=v;
  if(APP.audit) APP.audit('تعديل حد منع العمليات', (c.name||'')+' — من '+before+' يوم إلى '+v+' يوم', null, {c:cid, sec:'blk'});
  APP.save(); APP.closeOverlay(); APP.toast('حد العميل بقى '+v+' يوم'); APP.route();
};
APP.resetBlockLimit=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var before=APP.blockDaysOf(c);
  delete c.blockDays;
  if(APP.audit) APP.audit('رجوع لحد المنع العام', (c.name||'')+' — من '+before+' يوم إلى '+APP.blockDaysOf(c)+' يوم', null, {c:cid, sec:'blk'});
  APP.save(); APP.closeOverlay(); APP.toast('رجع للحد العام ('+APP.blockDaysOf(c)+' يوم)'); APP.route();
};

/* ============================================================
   3) تذكير على التطبيق كل عدد أيام (افتراضي ٣)
   ============================================================ */
/* التذكير بقى شغال دايمًا كل ٣ أيام — مفيش مفتاح ولا اختيار */
APP.remindDays=function(){ return 3; };
APP.setRemindDays=function(v){
  var n=Math.round(+v||3);
  APP.db.settings.remindDays=Math.max(1, Math.min(30, n));
  APP.save(); APP.VIEWS.settings();
};
APP.remindOn=function(){ return true; };
APP.setRemindOn=function(on){ APP.db.settings.remind=!!on; APP.save(); APP.VIEWS.settings(); };
APP.remindItems=function(){
  var out={due:[], over:[], dueSum:0, overSum:0};
  (APP.db.customers||[]).forEach(function(c){
    var st=APP.customerState(c);
    if(!st) return;
    if(st.overdueCount) { out.over.push({c:c, cnt:st.overdueCount, amt:st.overdueAmt, days:st.lateDays}); out.overSum=APP.round2(out.overSum+st.overdueAmt); }
    if(st.dueCount) { out.due.push({c:c, cnt:st.dueCount, amt:st.dueAmt}); out.dueSum=APP.round2(out.dueSum+st.dueAmt); }
  });
  out.total=out.due.length+out.over.length;
  return out;
};
APP.remindShow=function(){
  var it=APP.remindItems();
  if(!it.total){ APP.toast('مفيش أقساط محتاجة تذكير'); return; }
  function rows(list, color, tag){
    return list.slice(0,8).map(function(x){
      return '<div style="display:flex;align-items:center;gap:8px;padding:9px 0;border-top:1px solid #F1F4F1">'+
        '<div style="flex:1;min-width:0"><div class="nm" style="font-size:12.5px">'+APP.esc(x.c.name)+'</div>'+
        '<div class="meta">'+x.cnt+' قسط · '+APP.money(x.amt)+' ج.م'+(x.days?(' · متأخر '+x.days+' يوم'):'')+'</div></div>'+
        '<button class="m" onclick="APP.closeOverlay();APP.go(\'#/customer/'+x.c.id+'\')">الملف</button></div>';
    }).join('');
  }
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تذكير الأقساط</h1></div><div class="scroll">'+
    '<div class="sum3">'+
      '<div class="s3"><div class="k">متأخر</div><div class="v">'+it.over.length+'</div></div>'+
      '<div class="s3"><div class="k">مستحق اليوم</div><div class="v">'+it.due.length+'</div></div>'+
      '<div class="s3"><div class="k">إجمالي</div><div class="v">'+APP.money(APP.round2(it.overSum+it.dueSum))+'</div></div>'+
    '</div>'+
    (it.over.length?'<div class="sectionhead"><h2>متأخر ('+APP.money(it.overSum)+' ج.م)</h2></div><div class="card" style="padding:2px 13px">'+rows(it.over)+'</div>':'')+
    (it.due.length?'<div class="sectionhead"><h2>مستحق اليوم ('+APP.money(it.dueSum)+' ج.م)</h2></div><div class="card" style="padding:2px 13px">'+rows(it.due)+'</div>':'')+
    '<button class="btn" onclick="APP.closeOverlay();APP.go(\'#/collect\')">افتح قائمة التحصيل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">تمام</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.reminderDue=function(){
  try{
    if(!APP.remindOn()) return false;
    var s=APP.db.settings||{}, days=APP.remindDays(), last=s.lastRemind||'';
    if(last){
      var gap=Math.round((APP.parse(APP.today())-APP.parse(last))/86400000);
      if(gap>=0 && gap<days) return false;
    }
    return APP.remindItems().total>0;
  }catch(e){ return false; }
};
APP.maybeRemind=function(force){
  try{
    if(!force && !APP.reminderDue()) return;
    var s=APP.db.settings||{};
    if(!force && !APP.remindItems().total) return;
    s.lastRemind=APP.today();
    APP.save();
    APP.remindShow();
  }catch(e){}
};

/* ============================================================
   4) مطابقة الأقساط المدفوعة — أسبوعي / شهري
   ============================================================ */
APP.reconState=function(){ return APP._recon||(APP._recon={mode:'week', offset:0}); };
APP.reconSet=function(mode){ var r=APP.reconState(); r.mode=mode; r.offset=0; APP.VIEWS.recon(); };
APP.reconShift=function(d){ var r=APP.reconState(); r.offset+=d; APP.VIEWS.recon(); };
function startOfWeek(d){
  var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  var dow=x.getDay();            /* 0=الأحد */
  var back=(dow+1)%7;            /* الأسبوع بيبدأ السبت */
  x.setDate(x.getDate()-back);
  return x;
}
APP.reconRange=function(){
  var r=APP.reconState(), now=APP.parse(APP.today()), from, to, label;
  if(r.mode==='month'){
    var d=new Date(now.getFullYear(), now.getMonth()+r.offset, 1);
    var s=APP.iso(d), e=APP.iso(new Date(d.getFullYear(), d.getMonth()+1, 0));
    return {from:s, to:e, label:APP.monthName(s.slice(0,7)), mode:'month'};
  }
  var ws=startOfWeek(now);
  ws.setDate(ws.getDate()+r.offset*7);
  var we=new Date(ws.getFullYear(), ws.getMonth(), ws.getDate()+6);
  return {from:APP.iso(ws), to:APP.iso(we), label:'من '+APP.fmtDate(APP.iso(ws))+' إلى '+APP.fmtDate(APP.iso(we)), mode:'week'};
};
APP.reconData=function(){
  var rg=APP.reconRange();
  var pays=(APP.db.payments||[]).filter(function(p){ return (p.date||'')>=rg.from && (p.date||'')<=rg.to; });
  var byMethod={}, total=0, list=[];
  pays.forEach(function(p){
    var m=p.method||'كاش';
    byMethod[m]=APP.round2((byMethod[m]||0)+(+p.amount||0));
    total=APP.round2(total+(+p.amount||0));
  });
  list=pays.slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; }).map(function(p){
    var k=(APP.db.contracts||[]).filter(function(x){ return x.id===p.contractId; })[0]||{};
    var c=APP.customerOf(k.customerId)||{};
    return {id:p.id, date:p.date, amount:+p.amount||0, method:p.method||'كاش', customer:c.name||'', item:k.item||'', note:p.note||''};
  });
  var done=(APP.db.recons||[]).filter(function(x){ return x.from===rg.from && x.to===rg.to; })[0]||null;
  return {range:rg, count:pays.length, total:total, byMethod:byMethod, list:list, done:done};
};
APP.reconConfirm=function(){
  var d=APP.reconData();
  if(!d.count){ APP.toast('مفيش دفعات في الفترة دي'); return; }
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تأكيد المطابقة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+d.range.label+'</div>'+
    '<div class="meta">'+d.count+' دفعة · إجمالي '+APP.money(d.total)+' ج.م</div>'+
    '<div style="font-size:10.5px;color:#8A968D;margin-top:6px;line-height:1.7">اتأكد إن الكاش اللي في إيدك مطابق للمبلغ ده قبل التأكيد. المطابقة بتتسجل بتاريخها.</div></div>'+
    '<div class="inp"><label>الكاش اللي في إيدك فعلاً (اختياري)</label><input type="number" min="0" step="0.01" inputmode="decimal" id="rc-counted" placeholder="مثال: 12,300" oninput="APP.reconPreview()"></div>'+
    '<div id="rc-diff" style="margin:2px 2px 8px"></div>'+
    '<div class="inp"><label>ملاحظة (اختياري)</label><input class="name" id="rc-note" placeholder="مثال: فرق ٢٠ ج.م فكة"></div>'+
    '<button class="btn" onclick="APP.reconSave()">أيوه، المبلغ مطابق</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
};
/* معاينة الفرق وإنت بتكتب النقد الفعلي */
APP.reconPreview=function(){
  var el=document.getElementById('rc-counted'), box=document.getElementById('rc-diff');
  var d=APP.reconData(); if(!el||!box) return;
  var raw=String(el.value||'').trim();
  if(!raw){ box.innerHTML=''; return; }
  var diff=APP.round2((+raw||0)-d.total);
  var over=APP.cashDiffOver(diff);
  box.innerHTML='<div style="font-size:11.5px;line-height:1.8;border-radius:9px;padding:8px 10px;'+
    (over?'color:#B3261E;background:#FDECEA':'color:#1B6B3A;background:#EAF4EC')+'">'+
    (diff===0?'مطابق بالقرش':('الفرق '+(diff>0?'زيادة ':'نقص ')+APP.money(Math.abs(diff))+' ج.م'))+
    (over?(' — أكبر من الحد اللي حددته ('+APP.money(APP.cashDiffLimit())+' ج.م)'):'')+'</div>';
};
APP.reconSave=function(ack){
  var d=APP.reconData(), noteEl=document.getElementById('rc-note');
  var cntEl=document.getElementById('rc-counted');
  var counted=(cntEl && String(cntEl.value||'').trim()!=='') ? APP.round2(+cntEl.value||0) : null;
  var diff=(counted===null)?null:APP.round2(counted-d.total);
  if(diff!==null && APP.cashDiffOver(diff) && !ack){
    APP.askBox('فرق في المطابقة',
      'الفرق في مطابقة '+d.range.label+' هو '+(diff>0?'زيادة ':'نقص ')+APP.money(Math.abs(diff))+' ج.م — أكبر من الحد اللي حددته ('+
      APP.money(APP.cashDiffLimit())+' ج.م).\n\nهيتسجل الفرق مع المطابقة.',
      function(){ APP.reconSave(true); }, 'كمّل');
    return;
  }
  if(!APP.db.recons) APP.db.recons=[];
  APP.db.recons.push({id:APP.uid('r'), from:d.range.from, to:d.range.to, mode:d.range.mode,
    count:d.count, total:d.total, byMethod:d.byMethod, date:APP.today(),
    counted:counted, diff:diff,
    note:noteEl?(noteEl.value||''):''});
  if(APP.audit) APP.audit('مطابقة مدفوعات', d.range.label+' — '+d.count+' دفعة · '+APP.money(d.total)+' ج.م'+
    (diff===null?'':(' · فرق '+APP.money(diff))));
  APP.save(); APP.closeOverlay(); APP.toast('اتسجلت المطابقة'); APP.VIEWS.recon();
};
APP.reconPrint=function(){
  var d=APP.reconData();
  var rows=d.list.map(function(p){
    return '<div class="sched"><div class="n">·</div><div class="dt">'+APP.fmtDate(p.date)+'</div>'+
      '<div class="st">'+APP.esc(p.customer)+' · '+APP.esc(p.method)+'</div>'+
      '<div class="amt" style="font-size:12px;min-width:60px">'+APP.money(p.amount)+'</div></div>';
  }).join('');
  var meth=Object.keys(d.byMethod).map(function(m){ return m+' '+APP.money(d.byMethod[m]); }).join(' · ');
  var html='<div class="paper"><h1>مطابقة المدفوعات</h1><div class="sub">'+d.range.label+'</div>'+
    '<div class="kv"><span>عدد الدفعات</span><b>'+d.count+'</b></div>'+
    '<div class="kv"><span>الإجمالي</span><b>'+APP.money(d.total)+' ج.م</b></div>'+
    '<div class="kv"><span>حسب الطريقة</span><b>'+(meth||'—')+'</b></div>'+
    '<div style="margin-top:10px">'+rows+'</div></div>';
  if(APP.printHtml) APP.printHtml(html);
  else APP.toast('الطباعة على الأندرويد بس');
};
APP.VIEWS.recon=function(){
  var d=APP.reconData(), r=APP.reconState();
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'مطابقة المدفوعات', sub:d.range.label});
  h+='<div class="scroll">';
  h+='<div class="methods" style="margin-bottom:8px">'+
    '<button class="m '+(r.mode==='week'?'on':'')+'" onclick="APP.reconSet(\'week\')">أسبوعي</button>'+
    '<button class="m '+(r.mode==='month'?'on':'')+'" onclick="APP.reconSet(\'month\')">شهري</button></div>';
  h+='<div style="display:flex;gap:8px;margin-bottom:10px">'+
    '<button class="m" style="flex:1" onclick="APP.reconShift(-1)">الفترة السابقة</button>'+
    '<button class="m" style="flex:1;'+(r.offset>=0?'opacity:.45':'')+'" '+(r.offset>=0?'disabled':'')+' onclick="APP.reconShift(1)">الفترة الجاية</button>'+
    (r.offset!==0?'<button class="m" style="flex:1" onclick="APP.reconShift(-'+r.offset+')">النهاردة</button>':'')+'</div>';
  h+='<div class="hero"><div class="l">إجمالي المدفوع في الفترة</div><div class="v">'+APP.money(d.total)+'</div>'+
    '<div class="s">'+d.count+' دفعة · '+d.range.label+'</div></div>';
  var meth=Object.keys(d.byMethod);
  h+='<div class="sum3">'+meth.map(function(m){
    return '<div class="s3"><div class="k">'+APP.esc(m)+'</div><div class="v">'+APP.money(d.byMethod[m])+'</div></div>';
  }).join('')+'</div>';
  if(d.done){
    h+='<div class="card" style="padding:12px 13px;background:#EAF4EC;border-color:#CFE3D5"><div class="nm">اتعملت مطابقة للفترة دي</div>'+
      '<div class="meta">'+APP.fmtDate(d.done.date)+' · '+APP.money(d.done.total)+' ج.م'+(d.done.note?(' · '+APP.esc(d.done.note)):'')+'</div></div>';
  } else if(d.count){
    h+='<button class="btn" onclick="APP.reconConfirm()">تمت المطابقة — المبلغ مطابق</button>';
  }
  h+='<div class="sectionhead"><h2>الدفعات</h2></div>';
  if(!d.count) h+='<div class="card"><div class="empty">مفيش دفعات في الفترة دي</div></div>';
  else {
    h+='<div class="card" style="padding:0">'+d.list.map(function(p){
      return '<div style="padding:10px 13px;border-bottom:1px solid #F1F4F1;display:flex;align-items:center;gap:8px">'+
        '<div style="flex:1;min-width:0"><div class="nm" style="font-size:12.5px">'+APP.esc(p.customer)+'</div>'+
        '<div class="meta">'+APP.fmtDate(p.date)+' · '+APP.esc(p.method)+(p.item?(' · '+APP.esc(p.item)):'')+(p.note?(' · '+APP.esc(p.note)):'')+'</div></div>'+
        '<div class="amt">'+APP.money(p.amount)+'</div></div>';
    }).join('')+'</div>';
  }
  h+='<div style="display:flex;gap:8px;margin-top:10px">'+
    '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.reconPrint()">طباعة المطابقة</button>'+
    '<button class="btn ghost" style="flex:1;margin-top:0" onclick="APP.go(\'#/payments\')">سجل الدفعات</button></div>';
  var hist=(APP.db.recons||[]).slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; }).slice(0,10);
  if(hist.length){
    h+='<div class="sectionhead"><h2>آخر المطابقات</h2></div><div class="card" style="padding:0">'+
      hist.map(function(x){
        return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1;display:flex;align-items:center;gap:8px">'+
          '<div style="flex:1"><div class="nm" style="font-size:12px">'+APP.fmtDate(x.from)+' — '+APP.fmtDate(x.to)+'</div>'+
          '<div class="meta">'+x.count+' دفعة · اتأكدت '+APP.fmtDate(x.date)+
            (x.diff!==undefined&&x.diff!==null&&x.diff!==0?(' · <span style="color:#B3261E;font-weight:700">فرق '+APP.money(x.diff)+'</span>'):'')+
            (x.note?(' · '+APP.esc(x.note)):'')+'</div></div>'+
          '<div class="amt">'+APP.money(x.total)+'</div></div>';
      }).join('')+'</div>';
  }
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* ============================================================
   5) التحديث التلقائي
   ============================================================ */
/* APP.VC بياخد رقم الإصدار الحقيقي من الأندرويد عند التشغيل (boot.js) */
/* رابط التحديث متظبط جوه التطبيق — مش محتاج يكتبه حد */
/* مصدرين للفيد:
   1) واجهة جيت هاب (API) — بترجّع الملف الحالي دايمًا، مفيش كاش.
   2) الملف المباشر بصيغة refs/heads/main — كاشه منفصل عن main القديم اللي بيفضل يرجّع نسخة قديمة.
   سبب المشكلة: raw.githubusercontent.com/main/version.json بيفضل يرجّع نسخة قديمة من الكاش (x-cache: HIT)
   حتى مع ?t=... — وده اللي كان بيخلي التحديث مايوصلش. */
APP.FEED_URL_API='https://api.github.com/repos/mimoeissa-app/taysir-updates/contents/version.json';
APP.FEED_URL_RAW='https://raw.githubusercontent.com/mimoeissa-app/taysir-updates/refs/heads/main/version.json';
APP.UPDATE_URL_DEFAULT=APP.FEED_URL_API;
APP.UPDATE_URL_FALLBACK=APP.FEED_URL_RAW;
/* الرابط الصحيح = فيد التيسير بس. أي قيمة قديمة متخزنة من نسخة قديمة بتتجاهل ومابتلغيش الفحص */
APP.isFeedUrl=function(v){
  v=String(v||'').trim().toLowerCase();
  if(!/^https?:\/\//.test(v)) return false;
  if(v.indexOf('taysir-updates')<0) return false;
  if(v.indexOf('version.json')<0) return false;
  return true;
};
/* الصيغة القديمة اللي كاشها بايظ: raw.githubusercontent.com/<repo>/main/version.json */
APP.isStaleFeedUrl=function(v){
  v=String(v||'').trim().toLowerCase();
  return v.indexOf('raw.githubusercontent.com')>=0 && v.indexOf('/main/version.json')>=0 && v.indexOf('/refs/')<0;
};
APP.updateUrl=function(){
  var v=(((APP.db.settings||{}).updateUrl)||'').trim();
  if(!v) return APP.UPDATE_URL_DEFAULT;
  if(APP.isFeedUrl(v)) return v;
  return APP.UPDATE_URL_DEFAULT;
};
/* تنضيف: الرابط الغلط بيتحفظ في مكان منفصل للمراجعة ويتشال من الإعدادات */
APP.cleanUpdateUrl=function(){
  var s=APP.db.settings||{}, v=String(s.updateUrl||'').trim();
  if(!v) return false;
  if(APP.isStaleFeedUrl(v)){
    s.updateUrlIgnored={value:v.slice(0,300), at:APP.today(), why:'صيغة قديمة كاشها بايظ'};
    delete s.updateUrl; s.updateUrlFixed=true; APP.save();
    if(APP.audit) APP.audit('تصليح رابط التحديث','رابط بصيغة قديمة اتشال: '+v.slice(0,80));
    return true;
  }
  if(APP.isFeedUrl(v)) return false;
  s.updateUrlIgnored={value:v.slice(0,300), at:APP.today()};
  delete s.updateUrl;
  s.updateUrlFixed=true;
  APP.save();
  if(APP.audit) APP.audit('تصليح رابط التحديث','رابط قديم متخزن اتشال: '+v.slice(0,80));
  return true;
};
/* آخر فحص محفوظ — عشان النتيجة تفضل ظاهرة بعد ما التطبيق يتقفل */
APP.updLast=function(){ return (APP.db.settings||{}).updLast||null; };
APP.updSet=function(o){ if(!APP.db.settings) return; APP.db.settings.updLast=o; APP.save(); };
APP.fmtWhen=function(iso){
  try{
    var d=new Date(iso); if(isNaN(d.getTime())) return '';
    var p=function(n){ return (n<10?'0':'')+n; };
    return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' · '+p(d.getHours())+':'+p(d.getMinutes());
  }catch(e){ return ''; }
};
/* حالة التحديث اللحظية: تنزيل جوه التطبيق · إذن التثبيت · شاشة التثبيت · خطأ */
APP.updLive=function(kind,msg){
  APP._updLive={kind:kind||'', msg:msg||'', at:Date.now()};
  if(document.getElementById('upd-state') && APP.VIEWS && APP.VIEWS.settings) APP.VIEWS.settings();
};
APP.updStatus=function(){
  var L0=APP._updLive;
  if(L0 && L0.msg){
    var c0 = L0.kind==='err' ? 'red' : (L0.kind==='perm' ? 'gold' : (L0.kind==='done' ? 'green' : 'gold'));
    return {cls:c0, line:L0.msg};
  }
  var L=APP.updLast();
  if(!L || !L.at) return {cls:'', line:'لسه مافيش فحص. دوس «افحص دلوقتي» عشان تعرف إنت على آخر إصدار ولا لأ.'};
  var when=APP.fmtWhen(L.at);
  if(L.error) return {cls:'red', line:'آخر فحص ('+when+') فشل: '+L.error};
  if(L.newer) return {cls:'gold', line:'آخر فحص ('+when+'): فيه إصدار أحدث '+(L.name||('#'+L.vc))+' — التطبيق بينزّله لوحده.'};
  return {cls:'green', line:'آخر فحص ('+when+'): إنت على آخر إصدار ('+(APP.VER||'')+').'};
};
APP.updStatusHtml=function(){
  var s=APP.updStatus();
  var col = s.cls==='red' ? '#B3261E' : (s.cls==='gold' ? '#8A5A00' : (s.cls==='green' ? '#1B6B3A' : '#6B7A70'));
  var bg  = s.cls==='red' ? '#FDECEA' : (s.cls==='gold' ? '#FFF7E6' : (s.cls==='green' ? '#EAF4EC' : '#F3F5F3'));
  return '<div style="font-size:11px;line-height:1.8;color:'+col+';background:'+bg+';border-radius:9px;padding:8px 10px">'+APP.esc(s.line)+'</div>';
};
/* زرار الفحص في الهيدر: بيشغّل نفس فحص التحديث، وبعد شوية بيقول النتيجة في رسالة صغيرة */
APP.checkUpdateQuick=function(){
  try{ APP.checkUpdate(true); }catch(e){}
  setTimeout(function(){
    try{ var s=APP.updStatus(); APP.toast(s.line); }catch(e){}
  }, 2500);
  setTimeout(function(){
    try{ var s=APP.updStatus(); if(s.cls==='red') APP.toast(s.line); }catch(e){}
  }, 7000);
};
APP.autoUpdateOn=function(){ return !(APP.db.settings && APP.db.settings.autoUpdate===false); };
APP.setUpdateUrl=function(v){
  APP.db.settings.updateUrl=(v||'').trim(); APP.save(); APP.toast('اتحفظ رابط التحديث'); APP.VIEWS.settings();
};
APP.updateState=function(){ return APP._upd||null; };
/* auto = فحص تلقائي: بيتم بحد أقصى كل نص ساعة (الفتح نفسه بياخد أول فحص) */
APP.checkUpdate=function(manual){
  var now=Date.now();
  if(!manual){
    var last=APP._updAt||0;
    if(last && (now-last)<30*60*1000) return;
  }
  APP._updAt=now;
  APP._updManual=!!manual;
  var url=APP.updateUrl();
  if(manual) APP.toast('بيفحص التحديث…');
  APP._updTried=[url];
  try{
    if(window.A && A.checkUpdate){ A.checkUpdate(url); return; }
  }catch(e){}
  if(APP.webCheckUpdate(url)) return;
  window.__updateError('الفحص مش متاح على الجهاز ده');
};
/* نسخة الويب/الكمبيوتر: مفيش جسر أندرويد، فبنقرا الفيد بنفسنا.
   ولو الفحص فشل بنسكت خالص — مفيش توست خطأ على صفحة عامة. */
APP.webVerNum=function(v){ var p=String(v||'').split('.'); return ((+p[0]||0)*10000)+((+p[1]||0)*100)+((+p[2]||0)); };
APP.webCheckUpdate=function(url){
  if(!(window.fetch && window.Promise)) return false;
  var mine=APP.webVerNum(APP.VER), srcs=[url, (url===APP.FEED_URL_API?APP.FEED_URL_RAW:APP.FEED_URL_API)], i=0;
  function next(){
    if(i>=srcs.length) return;
    var u=srcs[i++]; u=u+(u.indexOf('?')>=0?'&':'?')+'t='+Date.now();
    fetch(u,{cache:'no-store'}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(function(j){
      if(j && j.content && j.encoding==='base64'){
        var bin=atob(String(j.content).replace(/\s/g,''));
        var pct=Array.prototype.map.call(bin,function(c){ return '%'+('00'+c.charCodeAt(0).toString(16)).slice(-2); }).join('');
        j=JSON.parse(decodeURIComponent(pct));
      }
      var vc=+j.versionCode||0, vn=String(j.versionName||'');
      if(!vc && !vn) throw new Error('bad feed');
      var at=new Date().toISOString(), newer=APP.webVerNum(vn)>mine;
      APP._upd={info:j, newer:newer, at:at};
      APP.updSet({at:at, vc:vc, name:vn, newer:newer, error:''});
      if(newer) APP.webUpdateBar(vn);
      if(APP.VIEWS && document.getElementById('upd-state')) APP.VIEWS.settings();
    }).catch(function(){ next(); });
  }
  next();
  return true;
};
APP.webUpdateBar=function(vn){
  try{
    if(document.getElementById('web-upd-bar')) return;
    var d=document.createElement('div'); d.id='web-upd-bar';
    d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:60;width:min(calc(100% - 24px),640px);background:#0E3D22;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 18px rgba(0,0,0,.22);display:flex;flex-wrap:wrap;align-items:center;gap:10px';
    var t=document.createElement('div');
    t.style.cssText='flex:1 1 200px;min-width:0;line-height:1.75;font-size:12.5px';
    t.textContent='فيه إصدار جديد ('+vn+') — حدّث الصفحة عشان يوصلك.';
    var b=document.createElement('button');
    b.className='btn'; b.textContent='تحديث';
    b.style.cssText='flex:0 0 auto;width:auto;margin:0;padding:9px 18px;font-size:12.5px;border-radius:11px;background:#fff;color:#0E3D22';
    b.onclick=function(){ APP.webReload(); };
    d.appendChild(t); d.appendChild(b);
    document.body.appendChild(d);
  }catch(e){}
};
APP.webReload=function(){
  try{ location.replace(location.pathname+'?t='+Date.now()+location.hash); }catch(e){ try{ location.reload(); }catch(e2){} }
};
/* لو المصدر الأول فشل، بنجرب المصدر التاني قبل ما نقول للمستخدم إن الفحص فشل */
APP.updFallback=function(){
  var tried=APP._updTried||[];
  if(!tried.length) return false;                   /* مفيش فحص شغال — مفيش بديل نجرّبه */
  var alt = (tried.indexOf(APP.FEED_URL_API)>=0) ? APP.UPDATE_URL_FALLBACK : APP.FEED_URL_API;
  if(!alt || tried.indexOf(alt)>=0) return false;   /* كل مصدر بيتجرب مرة واحدة في الدورة */
  APP._updTried=tried.concat([alt]);
  try{
    if(window.A && A.checkUpdate){ A.checkUpdate(alt); return true; }
  }catch(e){}
  return false;
};
window.__updateInfo=function(json){
  try{
    var j=typeof json==='string'?JSON.parse(json):json;
    /* رد واجهة جيت هاب: {content: base64, encoding:'base64'} — بفكّه للملف الحقيقي */
    if(j && j.content && j.encoding==='base64'){
      var bin=atob(String(j.content).replace(/\s/g,''));
      var pct=Array.prototype.map.call(bin,function(c){ return '%'+('00'+c.charCodeAt(0).toString(16)).slice(-2); }).join('');
      j=JSON.parse(decodeURIComponent(pct));
    }
    var vc=+j.versionCode||0;
    if(!vc) throw new Error('ملف التحديث مش فيه رقم إصدار');
    var at=new Date().toISOString();
    var tried=APP._updTried||[];
    var fromFallback=tried.length>1;
    var prev=APP.updLast()||{};
    APP._updTried=[];
    var stale = vc < (APP.VC||0) && fromFallback;   /* المصدر البديل رجّع نسخة أقدم من المثبتة */
    APP._upd={info:j, newer: vc > (APP.VC||0), at:at, fromFallback:fromFallback, stale:stale};
    APP.updSet({at:at, vc:vc, name:j.versionName||'', newer:APP._upd.newer, error:'',
      fromFallback:fromFallback, stale:stale, sha256:String(j.sha256||''),
      note:(stale? 'المصدر البديل رجّع نسخة أقدم (#'+vc+') — اتجاهلت' : '')});
    if(APP.audit && APP._upd.newer) APP.audit('فحص تحديث','فيه إصدار أحدث: '+(j.versionName||vc));
    APP._updManual=false;
    if(APP.VIEWS && document.getElementById('upd-state')) APP.VIEWS.settings();
    if(APP._upd.newer && !APP._updShown){
      APP._updShown=true;
      APP.showUpdateCard();
      if(APP.autoUpdateOn()) setTimeout(function(){ try{ APP.doUpdate(); }catch(e){} }, 1200);
    } else if(APP.VIEWS && document.getElementById('upd-state')){
      APP.VIEWS.settings();
    }
  }catch(e){}
};
window.__updateError=function(msg){
  if(APP.updFallback(msg)) return;
  var m=String(msg||'فشل الفحص').slice(0,160), at=new Date().toISOString();
  APP._upd={error:m, at:at};
  APP.updSet({at:at, error:m, newer:false, vc:0, name:''});
  if(APP.audit) APP.audit('فحص تحديث فشل', m);
  var manual=APP._updManual;
  APP._updManual=false;
  var s=APP.db.settings||{};
  var lastN=Date.parse(s.updErrNotified||'')||0;
  if(manual || (Date.now()-lastN)>12*3600*1000){
    s.updErrNotified=at; APP.save();
    APP.toast('فحص التحديث فشل: '+m);
  }
  if(document.getElementById('upd-state')) APP.VIEWS.settings();
};
APP.showUpdateCard=function(){
  var u=APP.updateState(); if(!u||!u.newer) return;
  var j=u.info||{};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تحديث جديد</h1></div><div class="scroll">'+
    '<div class="hero"><div class="l">إصدار جديد جاهز</div><div class="v">'+(j.versionName||j.versionCode||'')+'</div>'+
    '<div class="s">عندك '+(APP.VER||'')+' · الجديد '+(j.versionName||'')+'</div></div>'+
    (j.notes?('<div class="card" style="padding:12px 13px"><div class="nm">اللي اتغيّر</div><div class="meta" style="line-height:1.9;white-space:pre-line">'+APP.esc(j.notes)+'</div></div>'):'')+
    '<div class="card" style="padding:12px 13px"><div style="font-size:11px;color:#6B7A70;line-height:1.8">التطبيق بينزّل التحديث جوه نفسه ويثبّته من جواه — مفيش متصفح ومفيش فولدر تنزيلات. هتظهر شاشة تأكيد واحدة تدوس فيها «تثبيت». بياناتك مش بتتمسح.</div></div>'+
    '<button class="btn" onclick="APP.doUpdate()">نزّل وثبّت التحديث</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">بعدين</button></div></div>';
  document.body.appendChild(d);
};
/* فحص بيانات الفيد قبل أي تنزيل: لازم رابط https لملف apk + بصمة SHA-256 + حجم.
   أي فيد ناقص أو مش مطابق بيترفض، عشان مايتثبتش ملف مش متأكدين منه. */
APP.updVerified=function(j){
  j=j||{};
  var url=String(j.apk||j.url||'').trim();
  var sha=String(j.sha256||'').trim().toLowerCase();
  var size=+j.size||0;
  if(!/^https:\/\//i.test(url) || url.toLowerCase().indexOf('.apk')<0) return {ok:false, why:'رابط ملف التحديث مش سليم'};
  if(!/^[0-9a-f]{64}$/.test(sha)) return {ok:false, why:'بيانات التحديث مش فيها بصمة تحقق (SHA-256) — مش هثبت نسخة مش متأكد منها'};
  if(!(size>0)) return {ok:false, why:'بيانات التحديث مش فيها حجم الملف — مش هثبت نسخة مش متأكد منها'};
  return {ok:true, url:url, sha256:sha, size:size};
};
APP.doUpdate=function(){
  var u=APP.updateState(); if(!u||!u.info) return;
  var v=APP.updVerified(u.info);
  if(!v.ok){ APP.toast(v.why); return; }
  try{
    /* المسار الجديد: التطبيق بينزّل الـAPK بنفسه ويثبّته من جواه — تأكيد واحد */
    if(window.A && A.installUpdate){
      APP.updLive('download','بنزّل التحديث جوه التطبيق… هتظهر شاشة تأكيد واحدة وتدوس «تثبيت».');
      A.installUpdate(v.url, v.sha256, v.size);
      APP.closeOverlay();
      return;
    }
    /* احتياطي: الطريقة القديمة لو الجهاز/النسخة مش فيها المسار الجديد */
    if(window.A && A.installApk){
      APP.updLive('download','بنزّل التحديث…');
      A.installApk(v.url, v.sha256, v.size);
      APP.closeOverlay();
      return;
    }
    APP.updLive('', '');
    APP.toast('التحديث على الأندرويد بس');
  }catch(e){
    APP.updLive('err','مش قادر أبدأ التحديث — جرّب تاني، ولو كرر معاك افتح الرابط من المتصفح.');
    APP.toast('مش قادر أبدأ التحديث');
  }
};
/* إذن «تثبيت من مصادر غير معروفة» مش مفعّل — التطبيق فتح الشاشة الصح بنفسه */
window.__updateNeedsPermission=function(){
  APP.updLive('perm','التثبيت محتاج إذن: فعّل «السماح من هذا المصدر» / «تثبيت من مصادر غير معروفة» للتيسير من الشاشة اللي فتحت، وارجع للتطبيق — التنزيل هيكمل لوحده.');
  APP.toast('فعّل إذن التثبيت للتيسير، والتحديث هيكمل لوحده');
};
window.__updatePermissionGranted=function(){
  APP.updLive('download','الإذن اتفعّل — بنزّل التحديث…');
};
window.__updateInstalling=function(){
  APP.updLive('install','التحديث اتنزّل وبيفتح شاشة التثبيت…');
};
window.__updateDownloaded=function(path){
  APP.updLive('install','شاشة التثبيت فتحت — دوس «تثبيت». بياناتك مش بتتمسح.');
  APP.toast('كمّل التثبيت من الشاشة اللي فتحت');
};
window.__updateInstalled=function(){
  APP.updLive('done','التحديث اتثبت. لو التطبيق ما فتحش لوحده، افتحه من جديد — بياناتك زي ما هي.');
};
window.__updateFailed=function(msg){
  var m=String(msg||'').slice(0,180);
  var hint = (m.indexOf('جرّب')>=0) ? '' : ' — جرّب تاني';
  APP.updLive('err','التحديث ما كملش: '+(m||'سبب مش معروف')+hint+'. ولو كرر معاك، افتح رابط التحديث من المتصفح.');
  APP.toast('التحديث فشل: '+m);
  try{ if(APP.audit) APP.audit('تحديث فشل', m); }catch(e){}
};

})();
