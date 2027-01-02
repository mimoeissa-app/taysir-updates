/* خزنة واحدة: حركات مرتبطة بسجلاتها الأصلية + حركات يدوية محفوظة. */
(function(){
'use strict';
var APP=window.APP;
var labels={deposit:'إيداع', withdraw:'سحب', capital:'تمويل رأس مال نقدي', purchase:'شراء بضاعة نقدًا', count:'مطابقة النقد الفعلي', opening:'رصيد افتتاحي', down:'مقدم عقد', pay:'تحصيل قسط', expense:'مصروف نقدي', partner:'سحب مساهم', diff:'ترحيل', profitPay:'سداد أرباح مستحقة'};
function dateOK(s){ return typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && APP.iso(APP.parse(s))===s; }
function cents(x){ var n=+x; return isFinite(n)&&Math.abs(n)<1e12 ? Math.round(n*100) : 0; }
function cashMethod(m){ return /^(كاش|نقدي|نقدا|نقدًا|cash)$/i.test(String(m||'').trim()); }
function manual(k){ return ['deposit','withdraw','capital','purchase','count','opening','diff','profitPay'].indexOf(k)>=0; }
APP.cashLedger=function(asOf){
  var db=APP.db, rows=[], byContract=Object.create(null), names=Object.create(null), partners=Object.create(null);
  var undated=0, unclassified=0, nMissing=0;
  asOf=asOf||APP.today();
  function add(key,date,kind,change,note,record,source){
    if(!dateOK(date)||date>asOf || (!change && kind!=='count')) return;
    rows.push({id:key,seq:rows.length,date:date,time:record.createdAt||'',type:kind,label:labels[kind],note:note||'',change:change/100,ct:change,source:source||'linked',counted:record.counted});
  }
  function detail(parts){ return parts.filter(Boolean).join(' · '); }
  function classified(r){
    var amt=cents(r.amount);
    if(!amt) return false;
    if(!dateOK(r.date)){
      if(!r.method||cashMethod(r.method)){ undated+=Math.abs(amt); nMissing++; }
      return false;
    }
    if(r.date>asOf) return false;
    if(!r.method){ unclassified+=Math.abs(amt); nMissing++; }
    return cashMethod(r.method);
  }
  (db.customers||[]).forEach(function(c){ names[c.id]=c.name; });
  (db.partners||[]).forEach(function(p){ partners[p.id]=p.name; });
  (db.contracts||[]).forEach(function(k,i){
    byContract[k.id]=k;
    var d=APP.regDateOf(k), a=cents(k.deposit);
    if(a>0 && !dateOK(d)){ undated+=a; nMissing++; }
    add('k:'+k.id+':'+i,d,'down',a,detail([names[k.customerId],k.item]),k);
    /* العقد الجديد بيخرج من الخزنة بسعر الكاش بتاعه — تلقائي وبتاريخ العقد.
       العقود القديمة (قبل القاعدة دي) مش معلّمة cashOut، فمش بتترحّل. */
    if(k.cashOut && cents(k.cash)>0){
      add('kx:'+k.id+':'+i, (dateOK(k.date)? k.date : d), 'purchase', -cents(k.cash),
          detail([names[k.customerId],k.item,'سعر الكاش']), k, 'auto');
    }
  });
  (db.payments||[]).forEach(function(p,i){
    if(!classified(p)) return;
    var k=byContract[p.contractId]||{};
    add('p:'+p.id+':'+i,p.date,'pay',cents(p.amount),detail([names[k.customerId],k.item,p.note]),p);
  });
  (db.expenses||[]).forEach(function(e,i){
    if(classified(e)) add('e:'+e.id+':'+i,e.date,'expense',-cents(e.amount),detail([e.cat,e.note]),e);
  });
  (db.withdrawals||[]).forEach(function(w,i){
    /* كل سحب مساهم نقدي من الخزنة — مهما كانت الطريقة المسجلة في السجل القديم */
    if(!dateOK(w.date)){ undated+=Math.abs(cents(w.amount)); nMissing++; return; }
    add('w:'+w.id+':'+i,w.date,'partner',-cents(w.amount),detail([partners[w.partnerId]||'مساهم',w.note]),w);
  });
  (db.cashMoves||[]).forEach(function(m){
    if(manual(m.type)) add('m:'+m.id,m.date,m.type,cents(m.change),m.note,m,'manual');
  });
  rows.sort(function(a,b){
    var x=a.date+'|'+a.time, y=b.date+'|'+b.time; return x<y?-1:(x>y?1:a.seq-b.seq);
  });
  var bal=0, lastCount=null, counts=[], opening=null;
  rows.forEach(function(r){
    bal+=r.ct; r.balance=bal/100;
    if(r.type==='count'){
      /* الرقم المسجل وقت المطابقة: النقد اللي اتعده − الفرق المحفوظ = الرصيد المحسوب ساعتها.
         والرصيد المحسوب على نفس التاريخ دلوقتي ممكن يكون اتغير لو اتسجلت حركات/دفعات بتاريخ أقدم. */
      r.counted=+r.counted||0;
      r.diff=APP.round2(r.change);
      r.before=APP.round2(r.counted-r.diff);          /* المحسوب وقت المطابقة */
      r.nowBefore=APP.round2(r.balance-r.change);      /* المحسوب على نفس التاريخ بالبيانات الحالية */
      r.drift=APP.round2(r.nowBefore-r.before);
      lastCount=r; counts.push(r);
    }
    if(r.type==='opening'){ opening=r; }
  });
  return {rows:rows,balance:bal/100,asOf:asOf,lastCount:lastCount,counts:counts,opening:opening,
          undated:undated/100,unclassified:unclassified/100,nMissing:nMissing};
};
/* حد التحذير: لو فرق المطابقة (نقد فعلي مقابل الرصيد المسجّل) أكبر من الرقم ده بنحذّر
   قبل الحفظ. الرقم بيتحدد من شاشة الخزنة، والافتراضي 50 ج.م. */
APP.cashDiffLimit=function(){
  var v=+((APP.db.settings||{}).cashDiffWarn);
  return (isFinite(v)&&v>=0) ? v : 50;
};
APP.setCashDiffLimit=function(v){
  var n=+v; if(!isFinite(n)||n<0) n=50;
  n=Math.min(1000000, Math.round(n*100)/100);
  APP.db.settings.cashDiffWarn=n; APP.save(); APP.toast('اتحفظ حد التحذير: '+APP.money(n)+' ج.م');
  APP.VIEWS.cashbox();
};
APP.cashDiffOver=function(diff){ return Math.abs(+diff||0) > APP.cashDiffLimit() + 0.005; };

/* مشتريات العقود اللي اتسجلت قبل قاعدة الخروج النقدي — مجموع سعر الكاش */
APP.legacyCashOut=function(){
  var sum=0, list=[];
  /* لو الترحيل اتعمل خلاص (بعلامة على الإعدادات أو حركة legacyFix موجودة) مفيش حاجة ناقصة */
  var fixed=!!((APP.db.settings||{}).legacyCashFixed) ||
            (APP.db.cashMoves||[]).some(function(m){ return m && m.legacyFix; });
  if(fixed) return {sum:0, contracts:[], count:0, done:true};
  (APP.db.contracts||[]).forEach(function(k){
    if(k.cashOut) return;
    var c=APP.round2(+k.cash||0); if(c<=0) return;
    sum=APP.round2(sum+c); list.push(k);
  });
  return {sum:sum, contracts:list, count:list.length, done:false};
};
APP.cashLegacyFix=function(ack, silent){
  var l=APP.legacyCashOut();
  if(!l.count){ APP.toast('مفيش عقود قديمة محتاجة ترحيل'); return; }
  if(!ack){
    APP.askBox('ترحيل مشتريات العقود القديمة',
      l.count+' عقد اتسجلوا قبل قاعدة الخروج النقدي، بمشتريات '+APP.money(l.sum)+' ج.م مش مسجلة في الخزنة.\n\n'+
      'هيتسجلوا حركتين: رصيد افتتاحي '+APP.money(l.sum)+' بتاريخ '+APP.fmtDate(APP.legacyOpeningDate())+'، ومشتريات العقود القديمة بنفس المبلغ — فالسجل يبقى كامل والرصيد الحالي زي ما هو.\n'+
      'مفيش عقد بيتعدل، ومفيش رقم في الأرصدة بيتغيّر.',
      function(){ APP.cashLegacyFix(true); }, 'سجّل الحركتين');
    return;
  }
  if(!Array.isArray(APP.db.cashMoves)) APP.db.cashMoves=[];
  var dOpen=APP.legacyOpeningDate(), dPur=dOpen;
  APP.db.cashMoves.push({id:APP.uid('cm'),type:'opening',date:dOpen,
    note:'رصيد افتتاحي — بداية دفتر الخزنة (قبل تسجيل مشتريات العقود القديمة)',
    change:APP.round2(l.sum),createdAt:new Date().toISOString()});
  APP.db.cashMoves.push({id:APP.uid('cm'),type:'purchase',date:dPur,
    note:'مشتريات عقود قديمة ('+l.count+' عقد) — ترحيل قبل قاعدة الخروج النقدي',
    change:APP.round2(-l.sum),createdAt:new Date().toISOString()});
  APP.db.cashMoves[APP.db.cashMoves.length-2].legacyFix=true;
  APP.db.cashMoves[APP.db.cashMoves.length-1].legacyFix=true;
  if(!APP.db.settings) APP.db.settings={};
  APP.db.settings.legacyCashFixed=true;
  APP.db.settings.legacyCashFixedAt=new Date().toISOString();
  APP.db.settings.legacyNotice={count:l.count, sum:l.sum, date:APP.today(), seen:false};
  if(APP.audit) APP.audit('ترحيل مشتريات عقود قديمة', l.count+' عقد · '+APP.money(l.sum)+' ج.م · رصيد افتتاحي '+APP.fmtDate(dOpen)+' ومشتريات '+APP.fmtDate(dPur));
  APP.save();
  if(silent) return {count:l.count, sum:l.sum};
  APP.toast('اتسجلت الحركتين — الرصيد زي ما هو'); APP.VIEWS.cashbox();
};
APP.legacyOpeningDate=function(){
  var d=APP.oldestLegacyDate();
  var prev=APP.addDays(d,-1);
  return prev||d;
};
/* أول ما التطبيق يفتح: لو لسه فيه عقود قديمة مش مسجلة، بيتسجلوا لوحدهم مرة واحدة
   بحركتين (افتتاحي + مشتريات) بنفس المبلغ — الرصيد مش بيتغير، والإشعار بيظهر للمستخدم. */
APP.autoLegacyCash=function(){
  try{
    if(APP._legacyAutoDone) return null;
    APP._legacyAutoDone=true;
    var l=APP.legacyCashOut();
    if(!l.count) return null;
    return APP.cashLegacyFix(true, true);
  }catch(e){ return null; }
};
APP.legacyNoticeHtml=function(){
  var n=((APP.db.settings||{}).legacyNotice)||null;
  if(!n || n.seen) return '';
  return '<div class="card" style="padding:12px 13px;background:#EEF7F0;border-color:#CDE6D4;margin-bottom:10px">'+
    '<div class="nm" style="color:#1B6B3A">اتسجلت مشتريات العقود القديمة تلقائي</div>'+
    '<div class="meta" style="line-height:1.85">'+n.count+' عقد اتسجلوا قبل قاعدة الخروج النقدي، بمشتريات '+APP.money(n.sum)+' ج.م. اتسجلوا حركتين في الخزنة (رصيد افتتاحي + مشتريات) بنفس المبلغ — <b>الرصيد زي ما هو</b>، والسجل بقى كامل.</div>'+
    '<button class="m" style="margin-top:8px" onclick="APP.dismissLegacyNotice()">تمام</button></div>';
};
APP.dismissLegacyNotice=function(){
  var n=((APP.db.settings||{}).legacyNotice)||null;
  if(n){ n.seen=true; APP.save(); }
  APP.route();
};
APP.oldestLegacyDate=function(){
  var d='';
  APP.legacyCashOut().contracts.forEach(function(k){
    var x=k.date||APP.regDateOf(k)||'';
    if(x && (!d || x<d)) d=x;
  });
  return d||APP.today();
};
/* ---------- تصحيح مطابقة 28/12/2026 ----------
   عقد أحمد حسن (تليفون سامسونج، 28/12/2026) سعر كاشه 24,000 خرج من الدرج فعلاً نفس اليوم،
   بس اتسجل كفرق جرد في مطابقة 28/12 بدل ما يتسجل مشتريات نقدية. التصحيح: العقد بيتعلّم
   «خرج من الخزنة» بمبلغه وتاريخه، وفرق الجرد بيرجع صفر — النقد المسجّل في 31/12 زي ما هو بالقرش،
   والأرباح والتوزيع مش بيتأثروا. بيتنفذ مرة واحدة وبيتسجل في سجل التغييرات. */
APP.cashOutFixTarget=function(){
  if(!APP.db || !Array.isArray(APP.db.contracts)) return null;
  var names={}, k=null;
  (APP.db.customers||[]).forEach(function(c){ names[c.id]=c.name||''; });
  (APP.db.contracts||[]).forEach(function(x){
    if(k || !x || x.cashOut) return;
    if(APP.round2(+x.cash||0)!==24000) return;
    if(x.date!=='2026-12-28') return;
    if(x.id==='k7qr0u900r' || names[x.customerId]==='أحمد حسن') k=x;
  });
  if(!k) return null;
  var mv=null;
  (APP.db.cashMoves||[]).forEach(function(m){
    if(mv || !m) return;
    if(m.type==='count' && m.date==='2026-12-28' && APP.round2(m.change)===-24000) mv=m;
  });
  if(!mv) return null;
  return {k:k, mv:mv, name:names[k.customerId]||'', amount:APP.round2(+k.cash||0)};
};
APP.cashOutFixDone=function(){ return !!((APP.db.settings||{}).cashOutFix28||{}).at; };
/* التنفيذ نفسه — واحد للزرار اليدوي وللتنفيذ التلقائي مع التحديث.
   بيرجّع {name, amount} لو نفّذ، وnull لو الشروط مش متطابقة أو اتعمل قبل كده. */
APP.cashOutFixApply=function(silent){
  if(APP.cashOutFixDone()) return null;
  var t=APP.cashOutFixTarget();
  if(!t) return null;
  t.k.cashOut=1;
  t.mv.change=0;
  t.mv.note='جرد — الفرق ده اتحوّل لمشتريات العقد بتاريخ 28/12';
  if(!APP.db.settings) APP.db.settings={};
  var at=new Date().toISOString();
  APP.db.settings.cashOutFix28={at:at, contract:t.k.id, move:t.mv.id, amount:t.amount, date:'2026-12-28', name:t.name};
  APP.db.settings.cashOutFix28Notice={seen:false, at:at, name:t.name, amount:t.amount, date:'2026-12-28'};
  if(APP.audit) APP.audit('تصحيح مطابقة 28/12', t.name+' — '+APP.money(t.amount)+' اتحوّل من فرق جرد لمشتريات نقدية بتاريخ 28/12/2026 · النقد زي ما هو'+(silent?' · تلقائي مع التحديث':''));
  APP.save();
  return {name:t.name, amount:t.amount};
};
/* أول تشغيل بعد التحديث: لو الشروط متطابقة بينفّذ لوحده مرة واحدة بس، والعلامة بتمنع التكرار */
APP.autoCashOutFix=function(){
  try{
    if(APP._cashOutFixAutoDone) return null;
    APP._cashOutFixAutoDone=true;
    return APP.cashOutFixApply(true);
  }catch(e){ return null; }
};
/* رسالة مرة واحدة: اتظبط تلقائي */
APP.cashOutFixNoticeHtml=function(){
  var n=((APP.db.settings||{}).cashOutFix28Notice)||null;
  if(!n || n.seen) return '';
  return '<div class="card" style="padding:12px 13px;background:#EEF7F0;border-color:#CDE6D4;margin-bottom:10px">'+
    '<div class="nm" style="color:#1B6B3A">اتظبط تلقائي</div>'+
    '<div class="meta" style="line-height:1.85">فرق جرد 28/12 ('+APP.money(n.amount)+' ج.م) اتحوّل لمشتريات عقد '+APP.esc(n.name)+'، والخزنة والأرباح زي ما هي. الحركة مسجلة في سجل الخزنة وفي سجل التعديلات.</div>'+
    '<button class="m" style="margin-top:8px" onclick="APP.dismissCashOutFixNotice()">تمام</button></div>';
};
APP.dismissCashOutFixNotice=function(){
  var n=((APP.db.settings||{}).cashOutFix28Notice)||null;
  if(n){ n.seen=true; APP.save(); }
  APP.route();
};
/* الزرار اليدوي — خطة بديلة لو الشروط مش متطابقة أو التلقائي ما اشتغلش */
APP.cashOutFix=function(ack){
  if(APP.cashOutFixDone()){ APP.toast('التصحيح اتعمل خلاص'); return; }
  var t=APP.cashOutFixTarget();
  if(!t){ APP.toast('مفيش عقد محتاج التصحيح ده'); return; }
  if(!ack){
    APP.askBox('تصحيح مطابقة 28/12',
      'فرق الجرد '+APP.money(t.amount)+' بتاريخ 28/12/2026 هو سعر كاش عقد '+t.name+' اللي خرج من الدرج نفس اليوم ومتسجلش مشتريات.\n\n'+
      'التصحيح: العقد هيتعلّم «خرج من الخزنة» بمبلغ '+APP.money(t.amount)+' بتاريخ 28/12/2026، وفرق الجرد هيرجع صفر.\n'+
      'النقد المسجّل مش هيتغير، والأرباح وتوزيع المساهمين مش هيتأثروا.',
      function(){ APP.cashOutFix(true); }, 'نفّذ التصحيح');
    return;
  }
  APP.cashOutFixApply(false);
  APP.toast('اتصحح — النقد زي ما هو');
  APP.VIEWS.cashbox();
};
/* ---------- إعادة هيكلة دفتر الخزنة (5.32) ----------
   المشكلة: رأس المال كان رقم في شاشة المساهمين ومش حركة نقدية، والبضاعة كانت مسجلة
   في سطر مجمّع واحد (رصيد افتتاحي + مشتريات بنفس المبلغ)، والفجوة بين الاتنين كانت
   متسجلة كـ«مطابقة جرد». الهيكلة: رأس المال يبقى تمويل نقدي، ومشتريات كل عقد لوحدها
   بتاريخه، والمطابقتين القديمة تتشال (محتواهم بقى مسجل عقد بعقد)، والباقي يبقى بند
   «ترحيل» مسمّى. الرصيد ما بيتغيرش بالقرش، ومفيش أي أثر على الأرباح أو التوزيع. */
var V2_AS='2026-12-31', V2_DATE='2025-08-04';
APP.cashV2Plan=function(){
  var db=APP.db||{};
  if(!db.contracts) return null;
  if((((db.settings||{}).cashLedgerV2)||{}).at) return null;
  var moves=db.cashMoves||[];
  var legacy=moves.filter(function(m){ return m && m.legacyFix; });
  if(!legacy.length) return null;
  var counts=moves.filter(function(m){ return m && m.type==='count'; });
  var undated=(db.contracts||[]).filter(function(k){ return !(k.regDate||k.date) && +k.cash>0; });
  var goods=(db.contracts||[]).filter(function(k){
    if(APP.regDateOf(k)>V2_AS) return false;
    if(!(+k.cash>0)) return false;
    var d=(k.regDate||k.date)? k.date : V2_DATE;   /* العقد اللي من غير تاريخ هيتأرخ أول الدفتر */
    if(d>V2_AS) return false;                      /* حركته هتقع بعد التقفيل، مش من شغله */
    if(!k.cashOut) return true;
    return (undated.indexOf(k)>=0);
  });
  var caps=(db.partners||[]).filter(function(pp){ return APP.round2(+pp.amount||0)>0; });
  /* الجمع بالقروش بالظبط — عشان المعاينة تطابق اللي الدفتر هيحسبه */
  var sum=function(arr,f){ var c=0; arr.forEach(function(x){ c+=Math.round((+f(x)||0)*100); }); return c/100; };
  return {legacy:legacy, counts:counts, undated:undated, goods:goods, caps:caps,
          legacySum:sum(legacy,function(m){return m.change;}), countsSum:sum(counts,function(m){return m.change;}),
          goodsSum:sum(goods,function(k){return k.cash;}), capSum:sum(caps,function(pp){return pp.amount;})};
};
APP.cashV2Card=function(){
  var pl=null; try{ pl=APP.cashV2Plan(); }catch(e){ return ''; }
  if(!pl) return '';
  return '<div class="card" style="padding:12px 13px;background:#F3F7FB;border-color:#CFE0EF;margin-bottom:10px">'+
    '<div class="nm" style="color:#1B4B6B">إعادة هيكلة دفتر الخزنة</div>'+
    '<div class="meta" style="line-height:1.9">رأس المال ('+APP.money(pl.capSum)+') يتسجل تمويل نقدي، ومشتريات '+pl.goods.length+' عقد تتسجل عقد بعقد ('+APP.money(pl.goodsSum)+')، والمطابقتين القديمة تتشال. الرصيد والأرباح والتوزيع ما بيتغيروش.</div>'+
    '<button class="m" style="margin-top:8px;width:100%" onclick="APP.cashV2Ask()">راجع قبل/بعد ونفّذ</button></div>';
};
APP.cashV2Ask=function(){
  var pl=APP.cashV2Plan();
  if(!pl){ APP.toast('مفيش حاجة محتاجة إعادة هيكلة'); return; }
  var led=APP.cashLedger(V2_AS), m=APP.closingModel(2026,0);
  var cashNow=APP.round2(led.balance), rowsNow=led.rows.length;
  var purchRows=led.rows.filter(function(r){ return r.type==='purchase'; }).length;
  var purchSum=APP.round2(led.rows.filter(function(r){ return r.type==='purchase'; }).reduce(function(a,r){ return a+Math.abs(r.change); },0));
  var capRows=led.rows.filter(function(r){ return r.type==='capital'; }).length;
  var cntRows=led.rows.filter(function(r){ return r.type==='count'; }).length;
  /* بعد الهيكلة: كل عقد مسجل لحد التقفيل وليه سعر كاش بيبقى له سطر مشتريات */
  var goodsAfterC=0;
  (APP.db.contracts||[]).forEach(function(k){
    if(APP.regDateOf(k)>V2_AS) return;
    if(!(+k.cash>0)) return;
    var d=(k.regDate||k.date)? k.date : V2_DATE;
    if(d>V2_AS) return;
    goodsAfterC+=Math.round((+k.cash||0)*100);
  });
  var goodsAfter=goodsAfterC/100;
  var projected=APP.round2(cashNow - pl.legacySum - pl.countsSum + pl.capSum - pl.goodsSum);
  var diff=APP.round2(cashNow - projected);
  var row=function(a,b,c){ return '<div class="tt"><span>'+a+'</span><b>'+b+(c?(' <span style="font-weight:400;color:#6B7A70">'+c+'</span>'):'')+'</b></div>'; };
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إعادة هيكلة دفتر الخزنة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">قبل ← بعد</div>'+
      row('سطور الخزنة', rowsNow+' ← '+(rowsNow - pl.legacy.length - pl.counts.length + pl.caps.length + pl.goods.length + 1))+
      row('سطور المشتريات', purchRows+' ← '+(purchRows - pl.legacy.filter(function(x){return x.type==='purchase';}).length + pl.goods.length))+
      row('مشتريات إجمالي', APP.money(purchSum)+' ← '+APP.money(goodsAfter))+
      row('رأس المال كحركة نقدية', capRows+' سطر ← '+pl.caps.length+' سطر · '+APP.money(pl.capSum))+
      row('مطابقات الجرد', cntRows+' سطر ← 0 سطر')+
      row('بند «ترحيل»', '— ← '+APP.money(diff))+
    '</div>'+
    '<div class="card" style="padding:11px 13px"><div class="nm">الأرقام اللي مش بتتغير</div>'+
      row('الخزنة', APP.money(cashNow)+' ← '+APP.money(cashNow))+
      row('الربح القابل للتوزيع', APP.money(m.distributable)+' ← '+APP.money(m.distributable))+
      row('متبقي على العملاء', APP.money(m.s.balanceEnd)+' ← '+APP.money(m.s.balanceEnd))+
      row('أنصبة المساهمين', m.partners.length+' مساهم — زي ما هم')+
    '</div>'+
    '<div class="card" style="padding:11px 13px;background:#FFF8E9;border-color:#F0DFB8"><div class="meta" style="line-height:1.9;color:#7A5B12">'+
      'اللي بيتشال: رصيد افتتاحي ومشتريات مجمّعة (سطرين)، ومطابقتين الجرد ('+APP.money(pl.countsSum)+').<br>'+
      'اللي بيتضاف: '+pl.caps.length+' سطر تمويل رأس مال · '+pl.goods.length+' سطر مشتريات عقد بعقد · سطر «ترحيل» '+APP.money(diff)+'.<br>'+
      'بيتنفذ مرة واحدة، ومفيش أي تعديل على الأرباح أو التوزيع أو أرصدة العملاء.</div></div>'+
    '<button class="btn" onclick="APP.cashV2Run()">نفّذ إعادة الهيكلة</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '<div style="height:12px"></div></div></div>';
  document.body.appendChild(d);
};
APP.cashV2Run=function(){
  var pl=APP.cashV2Plan();
  if(!pl){ APP.closeOverlay(); APP.toast('مفيش حاجة محتاجة إعادة هيكلة'); return; }
  var db=APP.db, before=APP.round2(APP.cashLedger(V2_AS).balance);
  if(!db.settings) db.settings={};
  /* نسخة احتياطية للحقول اللي بتتغير — للرجوع لو حصل أي حاجة */
  var backup={at:new Date().toISOString(), cashMoves:JSON.parse(JSON.stringify(db.cashMoves||[])),
              contracts:(db.contracts||[]).map(function(k){ return {id:k.id, cashOut:k.cashOut, date:k.date, regDate:k.regDate}; })};
  var removedNotes=pl.legacy.concat(pl.counts).map(function(x){ return x.type+' '+APP.fmtDate(x.date)+' '+APP.money(x.change); });
  /* ١) العقد اللي من غير تاريخ: يتأرخ أول يوم في الدفتر عشان مشترياته تتحسب */
  pl.undated.forEach(function(k){ k.date=V2_DATE; k.regDate=V2_DATE; });
  /* ٢) شيل الترحيل القديم والمطابقتين */
  db.cashMoves=(db.cashMoves||[]).filter(function(m){ return !(m && (m.legacyFix || m.type==='count')); });
  /* ٣) مشتريات كل عقد لوحدها */
  pl.goods.forEach(function(k){ k.cashOut=1; });
  /* ٤) رأس المال تمويل نقدي */
  pl.caps.forEach(function(pp){
    db.cashMoves.push({id:APP.uid('cm'), type:'capital', date:V2_DATE,
      note:'إبداع '+pp.name+(pp.amountDate?(' (تاريخ المساهم المسجل '+APP.fmtDate(pp.amountDate)+')'):''),
      change:APP.round2(+pp.amount||0), createdAt:new Date().toISOString()});
  });
  /* ٥) بند الترحيل = الفرق اللي بيسيب الرصيد زي ما هو بالقرش */
  var now=APP.round2(APP.cashLedger(V2_AS).balance), diff=APP.round2(before-now);
  db.cashMoves.push({id:APP.uid('cm'), type:'diff', date:V2_AS,
    note:'ترحيل — فرق تسوية دفتر الخزنة بعد تسجيل مشتريات العقود عقد بعقد ورأس المال كتمويل نقدي. مش ربح ومش بيتوزع',
    change:diff, createdAt:new Date().toISOString()});
  db.settings.cashLedgerV2={at:new Date().toISOString(), before:before, after:APP.round2(APP.cashLedger(V2_AS).balance),
    diff:diff, goods:pl.goods.length, capital:pl.caps.length, removed:removedNotes};
  db.settings.cashLedgerV2Backup=backup;
  if(APP.audit) APP.audit('إعادة هيكلة دفتر الخزنة', 'رأس مال '+APP.money(pl.capSum)+' كتمويل نقدي · مشتريات '+pl.goods.length+' عقد ('+APP.money(pl.goodsSum)+') · شيل '+removedNotes.length+' سطر ترحيل/مطابقة · بند «ترحيل» '+APP.money(diff)+' · الخزنة '+APP.money(before)+' زي ما هي');
  APP.save();
  APP.closeOverlay();
  APP.toast('اتعملت إعادة الهيكلة — الخزنة زي ما هي');
  APP.VIEWS.cashbox();
};
APP.addCashMove=function(kind,date,amount,note){
  note=String(note||'').trim();
  if(!manual(kind)||!dateOK(date)||date>APP.today()||(kind==='count'&&date!==APP.today())) return 'اختار تاريخ حركة صحيح لحد النهارده';
  if(APP.isYearLocked(APP.yearOf(date))) return 'السنة مقفولة. سجّل التصحيح بتاريخ في سنة مفتوحة';
  var a=cents(amount);
  if(amount===''||amount===null||amount===undefined||!isFinite(+amount)||Math.abs(+amount)>=1e12||a<0||(!a&&kind!=='count')) return 'اكتب مبلغ صحيح';
  if(!note) return 'اكتب بيان الحركة';
  var m={id:APP.uid('cm'),type:kind,date:date,note:note,createdAt:new Date().toISOString()};
  m.change=(kind==='count'?a-cents(APP.cashLedger(date).balance):(kind==='withdraw'||kind==='purchase'?-a:a))/100;
  if(kind==='count') m.counted=a/100;
  if(!Array.isArray(APP.db.cashMoves)) APP.db.cashMoves=[];
  APP.db.cashMoves.push(m);
  if(APP.audit) APP.audit(labels[kind], APP.fmtDate(date)+' · '+APP.money(m.change)+' · '+note);
  APP.save(); return null;
};
APP.cashSheet=function(to,from){
  var m=APP.cashLedger(to||APP.today());
  return {name:'سجل الخزنة',title:'سجل الخزنة لحد '+APP.fmtDate(m.asOf),cols:[
    {h:'التاريخ',w:13,num:false},{h:'النوع',w:24,num:false},{h:'البيان',w:45,num:false},
    {h:'داخل',w:14},{h:'خارج',w:14},{h:'الرصيد بعد الحركة',w:18}],
    rows:m.rows.filter(function(r){ return !from||r.date>=from; }).map(function(r){ return [r.date,r.label,r.note,Math.max(0,r.change),Math.max(0,-r.change),r.balance]; })};
};
APP.cashMore=function(){ var sc=document.querySelector('.scroll'); var pos=sc?sc.scrollTop:0; APP._cashLimit=(APP._cashLimit||60)+60; APP.VIEWS.cashbox(); var next=document.querySelector('.scroll'); if(next) next.scrollTop=pos; };
APP.cashRows=function(){
  var m=APP.cashLedger(), limit=APP._cashLimit||60;
  return {m:m, limit:limit, rows:m.rows.slice(-limit).reverse()};
};
APP.cashListHtml=function(){
  var d=APP.cashRows();
  var rows=APP.lsFilter('cash', d.rows, function(r,q){
    return APP.nameMatch(String(r.label||'').replace(/<[^>]*>/g,'')+' '+(r.note||''), '', q);
  });
  var q=APP.lsGet('cash').trim();
  var head=APP.lsNote('cash', rows.length, 'حركة');
  if(!rows.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش حركات نقدية مطابقة للبحث':'مفيش حركات نقدية مسجلة')+'</div></div>';
  return head+'<div class="card">'+rows.map(function(r){
    return '<div class="row" style="align-items:flex-start;gap:8px"><div style="min-width:0;flex:1"><div class="nm">'+r.label+'</div><div class="meta" style="overflow-wrap:anywhere">'+APP.fmtDate(r.date)+(r.note?' · '+APP.esc(r.note):'')+'</div></div>'+
    '<div class="end" style="white-space:nowrap;flex-shrink:0"><div class="amt" style="color:'+(r.change<0?'#B3261E':'#1B6B3A')+'">'+(r.change<0?'خارج ':r.change>0?'داخل ':'بدون فرق ')+APP.money(Math.abs(r.change))+'</div><div class="meta">الرصيد '+APP.money(r.balance)+'</div></div></div>';
  }).join('')+'</div>';
};
APP.lsHtml('cash', APP.cashListHtml);
APP.VIEWS.cashbox=function(){
  var m=APP.cashLedger(), limit=APP._cashLimit||60, listed=m.rows.slice(-limit).reverse();
  var h=APP.header({back:'APP.go(\'#/reports\')',title:'الخزنة',sub:'سجل حركة النقدية'});
  h+='<div class="scroll"><div class="hero"><div class="l">رصيد الخزنة المسجّل</div><div class="v">'+APP.cur(m.balance)+'</div><div class="s">'+
    (m.lastCount?'آخر مطابقة: '+APP.fmtDate(m.lastCount.date)+' · '+APP.cur(m.lastCount.counted):'لسه مفيش مطابقة مع النقد الموجود فعلاً')+'</div></div>';
  try{ h+=APP.cashOutFixNoticeHtml(); }catch(e){}
  try{ h+=APP.cashV2Card(); }catch(e){}
  h+='<button class="btn" onclick="APP.cashForm(\'deposit\')">تسجيل حركة نقدية</button><button class="btn ghost" onclick="APP.cashForm(\'count\')">مطابقة النقد الفعلي</button>';
  if(m.balance<0) h+='<div class="card" style="padding:10px;color:#B3261E">الرصيد المسجّل بالسالب. راجع الحركات وطابق النقد الموجود.</div>';
  if(m.nMissing) h+='<div class="card" style="padding:10px 12px"><div class="meta">' + m.nMissing +' حركة ناقصة البيانات مش داخلة في رصيد النقدية: '+APP.money(m.undated)+' من غير تاريخ، و'+APP.money(m.unclassified)+' من غير طريقة دفع.</div></div>';
  /* الجرد: مقارنة بالرصيد المحسوب + الفرق + السبب */
  h+='<div class="lbl2">الجرد والمطابقة</div>';
  if(!m.counts.length){
    h+='<div class="card" style="padding:11px 13px"><div class="meta">لسه مفيش جرد مسجل. لما تعدّ النقد وتكتبه، التطبيق بيقارنه بالرصيد المحسوب ويسجل الفرق بحركة اسمها وتاريخها وسببها.</div></div>';
  } else {
    h+='<div class="card" style="padding:11px 13px">'+m.counts.slice(-3).reverse().map(function(c){
      return '<div style="padding:8px 0;border-top:1px solid #F1F4F1">'+
        '<div style="display:flex;gap:8px"><div style="flex:1;font-size:12.5px;font-weight:700">'+APP.fmtDate(c.date)+'</div>'+
        '<div style="font-size:12.5px;font-weight:700;color:'+(Math.abs(c.diff)<0.005?'#1B6B3A':'#B3261E')+'">'+(c.diff>0?'زيادة ':c.diff<0?'نقص ':'مطابق ')+(Math.abs(c.diff)<0.005?'':APP.money(Math.abs(c.diff)))+'</div></div>'+
        '<div class="meta" style="margin-top:3px">الرصيد المحسوب وقت المطابقة '+APP.money(c.before)+' · النقد اللي اتعدّ '+APP.money(c.counted)+'</div>'+
        '<div class="meta" style="margin-top:2px">السبب: '+(c.note?APP.esc(c.note):'<span style="color:#B3261E">مش مكتوب</span>')+'</div>'+
        (Math.abs(c.drift)>0.5? '<div class="meta" style="margin-top:2px;color:#8A5A00">الرصيد المحسوب على نفس التاريخ دلوقتي '+APP.money(c.nowBefore)+' — اتغيّر '+APP.money(Math.abs(c.drift))+' بعد ما اتسجلت حركات أو دفعات بتاريخ أقدم. الفرق اللي فوق هو اللي اتسجل يوم المطابقة.</div>':'')+
        '</div>';
    }).join('')+'</div>';
  }
  if(!APP.cashOutFixDone() && APP.cashOutFixTarget()) h+='<div class="card" style="padding:11px 13px;background:#FFF8E9;border-color:#F0DFB8"><div class="nm" style="color:#8A5A00">فرق جرد 28/12 هو مشتريات عقد</div>'+
    '<div class="meta" style="line-height:1.8">فرق '+APP.money(APP.cashOutFixTarget().amount)+' بتاريخ 28/12/2026 هو سعر كاش عقد '+APP.esc(APP.cashOutFixTarget().name)+' اللي خرج من الدرج نفس اليوم. لو حوّلناه لمشتريات نقدية على العقد، فرق الجرد بيرجع صفر والنقد المسجّل زي ما هو.</div>'+
    '<button class="m" style="margin-top:8px;width:100%" onclick="APP.cashOutFix()">حوّله لمشتريات العقد</button></div>';
  var lc=APP.legacyCashOut();
  if(lc.count) h+='<div class="card" style="padding:11px 13px;background:#FFF8E9;border-color:#F0DFB8"><div class="nm" style="color:#8A5A00">مشتريات عقود قديمة مش مسجلة في الخزنة</div>'+
    '<div class="meta" style="line-height:1.8">'+lc.count+' عقد اتسجلوا قبل قاعدة الخروج النقدي، بمشتريات '+APP.money(lc.sum)+' ج.م. من غيرها الرصيد المحسوب أعلى من الحقيقة.</div>'+
    '<button class="m" style="margin-top:8px;width:100%" onclick="APP.cashLegacyFix()">سجّلها حركة واحدة بتاريخ أقدم عقد</button></div>';
  h+='<div class="card" style="padding:11px 13px"><div class="nm">'+(m.opening?'رصيد افتتاحي مسجل':'مفيش رصيد افتتاحي مسجل')+'</div>'+
    '<div class="meta" style="line-height:1.8">'+(m.opening
      ? (APP.fmtDate(m.opening.date)+' · '+APP.money(m.opening.change)+' ج.م · '+(m.opening.note?APP.esc(m.opening.note):''))
      : 'لو الخزنة كان فيها نقد قبل ما تبدأ تسجل على التطبيق، سجّله حركة باسمها وتاريخها — مش تسوية صامتة.')+'</div>'+
    '<button class="m" style="margin-top:8px" onclick="APP.cashForm(\'opening\')">'+(m.opening?'تسجيل رصيد افتتاحي تاني':'تسجيل الرصيد الافتتاحي')+'</button></div>';
  h+='<div class="sectionhead"><h2>سجل الحركة</h2></div>';
  h+=APP.lsBox('cash','ابحث في حركة الخزنة — البيان أو الملاحظة');
  h+='<div id="cash-list">'+APP.cashListHtml()+'</div>'+(m.rows.length>limit?'<button class="btn ghost" onclick="APP.cashMore()">عرض حركات أقدم</button>':'')+
    (m.lastCount && APP.cashDiffOver(m.lastCount.change)?('<div class="card" style="padding:11px 13px;background:#FDECEA;border-color:#F3C9C3"><div class="nm" style="color:#B3261E">آخر مطابقة فيها فرق أكبر من الحد</div><div class="meta" style="color:#8A3B33">'+
      APP.fmtDate(m.lastCount.date)+' · الفرق '+APP.money(m.lastCount.change)+' ج.م · الحد اللي حددته '+APP.money(APP.cashDiffLimit())+' ج.م. راجع الحركات وحدّد السبب.</div></div>'):'')+
    '<div class="lbl2">تحذير فرق المطابقة</div><div class="card" style="padding:12px 13px">'+
      '<div class="nm">نبّهني لو الفرق أكبر من</div>'+
      '<div class="meta">بيتحسب الفرق بين النقد اللي بتعدّه والرصيد المسجّل في الخزنة. لو أكبر من الرقم ده، التطبيق بيسألك قبل ما يسجّل التسوية.</div>'+
      '<div class="inp"><label>الحد (ج.م)</label><input type="number" min="0" step="1" inputmode="decimal" value="'+APP.cashDiffLimit()+'" onchange="APP.setCashDiffLimit(this.value)"></div>'+
    '</div>'+
    '<button class="btn ghost" onclick="APP.exportSheets([APP.cashSheet()],\'Taysir-cashbox-\'+APP.today()+\'.xlsx\')">تصدير سجل الخزنة Excel</button>'+
    '<div class="card" style="padding:10px 12px"><div class="meta">المقدمات وتحصيل الكاش والمصروفات النقدية ومسحوبات المساهمين بتظهر تلقائي. الفيزا والتحويل مش نقدية بالخزنة. سجّل التمويل أو شراء البضاعة يدويًا لو اتحرك نقد فعلاً وما اتسجلش كمصروف أو حركة تانية. قيمة مساهمة الشريك مش إيداع تلقائي.</div></div></div>';
  APP.render(h,null);
};
APP.cashForm=function(kind){
  var count=kind==='count', today=APP.today();
  var e=document.createElement('div'); e.id='overlay';
  e.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+(count?'مطابقة النقد الفعلي':(kind==='opening'?'رصيد افتتاحي':'حركة نقدية جديدة'))+'</h1></div><div class="scroll">'+
    (count?'<div class="card" style="padding:12px"><div class="meta">عدّ النقد اللي في الخزنة واكتبه. بنسجل الفرق كحركة بتاريخ النهارده من غير ما نمسح السجل القديم. الرصيد المسجّل دلوقتي '+APP.cur(APP.cashLedger(today).balance)+'.</div></div><input id="cash-kind" type="hidden" value="count">':
      '<div class="inp"><label>النوع</label><select id="cash-kind">'+['deposit','withdraw','capital','purchase','opening'].map(function(t){return '<option value="'+t+'"'+(kind===t?' selected':'')+'>'+labels[t]+'</option>';}).join('')+'</select></div>')+
    '<div class="inp"><label>التاريخ</label><input id="cash-date" type="date" max="'+today+'" value="'+today+'"'+(count?' readonly':'')+'></div>'+
    '<div class="inp"><label>'+(count?'النقد الموجود فعلاً':'المبلغ')+'</label><input id="cash-amt" type="number" min="0" step="0.01" inputmode="decimal"></div>'+
    '<div class="inp"><label>البيان</label><input id="cash-note" type="text" maxlength="200" placeholder="'+(count?'مثال: جرد آخر اليوم':'مثال: اسم المساهم أو سبب الحركة')+'"></div>'+
    '<button class="btn" onclick="APP.saveCashForm()">حفظ الحركة</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(e);
};
APP.saveCashForm=function(ack){
  function value(id){ return document.getElementById(id).value; }
  var kind=value('cash-kind');
  /* مطابقة النقد: لو الفرق أكبر من الحد اللي المستخدم حدده، بنسأله قبل ما نسجّل */
  if(kind==='count'){
    var counted=+value('cash-amt')||0;
    var diff=APP.round2(counted-(APP.cashLedger(APP.today()).balance));
    if(APP.cashDiffOver(diff) && !ack){
      APP.askBox('فرق في النقد',
        'الفرق بين النقد اللي عدّيته والرصيد المسجّل: '+(diff>0?'زيادة ':'ناقص ')+APP.money(Math.abs(diff))+' ج.م — أكبر من الحد اللي حددته ('+
        APP.money(APP.cashDiffLimit())+' ج.م).\n\nالفرق هيتسجل كحركة تسوية بتاريخ النهاردة.',
        function(){ APP.saveCashForm(true); }, 'سجّل الفرق');
      return;
    }
  }
  var err=APP.addCashMove(kind,value('cash-date'),value('cash-amt'),value('cash-note'));
  if(err){ APP.toast(err); return; }
  APP.closeOverlay(); APP.toast('اتسجلت الحركة'); APP.VIEWS.cashbox();
};
var years=APP.yearsList;
APP.yearsList=function(){
  var y=years(), seen=Object.create(null);
  y.forEach(function(x){ seen[x]=true; });
  [APP.db.cashMoves,APP.db.expenses,APP.db.withdrawals,APP.db.settlements].forEach(function(arr){
    (arr||[]).forEach(function(r){ if(dateOK(r.date)){ var x=APP.yearOf(r.date); if(!seen[x]){ seen[x]=true; y.push(x); } } });
  });
  return y.sort(function(a,b){ return b-a; });
};
})();
