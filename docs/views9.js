/* Al-Taysir — promises, reschedule, cancel, discount, audit, phones, shortcuts, sync-merge */
(function(){
'use strict';
var APP=window.APP;

/* ================= audit log ================= */
/* target (اختياري): {k:معرّف العقد, n:رقم القسط, c:معرّف العميل, p:معرّف الدفعة, sec:'blk'} — بيخلي سطر السجل يفتح الحركة نفسها */
APP.audit=function(action, detail, ref, target){
  if(!APP.db.audit) APP.db.audit=[];
  APP.db.audit.push({ts:new Date().toISOString(), action:action, detail:detail||'', ref:ref||null, target:target||null, device:(window.A&&A.deviceName)?A.deviceName():'التطبيق'});
  if(APP.db.audit.length>2000) APP.db.audit=APP.db.audit.slice(-2000);
};
/* سجل التعديلات: بحث في اسم الحركة وتفاصيلها (وفيها اسم العميل) */
APP.auditRowsFiltered=function(){
  var q=(APP._auditQ||'').trim();
  var list=(APP.db.audit||[]).slice().reverse().slice(0,300);
  if(!q) return list;
  return list.filter(function(a){ return APP.nameMatch((a.action||'')+' '+(a.detail||''), '', q); });
};
APP.auditListHtml=function(){
  var list=APP.auditRowsFiltered();
  var q=(APP._auditQ||'').trim();
  var head=(q?'<div class="card" style="padding:9px 12px;margin-bottom:8px;background:#F3F8F4;border-color:#DCEBE0"><div style="font-size:11px;color:#3E4C43">نتيجة البحث: '+list.length+' حركة</div></div>':'');
  if(!list.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش حركات مطابقة للبحث':'مفيش حركات مسجلة لسه')+'</div></div>';
  return head+'<div class="card">'+list.map(function(a,pos){
    var d=new Date(a.ts);
    var t=('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear()+' '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);
    var lk=APP.auditTarget(a);
    var base='padding:9px 12px;border-bottom:1px solid #F1F4F1';
    return '<div '+(lk?'onclick="APP.auditOpen('+pos+')" style="'+base+';cursor:pointer"':'style="'+base+'"')+'>'+
      '<div style="display:flex;justify-content:space-between;gap:8px">'+
      '<b style="font-size:12.5px">'+APP.esc(a.action)+'</b>'+
      '<span style="font-size:10.5px;color:'+(lk?'#1B6B3A':'#8A968D')+'">'+t+(lk?' · افتح ›':'')+'</span></div>'+
      (a.detail?'<div style="font-size:11px;color:#5C6B61;margin-top:3px">'+APP.esc(a.detail)+'</div>':'')+
      ((a.ref && APP.payById && APP.payById(a.ref))?'<div style="display:flex;gap:6px;margin-top:7px" onclick="event.stopPropagation()">'+
        '<button class="m" onclick="APP.payEdit(\''+a.ref+'\')">تعديل</button>'+
        '<button class="m" onclick="APP.payDelete(\''+a.ref+'\')">حذف</button></div>':'')+'</div>';
  }).join('')+'</div>';
};
APP.searchAudit=function(v){
  APP._auditQ=v;
  var el=document.getElementById('audit-list');
  if(el) el.innerHTML=APP.auditListHtml(); else APP.VIEWS.audit();
};
APP.VIEWS.audit=function(){
  var n=APP.auditRowsFiltered().length;
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'سجل التعديلات', sub:n+' حركة'});
  h+='<div class="scroll">';
  h+='<div class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="audit-q" placeholder="ابحث باسم العميل أو نوع الحركة" value="'+APP.esc(APP._auditQ||'')+'" oninput="APP.searchAudit(this.value)"></div>';
  if((APP.db.audit||[]).length) h+='<div class="card" style="padding:9px 12px;margin-bottom:8px;background:#F3F8F4;border-color:#DCEBE0"><div style="font-size:11px;color:#3E4C43;line-height:1.7">دوس على أي سطر يفتح الحركة نفسها — العقد والقسط بتاعه على طول.</div></div>';
  h+='<div id="audit-list">'+APP.auditListHtml()+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* ===== من سطر السجل للحركة نفسها ===== */
APP.auditTarget=function(a){
  var t=(a&&a.target)||null;
  if(t){
    if(t.p && APP.payById && APP.payById(t.p)) return {kind:'pay', p:t.p, k:t.k||null, c:t.c||null};
    if(t.k) return {kind:(t.n?'inst':'contract'), k:t.k, n:+t.n||0, c:t.c||null};
    if(t.c) return {kind:'customer', c:t.c, sec:t.sec||''};
  }
  if(a && a.ref && APP.payById && APP.payById(a.ref)){
    var p=APP.payById(a.ref), o=(APP.payOwner?APP.payOwner(p):null)||{};
    return {kind:'pay', p:a.ref, k:o.k?o.k.id:null, c:o.c?o.c.id:null};
  }
  /* السطور القديمة محفوظة بالاسم بس: نربطها لو الاسم مطابق لعميل واحد */
  var dt=String((a&&a.detail)||'').trim();
  if(dt && APP.db.customers){
    var hit=APP.db.customers.filter(function(c){ return c.name && dt.indexOf(c.name)===0; });
    if(hit.length===1) return {kind:'customer', c:hit[0].id, sec:'', legacy:true};
  }
  return null;
};
APP.auditOpen=function(pos){
  var A=APP.db.audit||[], a=A[A.length-1-pos];
  if(!a) return;
  var t=APP.auditTarget(a);
  if(!t){ APP.toast('السطر ده مش مربوط بعقد أو عميل'); return; }
  t.act=a.action||'';
  if(!t.c && t.k){
    var k=APP.db.contracts.filter(function(x){ return x.id===t.k; })[0];
    if(k) t.c=k.customerId;
  }
  APP.closeOverlay();
  APP._focus=t;
  var dest=(t.kind==='pay')?'#/payments':(t.c?('#/customer/'+t.c):'#/payments');
  if(location.hash===dest){ if(APP.route) APP.route(); } else APP.go(dest);
  setTimeout(APP.applyFocus,140);
};
APP.applyFocus=function(){
  var t=APP._focus; if(!t) return;
  var el=null;
  if(t.kind==='pay') el=document.getElementById('pay-'+t.p);
  else if(t.kind==='inst'){
    var sch=document.getElementById('sch-'+t.k);
    if(sch){ sch.style.display='block'; el=sch.querySelector('.sched[data-n="'+t.n+'"]'); }
  }
  else if(t.kind==='contract') el=document.getElementById('kcard-'+t.k);
  else if(t.kind==='customer') el=document.getElementById(t.sec==='blk'?'blk-card':'cust-top');
  if(!el){
    t._tries=(t._tries||0)+1;
    if(t._tries<8){ setTimeout(APP.applyFocus,80); return; }
    APP._focus=null;
    APP.toast(t.legacy?'السطر القديم ده محفوظ بالاسم بس — فتحت ملف العميل':'مش لاقيت الحركة في الشاشة — يمكن اتشالت');
    return;
  }
  try{ el.scrollIntoView({block:'center'}); }catch(e){ try{ el.scrollIntoView(); }catch(e2){} }
  el.style.background='#E6F2EA'; el.style.boxShadow='inset 0 0 0 2px #1B6B3A'; el.style.borderRadius='10px';
  setTimeout(function(){ el.style.background=''; el.style.boxShadow=''; },2800);
  var kind=t.kind, kid=t.k, nn=t.n, legacy=t.legacy;
  APP._focus=null;
  if(legacy) APP.toast('السطر القديم ده محفوظ بالاسم بس — فتحت ملف العميل');
  if(kind==='inst' && !legacy && APP.editDue && /تاريخ السداد/.test(t.act||'')) setTimeout(function(){ APP.editDue(kid,nn); },240);
};

/* ================= promises ================= */
APP.promisesOf=function(cid){ return (APP.db.promises||[]).filter(function(p){ return p.customerId===cid; }); };
APP.openPromise=function(cid, kid){
  var c=APP.customerOf(cid);
  APP._pr={customerId:cid, contractId:kid||'', amount:0, date:APP.addDays(APP.today(),7), note:''};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>وعد سداد</h1></div><div class="scroll">'+
   '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(c?c.name:'')+'</div><div class="meta">وعد بمبلغ في تاريخ، والتطبيق ينبهك قبل الميعاد</div></div>'+
   '<div class="lbl2">المبلغ</div><div class="amount"><input id="pr-amount" type="number" inputmode="decimal" placeholder="0" oninput="APP._pr.amount=this.value"></div>'+
   '<div class="inp"><label>تاريخ الوعد</label><input type="date" value="'+APP._pr.date+'" onchange="APP._pr.date=this.value"></div>'+
   '<div class="inp"><label>ملاحظة</label><input class="name" placeholder="اختياري" oninput="APP._pr.note=this.value"></div>'+
   '<button class="btn" onclick="APP.savePromise()">حفظ الوعد</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.savePromise=function(){
  var p=APP._pr, amt=APP.round2(+p.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  if(!APP.db.promises) APP.db.promises=[];
  APP.db.promises.push({id:APP.uid('w'), customerId:p.customerId, contractId:p.contractId||'', amount:amt,
    date:p.date||APP.today(), note:p.note||'', status:'open', createdAt:new Date().toISOString()});
  APP.audit('وعد سداد', (APP.customerOf(p.customerId)||{}).name+' — '+APP.money(amt)+' في '+APP.fmtDate(p.date));
  APP.save(); APP.closeOverlay(); APP.toast('اتحفظ الوعد'); APP.pushDueList(); APP.route();
};
APP.promiseStatus=function(w){
  if(w.status!=='open') return w.status;
  if(w.date < APP.today()) return 'late';
  return 'open';
};
APP.closePromise=function(id, st){
  var w=(APP.db.promises||[]).filter(function(x){ return x.id===id; })[0]; if(!w) return;
  w.status=st; APP.audit('وعد سداد — '+(st==='kept'?'اتوفّى':'اتلغى'), (APP.customerOf(w.customerId)||{}).name||'');
  APP.save(); APP.toast('اتحدّث'); APP.route();
};
APP.promiseRowsFiltered=function(){
  var q=(APP._promQ||'').trim();
  var all=(APP.db.promises||[]).slice().sort(function(a,b){ return a.date<b.date?-1:1; });
  if(!q) return all;
  return all.filter(function(w){ var c=APP.customerOf(w.customerId)||{}; return APP.nameMatch(c.name||'', c.phone||'', q); });
};
APP.promiseListHtml=function(){
  var all=APP.promiseRowsFiltered();
  var q=(APP._promQ||'').trim();
  var open=all.filter(function(w){ return APP.promiseStatus(w)==='open'; });
  var late=all.filter(function(w){ return APP.promiseStatus(w)==='late'; });
  var done=all.filter(function(w){ return w.status==='kept'; }).slice(-15).reverse();
  function row(w){
    var c=APP.customerOf(w.customerId)||{name:''};
    var st=APP.promiseStatus(w), chip = st==='late'?'<span class="chip r">فات ميعاده</span>':(st==='kept'?'<span class="chip g">اتوفّى</span>':'<span class="chip n">مفتوح</span>');
    return '<div style="padding:10px 13px;border-bottom:1px solid #F1F4F1"><div style="display:flex;align-items:center;gap:8px">'+
      '<div class="av">'+APP.PERSON+'</div><div style="flex:1"><div class="nm">'+APP.esc(c.name)+'</div>'+
      '<div class="meta">'+APP.money(w.amount)+' · '+APP.fmtDate(w.date)+(w.note?' · '+APP.esc(w.note):'')+'</div></div>'+chip+'</div>'+
      (st==='open'||st==='late'?'<div style="display:flex;gap:6px;margin-top:7px"><button class="m" onclick="APP.closePromise(\''+w.id+'\',\'kept\')">اتوفّى</button><button class="m" onclick="APP.closePromise(\''+w.id+'\',\'cancelled\')">إلغاء</button><button class="m" onclick="APP.go(\'#/customer/'+w.customerId+'\')">الملف</button></div>':'')+
      '</div>';
  }
  var head=(q?'<div class="card" style="padding:9px 12px;margin-bottom:8px;background:#F3F8F4;border-color:#DCEBE0"><div style="font-size:11px;color:#3E4C43">نتيجة البحث: '+all.length+' وعد</div></div>':'');
  return head+
    '<div class="sectionhead"><h2>فات ميعاده</h2></div><div class="card">'+(late.length?late.map(row).join(''):'<div class="empty">مفيش</div>')+'</div>'+
    '<div class="sectionhead"><h2>مفتوح</h2></div><div class="card">'+(open.length?open.map(row).join(''):'<div class="empty">مفيش</div>')+'</div>'+
    '<div class="sectionhead"><h2>اتوفّى</h2></div><div class="card">'+(done.length?done.map(row).join(''):'<div class="empty">مفيش</div>')+'</div>';
};
APP.searchPromises=function(v){
  APP._promQ=v;
  var el=document.getElementById('prom-list');
  if(el) el.innerHTML=APP.promiseListHtml(); else APP.VIEWS.promises();
};
APP.VIEWS.promises=function(){
  var _pa=APP.promiseRowsFiltered();
  var h=APP.header({back:'APP.go(\'#/home\')', title:'الوعود', sub:_pa.filter(function(w){return APP.promiseStatus(w)==='open';}).length+' مفتوح · '+_pa.filter(function(w){return APP.promiseStatus(w)==='late';}).length+' فات ميعاده'});
  h+='<div class="scroll">';
  h+='<div class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="prom-q" placeholder="ابحث باسم العميل أو رقم التليفون" value="'+APP.esc(APP._promQ||'')+'" oninput="APP.searchPromises(this.value)"></div>';
  h+='<div id="prom-list">'+APP.promiseListHtml()+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
/* كارت الوعود جوه ملف العميل */
APP.promiseCardHtml=function(cid){
  var list=APP.promisesOf(cid).slice().sort(function(a,b){ return a.date<b.date?-1:1; });
  var live=list.filter(function(w){ return w.status==='open'; });
  var h='<div class="sectionhead"><h2>وعود السداد'+(live.length?(' · '+live.length):'')+'</h2></div>';
  h+='<div class="card" style="padding:6px 0">';
  if(!list.length){
    h+='<div class="empty" style="padding:12px">مفيش وعود مسجلة</div>';
  }else{
    h+=list.slice(0,6).map(function(w){
      var st=APP.promiseStatus(w);
      var chip = st==='late'?'<span class="chip r">فات ميعاده</span>':(st==='kept'?'<span class="chip g">اتوفّى</span>':(st==='cancelled'?'<span class="chip n">ملغي</span>':'<span class="chip n">مفتوح</span>'));
      return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1"><div style="display:flex;align-items:center;gap:8px">'+
        '<div style="flex:1"><div class="nm" style="font-size:12.5px">'+APP.money(w.amount)+' · '+APP.fmtDate(w.date)+'</div>'+
        '<div class="meta">'+(w.note?APP.esc(w.note):'من غير ملاحظة')+'</div></div>'+chip+'</div>'+
        ((st==='open'||st==='late')?('<div style="display:flex;gap:6px;margin-top:7px">'+
          '<button class="m" onclick="APP.closePromise(\''+w.id+'\',\'kept\')">اتوفّى</button>'+
          '<button class="m" onclick="APP.closePromise(\''+w.id+'\',\'cancelled\')">إلغاء</button></div>'):'')+
        '</div>';
    }).join('');
    if(list.length>6) h+='<div style="font-size:10.5px;color:#8A968D;padding:8px 13px">وباقي '+(list.length-6)+' وعد — في شاشة الوعود</div>';
  }
  h+='<div style="display:flex;gap:6px;padding:9px 13px">'+
     '<button class="m" style="flex:1" onclick="APP.openPromise(\''+cid+'\')">وعد سداد جديد</button>'+
     '<button class="m" style="flex:1" onclick="APP.go(\'#/promises\')">كل الوعود</button></div>';
  h+='</div>';
  return h;
};

/* auto-keep promises when a payment covers them */
APP.settlePromises=function(kid, amountPaid){
  var changed=false;
  (APP.db.promises||[]).forEach(function(w){
    if(w.status!=='open' || w.contractId!==kid) return;
    if(amountPaid>=w.amount){ w.status='kept'; changed=true; }
  });
  if(changed) APP.audit('وعد سداد — اتوفّى تلقائي', APP.money(amountPaid));
};

/* ================= contract state with reschedule / discount / cancel ================= */
APP.contractStateBase=APP.contractState;
function statusOf(it, today, grace){
  if((+it.paid||0)+(+it.disc||0) >= it.amount-0.005) return 'paid';
  var late=APP.lateDaysOf(it.due, today);
  it.lateDays=late;
  if(late>0) return 'overdue';
  if(it.due === today) return 'due';
  if(it.paid>0) return 'partial';
  return 'next';
}
function allocSeq(sch, paid){
  var cum=0;
  sch.forEach(function(it){
    cum=APP.round2(cum+it.amount);
    it.paid=APP.round2(Math.max(0, Math.min(it.amount, paid-(cum-it.amount))));
  });
}
function allocTail(sch, disc){
  var left=disc;
  for(var i=sch.length-1;i>=0 && left>0.005;i--){
    var room=APP.round2(sch[i].amount-sch[i].paid);
    var use=Math.min(room,left);
    sch[i].paid=APP.round2(sch[i].paid+use); left=APP.round2(left-use);
  }
}
APP.discountTotal=function(k){ return APP.round2((k.discounts||[]).reduce(function(a,d){ return a+(+d.amount||0); },0)); };
APP.rescheduleOf=function(k){ var r=(k.reschedules||[]); return r.length? r[r.length-1] : null; };
/* دفعات الشريحة الحالية (اللي بعد إعادة الجدولة) واحدة واحدة بالتاريخ — أي فرق بيتظبط على آخرها */
APP.segPays=function(k, r, paidForSeg){
  var out=[], sum=0;
  APP.paymentsOf(k.id).forEach(function(p){
    if(String(p.date||'') < String((r&&r.date)||'')) return;
    out.push({amount:APP.round2(+p.amount||0), date:p.date||'', id:p.id});
    sum=APP.round2(sum+(+p.amount||0));
  });
  var diff=APP.round2((+paidForSeg||0)-sum);
  if(diff>0.005) out.push({amount:diff, date:(r&&r.date)||APP.today()});
  else if(diff<-0.005){
    var rem=APP.round2(-diff);
    for(var i=out.length-1;i>=0 && rem>0.005;i--){
      var cut=Math.min(rem, out[i].amount);
      out[i].amount=APP.round2(out[i].amount-cut); rem=APP.round2(rem-cut);
    }
  }
  return out.filter(function(x){ return x.amount>0.005; });
};
APP.applyPostpones=function(k, sch){
  var list=(k.postpones||[]);
  if(!list.length) return sch;
  sch.forEach(function(it){
    var last=null;
    list.forEach(function(p){ if(+p.n===+it.n) last=p; });
    if(last) it.due=last.to;
  });
  return sch;
};
APP.scheduleAfter=function(k){
  var r=APP.rescheduleOf(k);
  if(!r) return APP.applyPostpones(k, APP.schedule(k));
  var out=[], n=+r.months||1, tot=+r.base||0;
  var _m=(k&&k.roundMode)||'pound';
  /* القسط بيتقرب لفوق لأقرب ١٠، والقسط الأخير بياخد الفرق — عشان مجموع الجدول = المتبقي بالظبط
     من غير ما التقريب يزوّد مديونية العميل */
  var per=APP.roundUp10(APP.installmentBase(tot, n, _m));
  var lastAmt=APP.round2(tot-per*(n-1));
  if(lastAmt<=0.005){ per=APP.installmentBase(tot, n, _m); lastAmt=APP.round2(tot-per*(n-1)); }
  for(var i=1;i<=n;i++){
    out.push({n:i, due:APP.addMonths(r.firstDue, i-1), amount:(i===n? lastAmt : per), fixed:true, paid:0, status:'next'});
  }
  /* أقساط اتعدلت بعد إعادة الجدولة نفسها — محفوظة على سجل الإعادة (r.amts).
     أقساط العقد الأصلي (instAmts) مالهاش علاقة بالجدول الجديد ومش بتتحكم فيه. */
  var _amts=(r&&r.amts)||null;
  if(_amts){
    out.forEach(function(it){
      var v=_amts[it.n];
      if(v!==undefined && v!==null && v!==''){ it.amount=APP.round2(+v||0); it.fixed=true; }
    });
  }
  return APP.applyPostpones(k, out);
};
APP.contractState=function(k){
  var disc=APP.discountTotal(k);
  if(k.cancelled){
    var paidC=APP.paidOf(k.id);
    /* الإجمالي بيرجع رقم صريح (مش undefined) عشان مجاميع الشاشات ما تبقاش NaN */
    return {sch:[], paid:paidC, balance:0, credit:0, overdue:0, overdueAmt:0, dueToday:0, dueTodayAmt:0,
            next:null, remaining:0, progress:100, closed:true, roundDisc:0, discount:disc,
            total:APP.round2((+k.total||0)+(+k.adjTotal||0)), baseTotal:APP.round2((+k.total||0)+(+k.adjTotal||0)),
            schedTotal:0, settled:paidC,
            writtenOff:APP.round2(Math.max(0,(+k.total||0)-paidC-disc-(+k.cancelled.settled||0)))};
  }
  if(!disc && !APP.rescheduleOf(k) && !(k.postpones&&k.postpones.length)) return APP.contractStateBase(k);
  var today=APP.today();
  var paid=APP.paidOf(k.id);
  var sch=APP.scheduleAfter(k);
  var adj=APP.round2(+k.adjTotal||0);
  if(adj) sch=APP.applyAdj(sch, adj);
  var r=APP.rescheduleOf(k);
  var paidForSeg = r ? APP.round2(Math.max(0, paid+disc-(+r.paidAt||0))) : paid;
  /* الدفعات بتتوزّع دفعة دفعة بالتاريخ — مش مبلغ واحد مدموج، عشان مفيش قسط يبان متأخر وهو مدفوع */
  var _al = r ? APP.allocPaySlices(sch, APP.segPays(k, r, paidForSeg)) : APP.allocPaySlices(sch, APP.paymentsOf(k.id));
  var prepaid = _al.prepaid, advCut = APP.round2(_al.advCut||0), advCredit = APP.round2(_al.advCredit||0);
  if(!r && disc) allocTail(sch, disc);
  sch=APP.roundUnpaid(sch);
  var overdue=0, overdueAmt=0, dueToday=0, dueTodayAmt=0, next=null, remaining=0, graceCnt=0, graceAmt=0, maxLate=0;
  var graceDays=APP.graceDaysOf(k);
  sch.forEach(function(it){
    it.status=statusOf(it,today,graceDays);
    if(it.status==='overdue'){ overdue++; overdueAmt=APP.round2(overdueAmt+it.amount-it.paid); if((+it.lateDays||0)>maxLate) maxLate=+it.lateDays; }
    if(it.status==='grace'){ graceCnt++; graceAmt=APP.round2(graceAmt+it.amount-it.paid); }
    if(it.status==='due'){ dueToday++; dueTodayAmt=APP.round2(dueTodayAmt+it.amount-it.paid); }
    if(it.status!=='paid' && !next) next=it;
    remaining=APP.round2(remaining+it.amount-it.paid-(+it.disc||0));
  });
  var roundDisc=sch.reduce(function(a,it){ return APP.round2(a+(+it.disc||0)); },0);
  var schedTotal = APP.round2(APP.schTotal(sch)+advCut);
  /* الإجمالي المعروض = الإجمالي المخزّن + التعديل (زي التقفيل) — والجدول بيحمل المتبقي بس.
     كده العقد المعاد جدولته بيوري إجماليه الأصلي والمدفوع كله، والرصيد بيتحسب من جدوله. */
  var total = r ? APP.round2((+k.total||0)+adj)
                : (sch.length ? schedTotal : APP.round2((+k.total||0)+adj));
  var settled = r ? paidForSeg : APP.round2(paid+disc);
  var bal = r ? APP.round2(schedTotal-settled-roundDisc) : APP.round2(total-settled-roundDisc);
  return {sch:sch, paid:paid, settled:settled, prepaid:prepaid, advCut:advCut, advCredit:advCredit, adjTotal:adj, roundDisc:roundDisc, discount:APP.round2(disc+roundDisc), total:total, schedTotal:schedTotal, baseTotal:APP.round2((+k.total||0)+adj), balance:bal<0?0:bal, credit:bal<0?APP.round2(-bal):0,
          overdue:overdue, overdueAmt:overdueAmt, dueToday:dueToday, dueTodayAmt:dueTodayAmt,
          grace:graceCnt, graceAmt:graceAmt, graceDays:graceDays, maxLate:maxLate,
          next:next, remaining:remaining, progress:(total? Math.min(100, Math.round(settled/total*100)) : 0)};
};

/* إجمالي العقد اللي الكارت بيعرضه (محرك الكارت) — مش الرقم المخزّن k.total.
   بيستخدم في كشف الحساب والطباعة عشان الأرقام تبقى واحدة في كل الشاشات. */
APP.cardTotal=function(k, ks){
  ks=ks||APP.contractState(k);
  return (ks && ks.total!=null) ? ks.total : APP.round2((+k.total||0)+(+k.adjTotal||0));
};

/* ---- reschedule / cancel / discount UI ---- */
/* حارس القفل: أي تعديل على عقد في سنة مقفولة ممنوع — السنة المقفولة للقراءة بس.
   بيبص على سنة العقد (تاريخ التسجيل) وعلى أي تاريخ الحركة هيكتبه. */
APP.lockedGuard=function(k, dates){
  if(!k) return true;
  var ys=[APP.yearOfContract(k)];
  (dates||[]).forEach(function(d){ if(d) ys.push(APP.yearOf(d)); });
  for(var i=0;i<ys.length;i++){
    if(APP.isYearLocked && APP.isYearLocked(ys[i])){
      APP.toast('سنة '+ys[i]+' مقفولة — العقد للقراءة بس');
      return false;
    }
  }
  return true;
};
APP.openReschedule=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var ks=APP.contractState(k), bal=ks.balance;
  APP._rs={kid:kid, months:Math.max(1,+k.months||6), firstDue:APP.addMonths(APP.today(),1), base:bal};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إعادة جدولة</h1></div><div class="scroll">'+
   '<div class="card" style="padding:12px 13px"><div class="tt"><span>المتبقي الحالي</span><b>'+APP.money(bal)+'</b></div>'+
   '<div class="tt"><span>المتأخر</span><b style="color:#B3261E">'+APP.money(ks.overdueAmt)+'</b></div>'+
   '<div style="font-size:10.5px;color:#8A968D;margin-top:6px">المديونية نفسها مش بتزيد. المتأخر بيتوزع من جديد على الشهور اللي هتختارها.</div></div>'+
   '<div class="lbl2">عدد الشهور الجديد</div><div class="methods">'+[3,6,9,12,18,24].map(function(m){ return '<button class="m '+((+k.months||0)===m?'on':'')+'" onclick="APP.rsMonths('+m+',this)">'+m+'</button>'; }).join('')+'</div>'+
   '<div class="inp" style="margin-top:10px"><label>أول قسط جديد</label><input type="date" value="'+APP._rs.firstDue+'" onchange="APP._rs.firstDue=this.value"></div>'+
   '<div class="card" style="padding:11px 13px"><div class="tt"><span>القسط الجديد</span><b id="rs-prev">'+APP.money(APP.round2(bal/Math.max(1,+k.months||6)))+'</b></div></div>'+
   '<button class="btn" onclick="APP.rsConfirm()">مراجعة وتأكيد إعادة الجدولة</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.rsMonths=function(m,btn){
  APP._rs.months=m;
  Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on';
  var el=document.getElementById('rs-prev'); if(el) el.textContent=APP.money(APP.round2(APP._rs.base/m));
};
/* ---------- معاينة إعادة الجدولة: قبل/بعد + الفرق + المدفوع بيتحسب إزاي ----------
   الجدول الجديد بيتبني على المتبقي وقت الجدولة، فالإجمالي بعد الجدولة = المتبقي،
   والمدفوع اللي قبله بيتخصم من الجدول القديم. الشاشة دي بتوري الفرق قبل أي حفظ. */
APP.rsPreview=function(k, months, firstDue){
  var now=APP.contractState(k);
  var clone=JSON.parse(JSON.stringify(k));
  var paidAt=APP.round2(now.paid+APP.discountTotal(k));
  clone.reschedules=(clone.reschedules||[]).concat([{date:APP.today(), months:+months||1, firstDue:firstDue, base:APP.round2(now.balance), paidAt:paidAt}]);
  var after=APP.contractState(clone);
  var diff=APP.round2(after.total-now.total);
  /* «over» = مدفوع زيادة قبل الجدولة (رصيد لصالح العميل) — دي الحالة اللي لازم توقف صاحبه.
     أما مدفوع أكبر من إجمالي الجدول الجديد فده طبيعي: الجدول الجديد على المتبقي بس. */
  var over=APP.round2(now.credit||0);
  var paidOverNew=APP.round2(now.paid-after.total);
  return {before:now, after:after, diff:diff, months:+months||1, firstDue:firstDue,
          paid:now.paid, paidAt:paidAt, base:APP.round2(now.balance),
          over: over>0.005?over:0,
          paidOverNew: paidOverNew>0.005?paidOverNew:0,
          per:(+months? APP.round2(after.total/(+months||1)) : 0)};
};
APP.baRow=function(label, val, color){
  return '<div class="tt"><span>'+label+'</span><b'+(color? ' style="color:'+color+'"':'')+'>'+val+'</b></div>';
};
APP.rsConfirm=function(){
  var r=APP._rs, k=APP.db.contracts.filter(function(x){ return x.id===r.kid; })[0]; if(!k||!r) return;
  if(k.cancelled){ APP.toast('العقد ملغي'); return; }
  if(!APP.lockedGuard(k, [r.firstDue, APP.today()])) return;
  var now=APP.contractState(k);
  if(now.balance<=0.005){
    APP.toast(now.credit>0.005
      ? ('العقد مدفوع زيادة '+APP.money(now.credit)+' عن إجماليه — راجع الدفعات أو الإجمالي قبل الجدولة')
      : 'العقد مسدد — مفيش متبقي يتعاد جدولته');
    return;
  }
  var pv=APP.rsPreview(k, r.months, r.firstDue);
  var c=APP.customerOf(k.customerId)||{name:''};
  var up=pv.diff>0.005, dn=pv.diff<-0.005;
  var dh= up? ('زيادة '+APP.money(pv.diff)) : (dn? ('نقص '+APP.money(Math.abs(pv.diff))) : 'مفيش فرق');
  var dcol= up? '#B3261E' : (dn? '#8A6D00' : '#1B6B3A');
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay();APP.openReschedule(\''+APP.esc(k.id)+'\')">'+APP.BACK+'</button><h1>مراجعة إعادة الجدولة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
      '<div class="meta">'+APP.esc(k.item||'عقد')+' · '+APP.fmtDate(APP.regDateOf(k))+'</div></div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm" style="margin-bottom:6px">الإجمالي</div>'+
      APP.baRow('قبل', APP.money(pv.before.total))+
      APP.baRow('بعد', APP.money(pv.after.total), '#1B6B3A')+
      APP.baRow('الفرق', dh, dcol)+
      '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.8">الإجمالي بعد إعادة الجدولة = المتبقي وقت الجدولة ('+APP.money(pv.base)+') على '+pv.months+' قسط. الإجمالي القديم ('+APP.money(pv.before.total)+') اتقفل، واللي اتدفع منه ('+APP.money(pv.paid)+') متخصوم خلاص.</div></div>'+
    '<div class="card" style="padding:12px 13px"><div class="nm" style="margin-bottom:6px">المدفوع في الجدول الجديد</div>'+
      APP.baRow('المدفوع كله', APP.money(pv.paid))+
      APP.baRow('المدفوع على الجدول الجديد', APP.money(pv.after.settled||0))+
      APP.baRow('القسط الجديد', APP.money(pv.per))+
      APP.baRow('أول قسط', APP.fmtDate(pv.firstDue))+
      APP.baRow('الرصيد بعد', APP.money(pv.after.balance))+
      '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.8">المدفوع اللي قبل الجدولة بيتحسب على الجدول القديم، والجدول الجديد بيمشي على اللي لسه عليه. مفيش دفعة بتتكرر ومفيش مبلغ بيضيع — الأرقام دي بتتحسب من نفس الدفعات المسجلة.</div></div>'+
    '<div class="card" style="padding:12px 13px;border:1px solid #E7ECE8"><div class="nm" style="margin-bottom:6px">الكارت هيعرض بعد الحفظ</div>'+
      APP.baRow('إجمالي العقد', APP.money(pv.after.total))+
      APP.baRow('المدفوع', APP.money(pv.paid))+
      APP.baRow('المتبقي', APP.money(pv.after.balance), '#1B6B3A')+
      (pv.paidOverNew? '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.8">المدفوع ('+APP.money(pv.paid)+') أكبر من إجمالي الجدول الجديد بـ '+APP.money(pv.paidOverNew)+'. ده مش زيادة على العميل: '+APP.money(pv.paid)+' اتدفعوا قبل الجدولة على الجدول القديم، والجدول الجديد على المتبقي بس.</div>' : '')+
      '</div>'+
    (pv.over? '<div class="card" style="padding:12px 13px;border:1px solid #F3C6C2;background:#FDF3F2"><div class="nm" style="color:#B3261E">تنبيه: العقد مدفوع زيادة '+APP.money(pv.over)+' عن إجماليه</div>'+
      '<div style="font-size:11px;color:#8A4B45;margin-top:6px;line-height:1.8">فيه دفعات أكبر من قيمة العقد. إعادة الجدولة هتغطي الزيادة دي، فراجع الدفعات أو الإجمالي الأول.</div></div>' : '')+
    '<button class="btn" onclick="APP.rsApply()">أكد إعادة الجدولة</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.openReschedule(\''+APP.esc(k.id)+'\')">رجوع</button>'+
    '<div style="height:14px"></div></div></div>';
  document.body.appendChild(d);
};
APP.saveReschedule=function(){ APP.rsConfirm(); };
APP.rsApply=function(){
  var r=APP._rs, k=APP.db.contracts.filter(function(x){ return x.id===r.kid; })[0]; if(!k) return;
  if(!APP.lockedGuard(k, [r.firstDue, APP.today()])) return;
  /* المتبقي بيتحسب لحظة الحفظ مش لحظة فتح الشاشة — لو اتسجلت دفعة في النص الأرقام تتظبط */
  var now=APP.contractState(k);
  if(now.balance<=0.005){ APP.toast('مفيش متبقي يتعاد جدولته'); return; }
  r.base=APP.round2(now.balance);
  var pv=APP.rsPreview(k, r.months, r.firstDue);
  if(!k.reschedules) k.reschedules=[];
  /* الجدول الجديد بيتولد من المتبقي — خريطة تعديلات الأقساط بتبدأ فاضية على سجل الإعادة */
  r.amts={};
  var paid=APP.round2(APP.paidOf(k.id)+APP.discountTotal(k));
  k.reschedules.push({date:APP.today(), months:r.months, firstDue:r.firstDue, base:APP.round2(r.base), paidAt:paid});
  APP.audit('إعادة جدولة عقد', (APP.customerOf(k.customerId)||{}).name+' — '+APP.money(pv.base)+' على '+r.months+' شهر'+
    ' · الإجمالي '+APP.money(pv.before.total)+' ← '+APP.money(pv.after.total)+' ('+(pv.diff>0.005?'زيادة '+APP.money(pv.diff):(pv.diff<-0.005?'نقص '+APP.money(Math.abs(pv.diff)):'مفيش فرق'))+')'+
    ' · المدفوع '+APP.money(pv.paid)+' منه على الجدول الجديد '+APP.money(pv.after.settled||0)+
    (pv.over? ' · تحذير: العقد كان مدفوع زيادة '+APP.money(pv.over)+' عن إجماليه قبل الجدولة':'')+
    (pv.paidOverNew? ' · المدفوع الكلي '+APP.money(pv.paid)+' أكبر من إجمالي الجدول الجديد بـ '+APP.money(pv.paidOverNew):''), null, {k:k.id, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast('اتعملت إعادة الجدولة'); APP.pushDueList(); APP.route();
};
APP.openCancel=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var ks=APP.contractState(k);
  APP._cn={kid:kid, reason:'', returned:false, deviceValue:0, settled:0};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إلغاء العقد</h1></div><div class="scroll">'+
   '<div class="card" style="padding:12px 13px"><div class="tt"><span>المتبقي</span><b>'+APP.money(ks.balance)+'</b></div>'+
   '<div style="font-size:10.5px;color:#8A968D;margin-top:6px">المتبقي هيتشطب ويتسجل كإلغاء. الربح اللي اتقبض فعلاً مش بيتغير.</div></div>'+
   '<div class="inp"><label>السبب</label><input class="name" placeholder="مثال: رجع الجهاز / تعثر" oninput="APP._cn.reason=this.value"></div>'+
   '<div class="card" style="padding:11px 13px"><div style="display:flex;align-items:center;gap:10px"><div style="flex:1"><div class="nm">الجهاز رجع</div></div>'+
     '<button class="switch" id="cn-ret" onclick="APP.cnReturn()"></button></div>'+
     '<div class="inp" style="margin-top:8px"><label>قيمة الجهاز المرتجع</label><input type="number" id="cn-dev" value="0" oninput="APP._cn.deviceValue=this.value"></div></div>'+
   '<div class="inp"><label>مبلغ تسوية اتدفع الآن</label><input type="number" value="0" oninput="APP._cn.settled=this.value"></div>'+
   '<button class="btn" onclick="APP.saveCancel()">تأكيد الإلغاء</button><button class="btn ghost" onclick="APP.closeOverlay()">رجوع</button></div></div>';
  document.body.appendChild(d);
};
APP.cnReturn=function(){
  APP._cn.returned=!APP._cn.returned;
  var b=document.getElementById('cn-ret'); if(b) b.className='switch '+(APP._cn.returned?'on':'');
};
APP.saveCancel=function(){
  var c=APP._cn, k=APP.db.contracts.filter(function(x){ return x.id===c.kid; })[0]; if(!k) return;
  if(!APP.lockedGuard(k, [APP.today()])) return;
  var ks=APP.contractState(k);
  k.cancelled={date:APP.today(), reason:c.reason||'', returned:!!c.returned,
    deviceValue:APP.round2(+c.deviceValue||0), settled:APP.round2(+c.settled||0),
    writtenOff:APP.round2(Math.max(0, ks.balance-(+c.settled||0)))};
  APP.audit('إلغاء عقد', (APP.customerOf(k.customerId)||{}).name+' — شطب '+APP.money(k.cancelled.writtenOff)+(c.reason?' · '+c.reason:''), null, {k:k.id, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast('اتلغى العقد'); APP.pushDueList(); APP.route();
};
APP.openDiscount=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var ks=APP.contractState(k);
  APP._ds={kid:kid, amount:0, reason:'', type:'إعفاء'};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إعفاء / تسوية</h1></div><div class="scroll">'+
   '<div class="card" style="padding:12px 13px"><div class="tt"><span>المتبقي</span><b>'+APP.money(ks.balance)+'</b></div>'+
   '<div style="font-size:10.5px;color:#8A968D;margin-top:6px">بيتخصم من آخر الأقساط. الدفعات المسجلة مبتتلمسش.</div></div>'+
   '<div class="lbl2">النوع</div><div class="methods">'+['إعفاء','تسوية','خصم'].map(function(t,i){ return '<button class="m '+(i===0?'on':'')+'" onclick="APP.dsType(\''+t+'\',this)">'+t+'</button>'; }).join('')+'</div>'+
   '<div class="lbl2">المبلغ</div><div class="amount"><input type="number" inputmode="decimal" placeholder="0" oninput="APP._ds.amount=this.value"></div>'+
   '<div class="inp"><label>السبب</label><input class="name" placeholder="مثال: تعثر / اتفاق" oninput="APP._ds.reason=this.value"></div>'+
   '<button class="btn" onclick="APP.saveDiscount()">تأكيد</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.dsType=function(t,btn){ APP._ds.type=t; Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on'; };
/* معاينة الإعفاء/التسوية: نفس منطق إعادة الجدولة — قبل/بعد + الفرق + المدفوع */
APP.dsPreview=function(k, amt){
  var now=APP.contractState(k);
  var clone=JSON.parse(JSON.stringify(k));
  clone.discounts=(clone.discounts||[]).concat([{id:'preview', date:APP.today(), amount:APP.round2(+amt||0), reason:'', type:'preview'}]);
  var after=APP.contractState(clone);
  return {before:now, after:after, diff:APP.round2(after.total-now.total), paid:now.paid};
};
APP.saveDiscount=function(){
  var s=APP._ds, k=APP.db.contracts.filter(function(x){ return x.id===s.kid; })[0]; if(!k) return;
  if(!APP.lockedGuard(k, [APP.today()])) return;
  var amt=APP.round2(+s.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  var pv=APP.dsPreview(k, amt);
  if(amt>pv.before.balance+0.005){ APP.toast('المبلغ أكبر من المتبقي ('+APP.money(pv.before.balance)+')'); return; }
  var c=APP.customerOf(k.customerId)||{name:''};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay();APP.openDiscount(\''+APP.esc(k.id)+'\')">'+APP.BACK+'</button><h1>مراجعة '+(APP.esc(s.type||'إعفاء'))+'</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div><div class="meta">'+APP.esc(k.item||'عقد')+'</div></div>'+
    '<div class="card" style="padding:12px 13px">'+
      APP.baRow('الإجمالي قبل', APP.money(pv.before.total))+
      APP.baRow('الإجمالي بعد', APP.money(pv.after.total), '#1B6B3A')+
      APP.baRow('الفرق', (pv.diff<-0.005? ('نقص '+APP.money(Math.abs(pv.diff))) : 'مفيش فرق'), '#8A6D00')+
      APP.baRow('المتبقي قبل', APP.money(pv.before.balance))+
      APP.baRow('المتبقي بعد', APP.money(pv.after.balance))+
      '<div style="font-size:10.5px;color:#8A968D;margin-top:7px;line-height:1.8">'+APP.money(amt)+' بتتخصم من آخر الأقساط. الدفعات المسجلة ('+APP.money(pv.paid)+') مبتتلمسش — النقص في الإجمالي بس.</div></div>'+
    '<button class="btn" onclick="APP.dsApply()">أكد</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay();APP.openDiscount(\''+APP.esc(k.id)+'\')">رجوع</button>'+
    '<div style="height:14px"></div></div></div>';
  document.body.appendChild(d);
};
APP.dsApply=function(){
  var s=APP._ds, k=APP.db.contracts.filter(function(x){ return x.id===s.kid; })[0]; if(!k) return;
  if(!APP.lockedGuard(k, [APP.today()])) return;
  var amt=APP.round2(+s.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  var pv=APP.dsPreview(k, amt);
  if(!k.discounts) k.discounts=[];
  k.discounts.push({id:APP.uid('d'), date:APP.today(), amount:amt, reason:s.reason||'', type:s.type});
  APP.audit(s.type+' على مديونية', (APP.customerOf(k.customerId)||{}).name+' — '+APP.money(amt)+(s.reason?' · '+s.reason:'')+
    ' · الإجمالي '+APP.money(pv.before.total)+' ← '+APP.money(pv.after.total)+' · المتبقي '+APP.money(pv.before.balance)+' ← '+APP.money(pv.after.balance), null, {k:k.id, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast('اتسجلت'); APP.pushDueList(); APP.route();
};

/* ================= phones ================= */
APP.normPhone=function(v){
  var s=String(v||'').replace(/[^0-9+]/g,'');
  if(!s) return '';
  if(s.indexOf('+20')===0) return s;
  if(s.indexOf('0020')===0) return '+20'+s.slice(4);
  if(s.charAt(0)==='0') return '+20'+s.slice(1);
  if(s.indexOf('20')===0 && s.length>=11) return '+'+s;
  return s;
};
APP.phoneRows=function(){
  return APP.db.customers.filter(function(c){ return !(c.phone||'').trim(); });
};
APP.phoneListHtml=function(){
  var rows=APP.lsFilter('ph', APP.phoneRows(), function(c,q){ return APP.nameMatch(c.name||'', c.phone||'', q); });
  var q=APP.lsGet('ph').trim();
  var head=APP.lsNote('ph', rows.length, 'عميل');
  if(!rows.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش عميل مطابق للبحث':'كل العملاء عندهم أرقام')+'</div></div>';
  return head+rows.map(function(c){
    return '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(c.name)+'</div>'+
      '<div style="display:flex;gap:6px;margin-top:8px;align-items:center">'+
      '<input class="ph-inp" data-cid="'+c.id+'" type="tel" inputmode="tel" placeholder="01xxxxxxxxx" value="'+APP.esc(c.phone||'')+'" style="flex:1;border:1px solid #E7ECE8;border-radius:10px;padding:9px 11px;font-family:inherit;font-size:13px">'+
      '<button class="m" onclick="APP.pickContact(\''+c.id+'\')">جهات الاتصال</button>'+
      '<button class="m" onclick="APP.savePhone(\''+c.id+'\',this)">حفظ</button></div></div>';
  }).join('');
};
APP.lsHtml('ph', APP.phoneListHtml);
APP.VIEWS.phones=function(){
  var miss=APP.phoneRows();
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'أرقام ناقصة', sub:miss.length+' عميل من غير رقم'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:11px 13px"><div style="font-size:11.5px;color:#3E4C43;line-height:1.7">اكتب الرقم بالصيغة اللي تعرفها (0100… أو +20100…)، والتطبيق يوحّده لوحده. أو اختار من جهات الاتصال.</div></div>';
  h+=APP.lsBox('ph','ابحث باسم العميل');
  h+='<div id="ph-list">'+APP.phoneListHtml()+'</div>';
  h+='<button class="btn" onclick="APP.importPhonesCsv()">استيراد أرقام من ملف</button>';
  h+='<button class="btn ghost" onclick="APP.exportPhonesCsv()">تصدير ملف أرقام فاضي</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.savePhone=function(cid, btn){
  var inp=document.querySelector('.ph-inp[data-cid="'+cid+'"]'); if(!inp) return;
  var c=APP.customerOf(cid); if(!c) return;
  var v=APP.normPhone(inp.value);
  c.phone=v; APP.audit('رقم تليفون', c.name+' — '+v);
  APP.save(); APP.toast('اتحفظ'); APP.VIEWS.phones();
};
APP.pickContact=function(cid){
  if(window.A && A.pickContact) A.pickContact(cid);
  else APP.toast('اختيار جهات الاتصال على الأندرويد بس');
};
APP.onContact=function(cid, name, phone){
  var c=APP.customerOf(cid); if(!c) return;
  var v=APP.normPhone(phone);
  if(!v) return;
  c.phone=v; APP.audit('رقم تليفون من جهات الاتصال', c.name+' — '+v+(name?' ('+name+')':''));
  APP.save(); APP.toast('اتحفظ '+v); APP.VIEWS.phones();
};
APP.exportPhonesCsv=function(){
  var rows=[['الاسم','الرقم']].concat(APP.db.customers.map(function(c){ return [c.name, c.phone||'']; }));
  var csv='\ufeff'+rows.map(function(r){ return r.map(function(x){ return '"'+String(x).replace(/"/g,'""')+'"'; }).join(','); }).join('\r\n');
  APP.saveFile('Taysir-أرقام-'+APP.today()+'.csv', btoa(unescape(encodeURIComponent(csv))), 'text/csv');
};
APP.importPhonesCsv=function(){
  var inp=document.createElement('input'); inp.type='file'; inp.accept='.csv,text/csv,text/plain';
  inp.onchange=function(){
    var f=inp.files[0]; if(!f) return;
    var rd=new FileReader();
    rd.onload=function(){
      var txt=String(rd.result||'').replace(/^\ufeff/,'');
      var lines=txt.split(/\r?\n/).filter(function(l){ return l.trim(); });
      var map={}, applied=0, missing=[];
      APP.db.customers.forEach(function(c){ map[c.name.trim()]=c; });
      lines.forEach(function(l,i){
        var m=l.match(/^\s*"([^"]*)"\s*,\s*"?([^",]*)"?\s*$/);
        var name, phone;
        if(m){ name=m[1]; phone=m[2]; }
        else { var p=l.split(','); if(p.length<2) return; name=p[0]; phone=p[1]; }
        name=String(name||'').trim(); phone=APP.normPhone(phone);
        if(!name || !phone || name==='الاسم') return;
        var c=map[name];
        if(c){ c.phone=phone; applied++; } else missing.push(name);
      });
      APP.audit('استيراد أرقام', applied+' رقم اتحدّث');
      APP.save(); APP.toast('اتحدّث '+applied+' رقم'+(missing.length?' · '+missing.length+' اسم مش مطابق':''));
      APP.VIEWS.phones();
    };
    rd.readAsText(f,'utf-8');
  };
  inp.click();
};

APP.openPostpone=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var ks=APP.contractState(k);
  var rows=ks.sch.filter(function(it){ return it.status!=='paid'; });
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تأجيل قسط</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div style="font-size:11.5px;line-height:1.7;color:#3E4C43">اختار القسط اللي عايز تأجله، وحدد التاريخ الجديد. المديونية الكلية مش بتزيد وباقي الأقساط مش بتتأثر.</div></div>'+
    '<div class="card">'+rows.map(function(it){
      var dd=it.due<APP.today()?'<span class="chip r">متأخر</span>':'';
      return '<div style="padding:10px 13px;border-bottom:1px solid #F1F4F1"><div style="display:flex;align-items:center;gap:8px">'+
        '<div style="flex:1"><div class="nm">قسط '+it.n+' — '+APP.money(it.amount)+'</div><div class="meta">'+APP.fmtDate(it.due)+'</div></div>'+dd+
        '</div><div style="display:flex;gap:6px;margin-top:7px"><input type="date" class="pp-date" data-n="'+it.n+'" value="'+APP.addMonths(it.due,1)+'" style="flex:1;border:1px solid #E7ECE8;border-radius:10px;padding:8px 10px;font-family:inherit;font-size:12.5px">'+
        '<button class="m" onclick="APP.savePostpone(\''+kid+'\',this)">تأجيل</button></div></div>';
    }).join('')+'</div>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إغلاق</button></div></div>';
  document.body.appendChild(ov);
};
APP.savePostpone=function(kid, btn){
  var inp=btn.parentNode.querySelector('.pp-date'); if(!inp) return;
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var n=+inp.getAttribute('data-n'), to=inp.value;
  if(!to){ APP.toast('اختار التاريخ'); return; }
  if(!APP.lockedGuard(k, [to, APP.today()])) return;
  var ks=APP.contractState(k), it=null;
  ks.sch.forEach(function(x){ if(+x.n===n) it=x; });
  if(!it) return;
  if(!k.postpones) k.postpones=[];
  k.postpones.push({n:n, from:it.due, to:to, date:APP.today()});
  var c=APP.customerOf(k.customerId);
  APP.audit('تأجيل قسط', (c?c.name:'')+' — قسط '+n+' من '+APP.fmtDate(it.due)+' إلى '+APP.fmtDate(to));
  APP.save(); APP.closeOverlay(); APP.toast('اتأجل القسط'); APP.pushDueList(); APP.route();
};
APP.capturePhoto=function(scope, id){
  if(window.A && A.capturePhoto) A.capturePhoto(scope+':'+id);
  else APP.toast('الكاميرا على الأندرويد بس');
};
APP.openNewCustomer=function(){
  APP._ncu = APP._ncu || {idPhotos:[], contractPhotos:[]};
  var t=APP._ncu;
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.cancelNewCustomer()">'+APP.BACK+'</button><h1>عميل جديد</h1></div><div class="scroll">'+
   '<div class="inp"><label>الاسم</label><input class="name" id="nc-name" placeholder="اسم العميل" value="'+(t.name||'')+'" oninput="APP._ncu.name=this.value"></div>'+
   '<div class="inp"><label>التليفون</label><input type="tel" id="nc-phone" placeholder="01xxxxxxxxx" value="'+(t.phone||'')+'" oninput="APP._ncu.phone=this.value"></div>'+
   '<div class="lbl2">صورة البطاقة</div>'+
   '<div class="methods"><button class="m" onclick="APP.capturePhoto(\'n\',\'id\')">تصوير البطاقة</button>'+
     '<button class="m" onclick="APP.addPhoto(\'n\',\'id\')">من الجاليري</button></div>'+
   (t.idPhotos.length? '<div class="card" style="padding:8px;display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">'+t.idPhotos.map(function(x){
      return '<img src="'+x+'" onclick="APP.viewPhoto(\''+x+'\')" style="width:96px;height:96px;object-fit:cover;border-radius:10px">'; }).join('')+'</div>' : '')+
   '<div class="lbl2">صور العقد الورقي</div>'+
   '<div class="methods"><button class="m" onclick="APP.capturePhoto(\'n\',\'contract\')">تصوير العقد</button>'+
     '<button class="m" onclick="APP.addPhoto(\'n\',\'contract\')">من الجاليري</button></div>'+
   (t.contractPhotos.length? '<div class="card" style="padding:8px;display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">'+t.contractPhotos.map(function(x){
      return '<img src="'+x+'" onclick="APP.viewPhoto(\''+x+'\')" style="width:96px;height:96px;object-fit:cover;border-radius:10px">'; }).join('')+'</div>' : '')+
   '<button class="btn" style="margin-top:12px" onclick="APP.saveNewCustomer()">حفظ</button><button class="btn ghost" onclick="APP.cancelNewCustomer()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.cancelNewCustomer=function(){ APP._ncu=null; APP.closeOverlay(); };

APP.saveNewCustomer=function(){
  var n=(document.getElementById('nc-name').value||'').trim();
  if(!n){ APP.toast('أدخل الاسم'); return; }
  var ph=APP.normPhone(document.getElementById('nc-phone').value);
  var t=APP._ncu||{idPhotos:[],contractPhotos:[]};
  var c={id:APP.uid('c'), name:n, phone:ph, createdAt:APP.today()};
  if(t.idPhotos.length) c.idPhotos=t.idPhotos.slice();
  if(t.contractPhotos.length) c.contractPhotos=t.contractPhotos.slice();
  var allP=(c.idPhotos||[]).concat(c.contractPhotos||[]);
  if(allP.length) c.photos=allP;
  APP._ncu=null;
  APP.db.customers.push(c);
  APP.audit('عميل جديد', n+(ph?' — '+ph:''));
  APP.save(); APP.closeOverlay(); APP.toast('اتضاف العميل'); APP.go('#/customer/'+c.id);
};

/* ================= capital return ================= */
APP.capitalReturn=function(Y){
  var cap=(APP.db.partners||[]).reduce(function(a,p){ return a+(+p.amount||0); },0);
  var prof=APP.yearStats(Y).realized;
  return {capital:APP.round2(cap), profit:prof, pct: cap>0? APP.round2(prof/cap*100) : null};
};

/* ================= contract print (PDF via system print) ================= */
APP.contractHtml=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return '';
  var c=APP.customerOf(k.customerId)||{name:''}, ks=APP.contractState(k), S=APP.db.settings;
  var rows=ks.sch.map(function(it){ return '<tr><td>'+it.n+'</td><td>'+APP.fmtDate(it.due)+'</td><td>'+APP.money(it.amount)+'</td><td>'+APP.money(it.paid)+'</td><td>'+(APP.itLabel(it)?'تسوية':((+it.disc||0)>0.005?('مدفوع · خصم '+APP.money(it.disc)):(it.status==='paid'?'مدفوع':(it.status==='overdue'?'متأخر':'—'))))+'</td></tr>'; }).join('');
  return '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>'+
   "body{font-family:'Noto Sans Arabic',sans-serif;padding:18px;color:#14211A}"+
   'h1{font-size:18px;margin:0 0 2px}.sub{font-size:11px;color:#5C6B61;margin-bottom:12px}'+
   '.logo{height:54px;margin-bottom:8px}'+
   'table{width:100%;border-collapse:collapse;font-size:11px;margin-top:10px}'+
   'th,td{border:1px solid #DDE4DE;padding:5px 6px;text-align:right}'+
   'th{background:#EAF4EC}'+
   '.kv{display:flex;justify-content:space-between;font-size:12px;padding:3px 0;border-bottom:1px dashed #E7ECE8}'+
   '.ft{margin-top:14px;font-size:10px;color:#8A968D;text-align:center}'+
   '</style></head><body>'+
   '<img class="logo" src="logo.png"><h1>'+APP.esc(S.company)+' — عقد بيع بالتقسيط</h1>'+
   '<div class="sub">'+APP.esc(S.subtitle||'')+'</div>'+
   '<div class="kv"><span>العميل</span><b>'+APP.esc(c.name)+'</b></div>'+
   '<div class="kv"><span>التليفون</span><b>'+APP.esc(c.phone?APP.ltrNum(c.phone):'—')+'</b></div>'+
   '<div class="kv"><span>الصنف</span><b>'+APP.esc(k.item||'')+'</b></div>'+
   '<div class="kv"><span>تاريخ بداية العقد</span><b>'+APP.fmtDate(k.date)+'</b></div>'+
   '<div class="kv"><span>تاريخ التسجيل</span><b>'+APP.fmtDate(APP.regDateOf(k))+'</b></div>'+
   '<div class="kv"><span>سعر الكاش</span><b>'+APP.money(k.cash)+' ج.م</b></div>'+
   '<div class="kv"><span>المقدم</span><b>'+APP.money(k.deposit)+' ج.م</b></div>'+
   '<div class="kv"><span>عدد الأقساط</span><b>'+k.months+'</b></div>'+
   '<div class="kv"><span>إجمالي العقد</span><b>'+APP.money(ks.total!=null? ks.total : APP.round2((+k.total||0)+(+k.adjTotal||0)))+' ج.م</b></div>'+
   ((+ks.roundDisc||0)>0.005?('<div class="kv"><span>خصم تقريب (باقي أقل من الحد)</span><b>'+APP.money(ks.roundDisc)+' ج.م</b></div>'):'')+
   ((+APP.discountTotal(k)||0)>0.005?('<div class="kv"><span>إعفاء / تسوية</span><b>'+APP.money(APP.discountTotal(k))+' ج.م</b></div>'):'')+
   '<table><thead><tr><th>#</th><th>الاستحقاق</th><th>القسط</th><th>المدفوع</th><th>الحالة</th></tr></thead><tbody>'+rows+'</tbody></table>'+
   '<div class="ft">'+APP.esc(S.company)+' · صدر من التطبيق · '+APP.fmtDate(APP.today())+'</div>'+
   '</body></html>';
};
APP.printContract=function(kid){
  if(APP.printDoc){ APP.printDoc('contract', kid); return; }
  var html=APP.contractHtml(kid);
  if(window.A && A.printHtml){ A.printHtml(html); return; }
  var w=window.open('','_blank');
  if(!w){ APP.toast('الطباعة غير متاحة'); return; }
  w.document.write(html); w.document.close(); setTimeout(function(){ w.print(); },400);
};

/* ================= global search + FAB + shortcuts ================= */
APP.openSearch=function(){
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>بحث</h1></div><div class="scroll">'+
    '<div class="inp"><input id="gs-inp" class="name" placeholder="اسم العميل أو رقم التليفون" oninput="APP.gsRun(this.value)"></div>'+
    '<div id="gs-out"></div></div></div>';
  document.body.appendChild(d);
  setTimeout(function(){ var i=document.getElementById('gs-inp'); if(i) i.focus(); },80);
};
APP.gsRun=function(q){
  q=(q||'').trim(); var out=document.getElementById('gs-out'); if(!out) return;
  if(q.length<1){ out.innerHTML=''; return; }
  var res=APP.db.customers.filter(function(c){
    return (c.name||'').indexOf(q)>=0 || String(c.phone||'').indexOf(q)>=0;
  }).slice(0,25);
  out.innerHTML = res.length? '<div class="card">'+res.map(function(c){
    var st=APP.customerState(c);
    return '<button class="row" onclick="APP.closeOverlay();APP.go(\'#/customer/'+c.id+'\')"><div class="av">'+APP.PERSON+'</div>'+
      '<div><div class="nm">'+APP.esc(c.name)+'</div><div class="meta">'+APP.esc(c.phone?APP.ltrNum(c.phone):'من غير رقم')+'</div></div>'+
      '<div class="end"><div class="amt">'+APP.money(st.balance)+'</div></div></button>';
  }).join('')+'</div>' : '<div class="card"><div class="empty">مفيش نتايج</div></div>';
};
/* floating buttons removed by request: no FABs on any screen.
   Recording a payment stays available from: home "تسجيل دفعة", customer file,
   contract screen, and the collect screen. */

/* ================= sync: restore / merge from backup folder ================= */
APP.mergeDb=function(incoming){
  var d=incoming.db||incoming;
  var stats={customers:0, contracts:0, payments:0, promises:0, conflicts:0};
  function byId(arr){ var m=Object.create(null); (Array.isArray(arr)?arr:[]).forEach(function(x){ if(x&&x.id) m[x.id]=x; }); return m; }
  var mc=byId(APP.db.customers), ic=byId(d.customers);
  Object.keys(ic).forEach(function(id){ if(!mc[id]){ APP.db.customers.push(ic[id]); stats.customers++; } });
  var mk=byId(APP.db.contracts), ik=byId(d.contracts);
  Object.keys(ik).forEach(function(id){ if(!mk[id]){ APP.db.contracts.push(ik[id]); stats.contracts++; } });
  var mp=byId(APP.db.payments), ip=byId(d.payments);
  Object.keys(ip).forEach(function(id){ if(!mp[id]){ APP.db.payments.push(ip[id]); stats.payments++; } });
  if(!APP.db.promises) APP.db.promises=[];
  var mw=byId(APP.db.promises), iw=byId(d.promises);
  Object.keys(iw).forEach(function(id){ if(!mw[id]){ APP.db.promises.push(iw[id]); stats.promises++; } });
  ['cashMoves','expenses','withdrawals','partners'].forEach(function(key){
    if(!Array.isArray(d[key])) return;
    if(!Array.isArray(APP.db[key])) APP.db[key]=[];
    var have=Object.create(null);
    APP.db[key].forEach(function(r){ if(r&&r.id) have[r.id]=true; });
    d[key].forEach(function(r){ if(r&&r.id&&!have[r.id]){ have[r.id]=true; APP.db[key].push(r); } });
  });
  APP.db.settings.restoredData=true;
  return stats;
};
APP.restoreFromFolder=function(){
  if(!(window.A && A.readBackup)){ APP.toast('الاسترجاع من المجلد على الأندرويد بس'); return; }
  A.readBackup();
};
APP.onBackupRead=function(json, name, ack){
  if(!json){ APP.toast('مفيش نسخة في المجلد'); return; }
  var obj; try{ obj=JSON.parse(json); }catch(e){ APP.toast('الملف مش صالح'); return; }
  var d=obj&&(obj.db||obj);
  if(!d||!Array.isArray(d.customers)||!Array.isArray(d.contracts)||!Array.isArray(d.payments)){ APP.toast('الملف مش صالح'); return; }
  var when = obj.exportedAt? String(obj.exportedAt).slice(0,16).replace('T',' ') : 'غير معروف';
  var msg='نسخة '+name+'\nتاريخها: '+when+'\nعملاء '+d.customers.length+' · عقود '+d.contracts.length+' · دفعات '+d.payments.length+'\n\nموافق تدمجها مع بياناتك؟ (الدمج بيضيف الجديد ومش بيمسح حاجة عندك)';
  if(!ack){
    APP.askBox('دمج نسخة احتياطية', msg, function(){ APP.onBackupRead(json, name, true); }, 'ادمج');
    return;
  }
  var st=APP.mergeDb(d);
  APP.audit('استرجاع/دمج نسخة', name+' — عملاء '+st.customers+' · عقود '+st.contracts+' · دفعات '+st.payments);
  APP.save(); APP.toast('اتدمجت'); APP.go('#/home');
};
})();
