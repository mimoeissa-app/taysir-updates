/* Al-Taysir — split payment across contracts, WhatsApp reminder, payment edit/delete */
(function(){
'use strict';
var APP=window.APP;

/* ================= WhatsApp reminder (one tap, no API) ================= */
APP.WA_DEFAULT='السلام عليكم {اسم}،\nتذكير ودّي من {الشركة}:\nعليكم متأخر {متأخر} ({عدد} قسط) والمتبقي {متبقي}.\n{القسط_الجاي}شكراً لتعاملكم معنا.';
APP.waTemplate=function(){
  var s=APP.db.settings||{};
  return (s.waTemplate && (''+s.waTemplate).trim()) ? s.waTemplate : APP.WA_DEFAULT;
};
APP.setWaTemplate=function(v){ APP.db.settings.waTemplate=v||''; APP.save(); APP.toast('اتحفظ القالب'); };
APP.waDigits=function(p){
  var d=(''+(p||'')).replace(/[^\d+]/g,'').replace(/^\+/,'');
  if(d.indexOf('00')===0) d=d.slice(2);
  if(d.indexOf('20')===0 && d.length>=11) return d;
  if(d.charAt(0)==='0' && d.length>=9) return '20'+d.slice(1);
  return d;
};
APP.waText=function(cid){
  var c=APP.customerOf(cid); if(!c) return '';
  var st=APP.customerState(c);
  return APP.waTemplate()
    .replace(/\{اسم\}/g, c.name||'')
    .replace(/\{الشركة\}/g, (APP.db.settings||{}).company||'')
    .replace(/\{متأخر\}/g, APP.money(st.overdueAmt)+' ج.م')
    .replace(/\{عدد\}/g, st.overdueCount)
    .replace(/\{متبقي\}/g, APP.money(st.balance)+' ج.م')
    .replace(/\{القسط_الجاي\}/g, APP.waNextLine(cid))
    .replace(/\{عدد_الأقساط\}/g, st.contracts.length)
    .replace(/\{إجمالي\}/g, APP.money(st.total)+' ج.م')
    .replace(/\{المدفوع\}/g, APP.money(st.paid)+' ج.م');
};
/* سطر «القسط الجاي» جوه رسالة التذكير بالباقي — فاضي لو مفيش أقساط متبقية */
APP.waNextLine=function(cid){
  var c=APP.customerOf(cid); if(!c) return '';
  var st=APP.customerState(c);
  if(!(st.balance>0.005)) return '';
  if(st.nextUp) return 'القسط الجاي: '+APP.money(st.nextUpAmt)+' يوم '+APP.fmtDate(st.nextUp)+'.\n';
  if(st.next) return 'آخر قسط: '+APP.money(st.nextAmt)+' يوم '+APP.fmtDate(st.next)+'.\n';
  return '';
};
APP.waLink=function(cid){
  var c=APP.customerOf(cid); if(!c) return '';
  var num=APP.waDigits(c.phone);
  if(!num || num.length<9) return '';
  return 'https://wa.me/'+num+'?text='+encodeURIComponent(APP.waText(cid));
};
APP.openLink=function(url){
  try{ if(window.A && A.openUrl){ A.openUrl(url); return; } }catch(e){}
  try{ window.open(url,'_blank'); }catch(e){ APP.toast('مش قادر يفتح واتساب'); }
};
APP.whatsapp=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var link=APP.waLink(cid);
  if(!link){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  APP.openLink(link);
};

/* ================= payment helpers ================= */
APP.openContractsOf=function(cid){
  return APP.contractsOf(cid).filter(function(k){ return APP.contractState(k).balance>0.5; });
};
APP.payFromCustomer=function(cid){
  var ks=APP.openContractsOf(cid);
  if(!ks.length){ APP.toast('مفيش عقود عليها مبلغ'); return; }
  if(ks.length>1){ APP.openPaySplit(cid); return; }
  APP.openPay(ks[0].id);
};

/* allocation: oldest unpaid installment first, across all the customer's contracts */
APP.allocAuto=function(cid, amount){
  var rows=[];
  APP.openContractsOf(cid).forEach(function(k){
    var st=APP.contractState(k);
    st.sch.forEach(function(it){
      var un=APP.round2(it.amount-(it.paid||0));
      if(un>0.005) rows.push({kid:k.id, due:it.due, un:un});
    });
  });
  rows.sort(function(a,b){ return a.due<b.due?-1:(a.due>b.due?1:0); });
  var left=APP.round2(amount), per={}, order=[];
  rows.forEach(function(r){
    if(left<=0.005) return;
    var take=APP.round2(Math.min(left, r.un));
    if(take>0.005){
      if(!per[r.kid]){ per[r.kid]=0; order.push(r.kid); }
      per[r.kid]=APP.round2(per[r.kid]+take);
      left=APP.round2(left-take);
    }
  });
  return {per:per, order:order, left:left};
};

/* ================= split payment screen ================= */
APP.openPaySplit=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var ks=APP.openContractsOf(cid);
  if(!ks.length){ APP.toast('مفيش عقود عليها مبلغ'); return; }
  if(ks.length===1){ APP.openPay(ks[0].id); return; }
  var st=APP.customerState(c);
  var def=st.overdueAmt>0 ? st.overdueAmt : st.balance;
  APP._ps={cid:cid, amount:APP.round2(def), mode:'auto', per:{}, order:[], left:0,
           manual:{}, date:APP.today(), method:'كاش', note:''};
  ks.forEach(function(k){ APP._ps.manual[k.id]=0; });
  var ov='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>دفعة على أكتر من عقد</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div style="display:flex;align-items:center;gap:10px"><div class="av">'+APP.PERSON+'</div>'+
      '<div style="flex:1;min-width:0"><div class="nm" style="font-size:14px">'+APP.esc(c.name)+'</div>'+
      '<div class="meta">'+ks.length+' عقد مفتوح · متأخر '+APP.money(st.overdueAmt)+'</div></div>'+
      '<div style="text-align:left"><div class="amt">'+APP.money(st.balance)+'</div><span class="chip n">المتبقي</span></div></div></div>'+
    '<div class="lbl2">المبلغ المستلم</div>'+
    '<div class="amount"><input id="ps-amount" type="number" inputmode="decimal" value="'+APP._ps.amount+'" oninput="APP.psAmount(this.value)">'+
      '<div class="hint" id="ps-hint">المستحق الآن '+APP.money(st.overdueAmt)+' · إجمالي المتبقي '+APP.money(st.balance)+'</div></div>'+
    '<div id="ps-sum" style="font-size:11.5px;color:#6B7A70;margin:2px 4px 6px;font-weight:600"></div>'+
    '<div class="lbl2">طريقة التوزيع</div>'+
    '<div class="methods"><button class="m on" id="ps-b-auto" onclick="APP.psMode(\'auto\')">تلقائي — الأقدم أولاً</button>'+
    '<button class="m" id="ps-b-manual" onclick="APP.psMode(\'manual\')">تحديد يدوي</button></div>'+
    '<div id="ps-rows"></div>'+
    '<div class="lbl2">التاريخ والطريقة</div>'+
    '<div class="inp"><label>التاريخ</label><input type="date" value="'+APP.today()+'" onchange="APP._ps.date=this.value"></div>'+
    '<div class="methods" id="ps-methods">'+['كاش','راتب','حافز','عمولة','فيزا'].map(function(m,i){
      return '<button class="m '+(i===0?'on':'')+'" onclick="APP.psMethod(\''+m+'\',this)">'+m+'</button>'; }).join('')+'</div>'+
    '<div class="inp"><label>ملاحظة</label><input class="name" placeholder="اختياري" oninput="APP._ps.note=this.value"></div>'+
    '<button class="btn" style="margin-top:14px" onclick="APP.savePaySplit()">تأكيد وتوزيع</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  var d=document.createElement('div'); d.id='overlay'; d.innerHTML=ov; document.body.appendChild(d);
  APP.psRender();
};
APP.psAmount=function(v){ APP._ps.amount=APP.round2(+v||0); APP.psRender(); };
APP.psMethod=function(m,btn){ APP._ps.method=m;
  Array.prototype.forEach.call(btn.parentNode.children,function(b){ b.className='m'; }); btn.className='m on'; };
APP.psMode=function(m){
  APP._ps.mode=m;
  document.getElementById('ps-b-auto').className='m '+(m==='auto'?'on':'');
  document.getElementById('ps-b-manual').className='m '+(m==='manual'?'on':'');
  if(m==='manual'){ APP._ps.manual={}; }
  APP.psRender();
};
APP.psRender=function(){
  var p=APP._ps, box=document.getElementById('ps-rows'); if(!box) return;
  var ks=APP.openContractsOf(p.cid), html='';
  if(p.mode==='auto'){
    var a=APP.allocAuto(p.cid, p.amount); p.per=a.per; p.order=a.order; p.left=a.left;
    var zero=0;
    html+='<div class="card" style="padding:6px 0">';
    ks.forEach(function(k){
      var st=APP.contractState(k), share=APP.round2(p.per[k.id]||0);
      if(share<=0.005){ zero++; return; }
      html+='<div class="payrow" style="padding:9px 13px"><span style="flex:1;font-size:12.5px">'+APP.esc(k.item||'عقد')+'</span>'+
        '<span style="color:#8A968D;font-size:11px;margin:0 8px">متبقي '+APP.money(st.balance)+'</span>'+
        '<b style="font-size:12.5px;color:#1B6B3A">'+APP.money(share)+'</b></div>';
    });
    html+='</div>';
    if(zero) html+='<div style="font-size:11px;color:#8A968D;margin:7px 3px">'+zero+' عقد تاني من غير توزيع في الدفعة دي (الأقدم أولاً).</div>';
    if(p.left>0.005) html+='<div class="card" style="padding:10px 13px;background:#FFF6E5;border-color:#F3E2BE;margin-top:8px">'+
      '<div style="font-size:12px;color:#8A5A11;font-weight:600">المبلغ أكبر من إجمالي المتبقي — الباقي '+APP.money(p.left)+' ج.م يتسجل رصيد زيادة للعميل</div></div>';
  } else {
    html+='<div class="card" style="padding:6px 0">';
    ks.forEach(function(k){
      var st=APP.contractState(k);
      html+='<div class="payrow" style="padding:9px 13px"><span style="flex:1;font-size:12.5px">'+APP.esc(k.item||'عقد')+'</span>'+
        '<span style="color:#8A968D;font-size:11px;margin:0 8px">متبقي '+APP.money(st.balance)+'</span>'+
        '<input type="number" inputmode="decimal" data-kid="'+k.id+'" value="'+(p.manual[k.id]||0)+'" oninput="APP.psManual(this)" style="width:86px;border:1px solid #E7ECE8;border-radius:10px;padding:7px 9px;font-family:inherit;font-size:12.5px;text-align:center"></div>';
    });
    html+='</div>';
  }
  box.innerHTML=html;
  APP.psSum();
};
APP.psManual=function(el){
  var kid=el.getAttribute('data-kid');
  APP._ps.manual[kid]=APP.round2(+el.value||0);
  APP.psSum();
};
APP.psSum=function(){
  var p=APP._ps, el=document.getElementById('ps-sum'); if(!el) return;
  var tot=0;
  if(p.mode==='auto'){ Object.keys(p.per).forEach(function(k){ tot=APP.round2(tot+p.per[k]); }); }
  else { Object.keys(p.manual).forEach(function(k){ tot=APP.round2(tot+p.manual[k]); }); }
  var diff=APP.round2(p.amount-tot);
  el.innerHTML='الموزع '+APP.money(tot)+' · '+(diff>0.005?('الباقي '+APP.money(diff)):(diff<-0.005?('<span style="color:#B3261E">أكبر من المبلغ بـ '+APP.money(-diff)+'</span>'):'مطابق للمبلغ'));
};
APP.savePaySplit=function(){
  var p=APP._ps; if(!p) return;
  var amt=APP.round2(p.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  if(!APP.dateOK(p.date)){ APP.toast('التاريخ مطلوب — اختار تاريخ الدفعة (افتراضيًا النهاردة)'); return; }
  if(p.date>APP.today()){ APP.toast('تاريخ الدفعة بعد النهاردة — صحّحه'); return; }
  var y=APP.yearOf(p.date);
  if(APP.isYearLocked(y)){ APP.toast('سنة '+y+' مقفولة — غيّر التاريخ'); return; }
  var shares={}, order=[], total=0;
  if(p.mode==='auto'){
    var a=APP.allocAuto(p.cid, amt); shares=a.per; order=a.order;
    Object.keys(shares).forEach(function(k){ total=APP.round2(total+shares[k]); });
    var left=APP.round2(amt-total);
    if(left>0.005){
      var c=APP.customerOf(p.cid);
      if(c){ c.credit=APP.round2((+c.credit||0)+left); }
    }
  } else {
    Object.keys(p.manual).forEach(function(k){
      var v=APP.round2(p.manual[k]||0);
      if(v>0.005){ shares[k]=v; order.push(k); total=APP.round2(total+v); }
    });
    if(total>amt+0.005){ APP.toast('التوزيع أكبر من المبلغ المستلم'); return; }
  }
  if(total<=0.005){ APP.toast('مفيش توزيع — حدد مبالغ'); return; }
  var note='توزيع دفعة'+(p.mode==='auto'?' — تلقائي':' — تحديد يدوي')+(p.note?(' · '+p.note):'');
  var parts=[], first=null;
  order.forEach(function(kid){
    var v=shares[kid]; if(!(v>0.005)) return;
    var pid=APP.uid('p');
    APP.db.payments.push({id:pid, contractId:kid, amount:v, date:p.date, createdAt:new Date().toISOString(), method:p.method||'كاش', note:note});
    var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0];
    parts.push((k?(k.item||'عقد'):'عقد')+' '+APP.money(v));
    if(!first) first=pid;
    if(APP.settlePromises) APP.settlePromises(kid, v);
  });
  var c=APP.customerOf(p.cid);
  var _ens=APP.payEntryNoteForDate(p.date);
  if(APP.audit) APP.audit('تسجيل دفعة موزعة', (c?c.name:'')+' — '+APP.money(total)+' على '+parts.length+' عقد في '+APP.fmtDate(p.date)+(_ens?(' · '+_ens):'')+': '+parts.join(' · '), null);
  APP.save(); APP.closeOverlay();
  if(APP.payFeedback) APP.payFeedback();
  APP.route();
  APP.toast('اتوزعت '+APP.money(total)+' على '+parts.length+' عقد');
  if(first) APP.openReceipt(first);
};

/* ================= payment edit / delete ================= */
APP.payById=function(id){ return APP.db.payments.filter(function(x){ return x.id===id; })[0] || null; };
APP.payOwner=function(p){
  var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0];
  return {k:k, c:k?APP.customerOf(k.customerId):null};
};
APP.payEdit=function(id){
  var p=APP.payById(id); if(!p){ APP.toast('الدفعة مش موجودة'); return; }
  var o=APP.payOwner(p);
  if(p.date && APP.isYearLocked(APP.yearOf(p.date))){ APP.toast('سنة '+APP.yearOf(p.date)+' مقفولة — مينفعش تعديل دفعاتها'); return; }
  APP._pe={id:id, amount:p.amount, date:p.date, method:p.method||'كاش', note:p.note||''};
  var ov='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تعديل دفعة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(o.c?o.c.name:'')+'</div>'+
      '<div class="meta">'+APP.esc(o.k?(o.k.item||'عقد'):'')+' · '+APP.fmtDate(p.date)+' · '+APP.money(p.amount)+'</div>'+
      (APP.payEntryLine(p)?('<div class="meta" style="color:#8A6A18">'+APP.payEntryLine(p)+'</div>'):'')+'</div>'+
    '<div class="lbl2">المبلغ</div><div class="amount"><input id="pe-amount" type="number" inputmode="decimal" value="'+p.amount+'" oninput="APP._pe.amount=this.value"></div>'+
    '<div class="lbl2">التاريخ والطريقة</div>'+
    '<div class="inp"><label>التاريخ</label><input type="date" value="'+p.date+'" onchange="APP._pe.date=this.value"></div>'+
    '<div class="methods">'+['كاش','راتب','حافز','عمولة','فيزا'].map(function(m){
      return '<button class="m '+((p.method||'كاش')===m?'on':'')+'" onclick="APP._pe.method=\''+m+'\';Array.prototype.forEach.call(this.parentNode.children,function(b){b.className=\'m\'});this.className=\'m on\'">'+m+'</button>'; }).join('')+'</div>'+
    '<div class="inp"><label>ملاحظة</label><input class="name" value="'+APP.esc(p.note||'')+'" oninput="APP._pe.note=this.value"></div>'+
    '<button class="btn" style="margin-top:14px" onclick="APP.savePayEdit()">حفظ التعديل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  var d=document.createElement('div'); d.id='overlay'; d.innerHTML=ov; document.body.appendChild(d);
};
APP.savePayEdit=function(){
  var q=APP._pe, p=APP.payById(q.id); if(!p) return;
  var amt=APP.round2(+q.amount||0);
  if(amt<=0){ APP.toast('أدخل المبلغ'); return; }
  var o=APP.payOwner(p);
  var oldDate=p.date||APP.regDateOf(o.k);
  if(APP.isYearLocked(APP.yearOf(oldDate))){ APP.toast('الدفعة في سنة مقفولة'); return; }
  var nd=q.date||p.date;
  if(!APP.dateOK(nd)){ APP.toast('التاريخ مطلوب — اختار تاريخ الدفعة'); return; }
  if(nd>APP.today()){ APP.toast('تاريخ الدفعة بعد النهاردة — صحّحه'); return; }
  var y=APP.yearOf(nd);
  if(APP.isYearLocked(y)){ APP.toast('سنة '+y+' مقفولة — غيّر التاريخ'); return; }
  var before=APP.money(p.amount)+' — '+APP.fmtDate(p.date);
  var beforeObj={amount:APP.round2(p.amount), date:p.date||'', method:p.method||'كاش'};
  p.amount=amt; p.date=nd; p.method=q.method||p.method; p.note=q.note||'';
  if(APP.logPayEdit) APP.logPayEdit(p, beforeObj, {amount:amt, date:nd, method:p.method||'كاش'});
  var _enl=APP.payEntryLine(p);
  if(APP.audit) APP.audit('تعديل دفعة', (o.c?o.c.name:'')+' — من '+before+' إلى '+APP.money(amt)+' — '+APP.fmtDate(nd)+(_enl?(' · '+_enl):''), p.id, {p:p.id, k:p.contractId, c:(o.c?o.c.id:null)});
  APP.save(); APP.closeOverlay(); APP.toast('اتعدلت الدفعة'); APP.route();
};
APP.payDelete=function(id){
  var p=APP.payById(id); if(!p){ APP.toast('الدفعة مش موجودة'); return; }
  if(p.date && APP.isYearLocked(APP.yearOf(p.date))){ APP.toast('سنة '+APP.yearOf(p.date)+' مقفولة — مينفعش حذف دفعاتها'); return; }
  var o=APP.payOwner(p);
  APP._pd={id:id, reason:''};
  var ov='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>حذف دفعة</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px;background:#FDECEA;border-color:#F7D7D2">'+
      '<div style="font-size:13px;font-weight:700;color:#B3261E">متأكد إنك عايز تحذف الدفعة؟</div>'+
      '<div style="font-size:12px;color:#7A3B35;margin-top:5px">'+APP.esc(o.c?o.c.name:'')+' · '+APP.esc(o.k?(o.k.item||'عقد'):'')+'<br>'+
      APP.money(p.amount)+' ج.م بتاريخ '+APP.fmtDate(p.date)+' ('+(p.method||'كاش')+')</div>'+
      '<div style="font-size:11px;color:#7A3B35;margin-top:7px">القسط والمتبقي والمتأخر هيرجعوا زي ما كانوا قبل الدفعة.</div></div>'+
    '<div class="inp"><label>سبب الحذف</label><input class="name" placeholder="مثال: اتسجلت بالغلط على العميل الغلط" oninput="APP._pd.reason=this.value"></div>'+
    '<button class="btn" style="margin-top:14px;background:#B3261E" onclick="APP.doPayDelete()">تأكيد الحذف</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  var d=document.createElement('div'); d.id='overlay'; d.innerHTML=ov; document.body.appendChild(d);
};
APP.doPayDelete=function(){
  var q=APP._pd, p=APP.payById(q.id); if(!p) return;
  var o=APP.payOwner(p);
  if(APP.isYearLocked(APP.yearOf(p.date||APP.regDateOf(o.k)))){ APP.toast('الدفعة في سنة مقفولة'); return; }
  var detail=(o.c?o.c.name:'')+' — '+APP.money(p.amount)+' بتاريخ '+APP.fmtDate(p.date)+' ('+(p.method||'كاش')+')'+(q.reason?(' · السبب: '+q.reason):'');
  APP.db.payments=APP.db.payments.filter(function(x){ return x.id!==q.id; });
  if(APP.audit) APP.audit('حذف دفعة', detail, p.id, {k:p.contractId, c:(o.c?o.c.id:null)});
  APP.save(); APP.closeOverlay(); APP.toast('اتحذفت الدفعة'); APP.route();
};

/* ================= payments log ================= */
/* صفوف سجل الدفعات بعد البحث — الاسم أو رقم التليفون */
APP.payRowsFiltered=function(){
  var q=(APP._payQ||'').trim();
  var pays=APP.db.payments.slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; });
  if(!q) return pays;
  return pays.filter(function(p){
    var o=APP.payOwner(p);
    return APP.nameMatch(o.c?o.c.name:'', o.c?o.c.phone:'', q);
  });
};
/* القايمة بس — بتترسم لوحدها جوه #pay-list عشان الكيبورد ما يقفلش وإنت بتكتب */
APP.payListHtml=function(){
  var pays=APP.payRowsFiltered();
  var total=pays.reduce(function(a,p){ return APP.round2(a+(+p.amount||0)); },0);
  var q=(APP._payQ||'').trim();
  var head='<div class="card" style="padding:9px 12px;margin-bottom:8px;background:#F3F8F4;border-color:#DCEBE0"><div style="font-size:11px;color:#3E4C43">'+
    (q?('نتيجة البحث: '+pays.length+' دفعة · '+APP.money(total)):(pays.length+' دفعة · '+APP.money(total)))+'</div></div>';
  if(!pays.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش دفعات مطابقة للبحث':'مفيش دفعات مسجلة لسه')+'</div></div>';
  return head+'<div class="card">'+pays.slice(0,400).map(function(p){
      var o=APP.payOwner(p);
      return '<div id="pay-'+p.id+'" style="padding:10px 12px;border-bottom:1px solid #F1F4F1">'+
        '<div style="display:flex;align-items:center;gap:8px">'+
          '<div style="flex:1;min-width:0"'+(o.c?(' onclick="APP.go(\'#/customer/'+o.c.id+'\')"'):'')+'><div class="nm" style="font-size:12.5px">'+APP.esc(o.c?o.c.name:'—')+'</div>'+
          '<div class="meta">'+APP.esc(o.k?(o.k.item||'عقد'):'')+' · '+APP.fmtDate(p.date)+' · '+APP.esc(p.method||'كاش')+'</div>'+
          (APP.payEntryNote(p)?('<div class="meta" style="color:#8A6A18">'+APP.payEntryNote(p)+'</div>'):'')+'</div>'+
          '<div class="amt" style="font-size:13px">'+APP.money(p.amount)+'</div></div>'+
        '<div style="display:flex;gap:6px;margin-top:7px">'+
          '<button class="m" onclick="APP.waReceipt(\''+p.id+'\')">واتساب</button>'+
          '<button class="m" onclick="APP.payEdit(\''+p.id+'\')">تعديل</button>'+
          '<button class="m" onclick="APP.payDelete(\''+p.id+'\')">حذف</button>'+
          (o.c?('<button class="m" onclick="APP.go(\'#/customer/'+o.c.id+'\')">الملف</button>'):'')+
        '</div></div>';
    }).join('')+'</div>';
};
APP.searchPayments=function(v){
  APP._payQ=v;
  var el=document.getElementById('pay-list');
  if(el) el.innerHTML=APP.payListHtml(); else APP.VIEWS.payments();
};
APP.VIEWS.payments=function(){
  var h=APP.header({back:'APP.go(\'#/settings\')', title:'سجل الدفعات', sub:'بحث بالاسم أو التليفون'});
  h+='<div class="scroll">';
  h+='<div class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input id="pay-q" placeholder="ابحث باسم العميل أو رقم التليفون" value="'+APP.esc(APP._payQ||'')+'" oninput="APP.searchPayments(this.value)"></div>';
  h+='<div id="pay-list">'+APP.payListHtml()+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
/* ================= WhatsApp templates: receipt + pre-due ================= */
APP.WA_RECEIPT_DEFAULT='شكراً {اسم}، استلمنا {المبلغ} بتاريخ {تاريخ}. المتبقي عليك {المتبقي}. {الشركة}';
APP.WA_DUE_DEFAULT='تذكير ودّي {اسم}، قسطك {المبلغ} مستحق {تاريخ}. شكراً — {الشركة}';
APP.waReceiptTemplate=function(){ var s=APP.db.settings||{}; return (s.waReceiptTemplate && (''+s.waReceiptTemplate).trim()) ? s.waReceiptTemplate : APP.WA_RECEIPT_DEFAULT; };
APP.waDueTemplate=function(){ var s=APP.db.settings||{}; return (s.waDueTemplate && (''+s.waDueTemplate).trim()) ? s.waDueTemplate : APP.WA_DUE_DEFAULT; };
APP.setWaReceiptTemplate=function(v){ APP.db.settings.waReceiptTemplate=v||''; APP.save(); APP.toast('اتحفظ القالب'); };
APP.setWaDueTemplate=function(v){ APP.db.settings.waDueTemplate=v||''; APP.save(); APP.toast('اتحفظ القالب'); };
APP.dueDays=function(){ var s=APP.db.settings||{}; var n=+s.dueWarnDays; return (n>0 ? Math.min(60,Math.round(n)) : 3); };
APP.setDueDays=function(v){ var n=Math.round(+v||3); APP.db.settings.dueWarnDays=Math.max(1,Math.min(60,n)); APP.save(); APP.toast('اتحفظ'); };

var TA_STYLE='width:100%;margin-top:7px;border:1px solid #E7ECE8;border-radius:10px;padding:9px 11px;font-family:inherit;font-size:12.5px;line-height:1.7;box-sizing:border-box';
APP.waSettingsBlock=function(){
  var E=APP.esc;
  return '<div class="lbl2">رسائل واتساب</div>'+
    '<div class="card" style="padding:12px 13px">'+
      '<div class="nm">تذكير المتأخرات والباقي</div>'+
      '<div class="meta">المتغيرات: {اسم} · {الشركة} · {متأخر} · {عدد} · {متبقي} · {القسط_الجاي} · {عدد_الأقساط} · {إجمالي} · {المدفوع}</div>'+
      '<textarea id="wa-tpl" rows="3" style="'+TA_STYLE+'">'+E(APP.waTemplate())+'</textarea>'+
      '<div style="display:flex;gap:8px;margin-top:7px">'+
        '<button class="m" onclick="APP.setWaTemplate(document.getElementById(\'wa-tpl\').value)">حفظ</button>'+
        '<button class="m" onclick="document.getElementById(\'wa-tpl\').value=APP.WA_DEFAULT">الافتراضي</button></div>'+
      '<div class="nm" style="margin-top:14px">إيصال دفع</div>'+
      '<div class="meta">المتغيرات: {اسم} · {المبلغ} · {المتبقي} · {تاريخ} · {الشركة}</div>'+
      '<textarea id="wa-receipt-tpl" rows="3" style="'+TA_STYLE+'">'+E(APP.waReceiptTemplate())+'</textarea>'+
      '<div style="display:flex;gap:8px;margin-top:7px">'+
        '<button class="m" onclick="APP.setWaReceiptTemplate(document.getElementById(\'wa-receipt-tpl\').value)">حفظ</button>'+
        '<button class="m" onclick="document.getElementById(\'wa-receipt-tpl\').value=APP.WA_RECEIPT_DEFAULT">الافتراضي</button></div>'+
      '<div class="nm" style="margin-top:14px">تنبيه قبل الميعاد</div>'+
      '<div class="meta">المتغيرات: {اسم} · {المبلغ} · {تاريخ} · {الشركة}</div>'+
      '<textarea id="wa-due-tpl" rows="3" style="'+TA_STYLE+'">'+E(APP.waDueTemplate())+'</textarea>'+
      '<div style="display:flex;gap:8px;margin-top:7px">'+
        '<button class="m" onclick="APP.setWaDueTemplate(document.getElementById(\'wa-due-tpl\').value)">حفظ</button>'+
        '<button class="m" onclick="document.getElementById(\'wa-due-tpl\').value=APP.WA_DUE_DEFAULT">الافتراضي</button></div>'+
      '<div class="inp" style="margin-top:14px"><label>عدد أيام التنبيه قبل الميعاد</label>'+
        '<input type="number" value="'+APP.dueDays()+'" onchange="APP.setDueDays(this.value)"></div>'+
    '</div>';
};

/* ---------- receipt message after a payment ---------- */
APP.waReceiptText=function(pid){
  var d=APP.receiptData(pid); if(!d) return '';
  return APP.waReceiptTemplate()
    .replace(/\{اسم\}/g, d.c?d.c.name:'')
    .replace(/\{المبلغ\}/g, APP.money(d.p.amount)+' ج.م')
    .replace(/\{المتبقي\}/g, APP.money(d.ks.balance)+' ج.م')
    .replace(/\{تاريخ\}/g, APP.fmtDate(d.p.date))
    .replace(/\{الشركة\}/g, (APP.db.settings||{}).company||'');
};
APP.waReceipt=function(pid){
  var d=APP.receiptData(pid); if(!d) return;
  var num=APP.waDigits(d.c?d.c.phone:'');
  if(!num || num.length<9){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  APP.openLink('https://wa.me/'+num+'?text='+encodeURIComponent(APP.waReceiptText(pid)));
};

/* ---------- pre-due reminders ---------- */
APP.preDueList=function(days){
  var d=days||APP.dueDays(), today=APP.today(), end=APP.addDays(today,d), out=[];
  APP.openInstallments().forEach(function(x){
    if(x.due>=today && x.due<=end && x.amount>0.005) out.push(x);
  });
  out.sort(function(a,b){ return a.due<b.due?-1:(a.due>b.due?1:0); });
  return out;
};
APP.waDueText=function(cid, amount, due){
  var c=APP.customerOf(cid); if(!c) return '';
  return APP.waDueTemplate()
    .replace(/\{اسم\}/g, c.name||'')
    .replace(/\{المبلغ\}/g, APP.money(amount)+' ج.م')
    .replace(/\{تاريخ\}/g, APP.fmtDate(due))
    .replace(/\{الشركة\}/g, (APP.db.settings||{}).company||'');
};
APP.waDue=function(cid, amount, due){
  var c=APP.customerOf(cid); if(!c) return;
  var num=APP.waDigits(c.phone);
  if(!num || num.length<9){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  APP.openLink('https://wa.me/'+num+'?text='+encodeURIComponent(APP.waDueText(cid, amount, due)));
};
APP.preDueBlock=function(){
  var days=APP.dueDays(), list=APP.preDueList(days);
  var total=list.reduce(function(a,x){ return APP.round2(a+(+x.amount||0)); },0);
  var h='<div class="sectionhead"><h2>قبل الميعاد</h2></div>';
  h+='<div class="card" style="padding:11px 13px"><div style="font-size:11.5px;color:#3E4C43;line-height:1.7">'+
     list.length+' قسط مستحق خلال '+days+' أيام — بإجمالي '+APP.money(total)+' ج.م. الزرار بيبعت تذكير ودّي بالميعاد والمبلغ.</div></div>';
  if(!list.length) h+='<div class="card"><div class="empty">مفيش أقساط قريبة</div></div>';
  else h+='<div class="card">'+list.map(function(x){
    return '<div style="padding:11px 13px;border-bottom:1px solid #F1F4F1">'+
      '<div style="display:flex;align-items:center;gap:10px"><div class="av">'+APP.PERSON+'</div>'+
      '<div style="flex:1;min-width:0" onclick="APP.go(\'#/customer/'+x.cid+'\')"><div class="nm">'+APP.esc(x.name)+'</div>'+
      '<div class="meta">'+APP.esc(x.item||'')+' · قسط '+x.n+' · '+APP.fmtDate(x.due)+'</div></div>'+
      '<div class="amt" style="font-size:13px">'+APP.money(x.amount)+'</div></div>'+
      '<div style="display:flex;gap:6px;margin-top:8px">'+
        '<button class="m" onclick="APP.waDue(\''+x.cid+'\','+(+x.amount||0)+',\''+x.due+'\')">واتساب</button>'+
        '<button class="m" onclick="APP.go(\'#/customer/'+x.cid+'\')">الملف</button></div></div>';
  }).join('')+'</div>';
  return h;
};

/* ================= لوحة النهاردة ================= */
APP.todayRows=function(){
  var today=APP.today(), days=APP.dueDays(), end=APP.addDays(today,days);
  var all=APP.openInstallments(), due=[], over=[], soon=[];
  all.forEach(function(x){
    if(x.due<today) over.push(x);
    else if(x.due===today) due.push(x);
    else if(x.due<=end) soon.push(x);
  });
  var byDue=function(a,b){ return a.due<b.due?-1:(a.due>b.due?1:0); };
  over.sort(byDue); due.sort(function(a,b){ return a.name<b.name?-1:1; }); soon.sort(byDue);
  var sum=function(arr){ return arr.reduce(function(a,x){ return APP.round2(a+(+x.amount||0)); },0); };
  return {today:today, days:days, due:due, over:over, soon:soon,
          dueSum:sum(due), overSum:sum(over), soonSum:sum(soon)};
};
APP.todayRow=function(x, kind){
  var wa = kind==='over' ? 'APP.whatsapp(\''+x.cid+'\')' : 'APP.waDue(\''+x.cid+'\','+(+x.amount||0)+',\''+x.due+'\')';
  var chip = kind==='over' ? '<span class="chip r">'+Math.abs(x.late)+' يوم</span>'
           : (kind==='due' ? '<span class="chip y">النهاردة</span>' : '<span class="chip n">'+APP.fmtDate(x.due)+'</span>');
  return '<div style="padding:10px 13px;border-bottom:1px solid #F1F4F1">'+
    '<div style="display:flex;align-items:center;gap:10px"><div class="av">'+APP.PERSON+'</div>'+
    '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(x.name)+'</div>'+
    '<div class="meta">'+APP.esc(x.item||'')+' · قسط '+x.n+' · '+APP.fmtDate(x.due)+'</div></div>'+
    '<div style="text-align:left"><div class="amt" style="font-size:13px">'+APP.money(x.amount)+'</div>'+chip+'</div></div>'+
    '<div style="display:flex;gap:6px;margin-top:8px">'+
      '<button class="m" onclick="'+wa+'">واتساب</button>'+
      '<button class="m" onclick="APP.callCustomer(\''+x.cid+'\')">اتصال</button>'+
      '<button class="m" onclick="APP.openPay(\''+x.kid+'\')">دفعة</button>'+
      '<button class="m" onclick="APP.go(\'#/customer/'+x.cid+'\')">الملف</button></div></div>';
};
APP.VIEWS.today=function(){
  var t=APP.todayRows();
  var h=APP.header({back:'APP.go(\'#/home\')', title:'النهاردة', sub:APP.fmtDate(t.today)+' · '+APP.dayName(t.today)});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi gold"><div class="lbl">مستحق اليوم</div><div class="val">'+APP.money(t.dueSum)+'</div><div class="note">'+t.due.length+' قسط</div></div>'+
     '<div class="kpi red"><div class="lbl">متأخر</div><div class="val">'+APP.money(t.overSum)+'</div><div class="note">'+t.over.length+' قسط</div></div>'+
     '<div class="kpi green"><div class="lbl">قبل الميعاد ('+t.days+' أيام)</div><div class="val">'+APP.money(t.soonSum)+'</div><div class="note">'+t.soon.length+' قسط</div></div>'+
     '</div>';
  var bds=APP.upcomingBirthdays(14);
  if(bds.length){
    h+='<div class="sectionhead"><h2>أعياد ميلاد (١٤ يوم)</h2></div><div class="card">'+
      bds.map(function(x){
        return '<div class="row"><div class="av">'+APP.PERSON+'</div>'+
          '<div><div class="nm">'+(x.c.vip?'<span class="vipstar">★</span>':'')+APP.esc(x.c.name)+'</div><div class="meta">'+
          (x.b.today?'عيد ميلاده النهاردة 🎂':(APP.fmtDate(x.b.next)+' · '+APP.daysLeftTxt(x.b.days)))+'</div></div>'+
          '<div class="end"><span class="chip y">'+x.b.age+' سنة</span></div>'+
          '<button class="paybtn" onclick="APP.birthdayGreet(\''+x.c.id+'\')">تهنئة</button></div>';
      }).join('')+'</div>';
  }
  h+='<div class="sectionhead"><h2>مستحق اليوم</h2></div>';
  h+= t.due.length ? '<div class="card">'+t.due.map(function(x){ return APP.todayRow(x,'due'); }).join('')+'</div>'
                   : '<div class="card"><div class="empty">مفيش أقساط مستحقة النهاردة</div></div>';
  h+='<div class="sectionhead"><h2>متأخرات</h2></div>';
  h+= t.over.length ? '<div class="card">'+t.over.slice(0,60).map(function(x){ return APP.todayRow(x,'over'); }).join('')+'</div>'
                    : '<div class="card"><div class="empty">مفيش متأخرات</div></div>';
  if(t.over.length>60) h+='<div style="font-size:11px;color:#8A968D;margin:7px 3px">وباقي '+(t.over.length-60)+' قسط متأخر — من كشف المتأخرين.</div>';
  h+='<div class="sectionhead"><h2>قبل الميعاد ('+t.days+' أيام)</h2></div>';
  h+= t.soon.length ? '<div class="card">'+t.soon.map(function(x){ return APP.todayRow(x,'soon'); }).join('')+'</div>'
                    : '<div class="card"><div class="empty">مفيش أقساط قريبة</div></div>';
  var _pr=APP.promiseTodayRows();
  if(_pr.late.length || _pr.today.length){
    h+='<div class="sectionhead"><h2>وعود السداد</h2></div><div class="card">'+
      _pr.late.concat(_pr.today).map(function(w){
        var c=APP.customerOf(w.customerId)||{name:''};
        var late=APP.promiseStatus(w)==='late';
        return '<div class="row"><div class="av">'+APP.PERSON+'</div>'+
          '<div><div class="nm">'+APP.esc(c.name)+'</div><div class="meta">'+(late?'وعد فات ميعاده ':'وعد النهاردة ')+APP.money(w.amount)+' · '+APP.fmtDate(w.date)+'</div></div>'+
          '<div class="end">'+(late?'<span class="chip r">فات</span>':'<span class="chip n">النهاردة</span>')+'</div>'+
          '<button class="paybtn" onclick="APP.openPayFromPromise(\''+w.id+'\')">دفع</button></div>';
      }).join('')+'</div>';
  }
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* وعود النهاردة واللي فاتت — للوحة النهاردة */
APP.promiseTodayRows=function(){
  var today=APP.today(), late=[], due=[];
  (APP.db.promises||[]).forEach(function(w){
    if(w.status!=='open') return;
    var st=APP.promiseStatus(w);
    if(st==='late') late.push(w);
    else if(w.date===today) due.push(w);
  });
  late.sort(function(a,b){ return a.date<b.date?-1:1; });
  return {late:late, today:due};
};
APP.openPayFromPromise=function(id){
  var w=(APP.db.promises||[]).filter(function(x){ return x.id===id; })[0]; if(!w) return;
  APP.openPay(w.contractId||null, null);
};

/* ================= زرار اتصال ================= */
APP.callCustomer=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var num=APP.waDigits(c.phone);
  if(!num || num.length<9){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  APP.openLink('tel:+'+num);
};

/* ================= طباعة + إرسال كصورة لأي شاشة فيها جدول ================= */
APP.screenDoc=function(){
  var app=document.getElementById('app'); if(!app) return null;
  var tb=app.querySelector('.scroll table'); if(!tb) return null;
  var heads=[].map.call(tb.querySelectorAll('thead th'), function(th){ return (th.innerText||'').trim(); });
  var keep=[]; heads.forEach(function(h,i){ if(h) keep.push(i); });
  if(!keep.length) return null;
  var cols=keep.map(function(i){ return {h:heads[i], w:2, num:(i>0)}; });
  var rows=[].map.call(tb.querySelectorAll('tbody tr'), function(tr){
    var tds=[].map.call(tr.querySelectorAll('td'), function(td){ return (td.innerText||'').trim(); });
    return keep.map(function(i){ return tds[i]||''; });
  }).filter(function(r){ return r.join('').trim().length; });
  if(!rows.length) return null;
  var h1=app.querySelector('.topbar h1');
  return {title:(h1?h1.innerText.trim():'تقرير'), meta:[['التاريخ', APP.fmtDate(APP.today())]],
          table:{cols:cols, rows:rows}};
};
APP.printScreenDoc=function(){
  var m=APP.screenDoc(); if(!m){ APP.toast('مفيش جدول في الشاشة'); return; }
  var html=APP.docHtml(m);
  if(window.A && A.printHtml){ A.printHtml(html); return; }
  var w=window.open('','_blank'); if(!w){ APP.toast('الطباعة غير متاحة'); return; }
  w.document.write(html); w.document.close(); setTimeout(function(){ w.print(); },400);
};
APP.imgScreenDoc=function(){
  var m=APP.screenDoc(); if(!m){ APP.toast('مفيش جدول في الشاشة'); return; }
  APP.docImage(m, function(dataUrl){
    try{ if(window.A && A.shareImage) A.shareImage(dataUrl); else APP.toast('المشاركة على الأندرويد بس'); }catch(e){}
  });
};
var _renderBase=APP.render;
APP.render=function(inner, active){
  _renderBase(inner, active);
  try{
    var app=document.getElementById('app'); if(!app) return;
    if(app.querySelector('.doc-pair')) return;
    if(app.querySelector('.paper')) return;
    if(!app.querySelector('.scroll table')) return;
    var sc=app.querySelector('.scroll'); if(!sc) return;
    var d=document.createElement('div'); d.className='doc-pair';
    d.innerHTML='<div style="display:flex;gap:8px;margin:12px 0 4px">'+
      '<button class="btn ghost" style="flex:1" onclick="APP.printScreenDoc()">طباعة</button>'+
      '<button class="btn" style="flex:1" onclick="APP.imgScreenDoc()">إرسال كصورة</button></div>';
    sc.appendChild(d);
  }catch(e){}
};

/* ================= ملخص اليوم للإشعار ================= */
APP.dailySummaryText=function(){
  var t=APP.todayRows(), L=[];
  L.push('مستحق اليوم: '+t.due.length+' قسط — '+APP.money(t.dueSum)+' ج.م');
  if(t.over.length) L.push('متأخر: '+t.over.length+' قسط — '+APP.money(t.overSum)+' ج.م');
  if(t.soon.length) L.push('خلال '+t.days+' أيام: '+t.soon.length+' قسط — '+APP.money(t.soonSum)+' ج.م');
  var nd=APP.nearDoneContracts();
  if(nd.length) L.push('عقود قربت تخلص: '+nd.length+' — '+nd.slice(0,3).map(function(x){ return (x.c?x.c.name:'')+' ('+(x.left===1?'آخر قسط':'باقي قسطين')+')'; }).join(' · '));
  return L.join('\n');
};
APP.pushDailySummary=function(){
  try{ if(window.A && A.saveDailySummary) A.saveDailySummary(APP.dailySummaryText()); }catch(e){}
};

/* ================= تجميد عقد وتشغيله تاني ================= */
APP.freezeContract=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  if(k.freezeFrom){ APP.toast('العقد مجمّد بالفعل'); return; }
  var o=APP.payOwner?null:null, c=APP.customerOf(k.customerId);
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>تجميد العقد</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c?c.name:'')+' · '+APP.esc(k.item||'عقد')+'</div>'+
    '<div class="meta" style="margin-top:5px">هيتوقف احتساب التأخير والأقساط من النهاردة، ومش هيظهر في التذكيرات ولا في لوحة النهاردة. لما تشغّله تاني، كل الأقساط الجاية بتترحّل بعدد أيام التجميد.</div></div>'+
    '<button class="btn" onclick="APP.doFreeze(\''+kid+'\')">تأكيد التجميد</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(d);
};
APP.doFreeze=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var c=APP.customerOf(k.customerId);
  k.freezeFrom=APP.today();
  if(APP.audit) APP.audit('تجميد عقد', (c?c.name:'')+' — '+(k.item||'عقد')+' · من '+APP.fmtDate(k.freezeFrom), null, {k:k.id, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast('اتجمّد العقد'); APP.route();
};
APP.unfreezeContract=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k||!k.freezeFrom) return;
  var c=APP.customerOf(k.customerId);
  var days=Math.max(0, APP.diffDays(k.freezeFrom, APP.today()));
  k.shiftDays=(+k.shiftDays||0)+days;
  var from=k.freezeFrom; delete k.freezeFrom;
  if(APP.audit) APP.audit('تشغيل عقد', (c?c.name:'')+' — '+(k.item||'عقد')+' · اتجمّد من '+APP.fmtDate(from)+' واترحّل '+days+' يوم', null, {k:k.id, c:k.customerId});
  APP.save(); APP.closeOverlay(); APP.toast('العقد رجع شغال — اترحّل '+days+' يوم'); APP.route();
};

/* ================= صورة الإيصال الورقي مع الدفعة ================= */
APP.paymentPhotos=function(pid){
  var p=APP.payById(pid); if(!p) return '';
  var ph=p.photos||[];
  var h='<div class="methods" style="margin-top:8px">'+
    '<button class="m" onclick="APP.capturePhoto(\'p\',\''+pid+'\')">صوّر الإيصال الورقي</button>'+
    '<button class="m" onclick="APP.addPhoto(\'p\',\''+pid+'\')">من الجاليري</button></div>';
  if(ph.length) h+='<div class="card" style="padding:8px;display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">'+
    ph.map(function(x){ return '<img src="'+x+'" onclick="APP.viewPhoto(\''+x+'\')" style="width:96px;height:96px;object-fit:cover;border-radius:10px">'; }).join('')+'</div>';
  return h;
};

/* ================= كشوف حسابات كل العملاء في ملف واحد ================= */
APP.allStatementsRows=function(){
  var rows=[];
  APP.db.customers.forEach(function(c){
    APP.contractsOf(c.id).forEach(function(k){
      var ks=APP.contractState(k);
      rows.push([c.name, k.item||'عقد', APP.fmtDate(k.date), APP.round2(ks.total), ks.paid, ks.balance]);
    });
  });
  rows.sort(function(a,b){ return (b[5]-a[5]) || (a[0]<b[0]?-1:(a[0]>b[0]?1:0)); });
  return rows;
};
APP.stRows=function(){
  return APP.lsFilter('st', APP.allStatementsRows(), function(r,q){ return APP.nameMatch(r[0]||'', '', q) || APP.nameMatch(r[1]||'', '', q); });
};
APP.stListHtml=function(){
  var rows=APP.stRows();
  var q=APP.lsGet('st').trim();
  var head=APP.lsNote('st', rows.length, 'عقد');
  if(!rows.length) return head+'<div class="card"><div class="empty">'+(q?'مفيش عقود مطابقة للبحث':'مفيش عقود')+'</div></div>';
  return head+'<div class="card"><table><thead><tr><th>العميل</th><th>الصنف</th><th>بداية العقد</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>'+
    rows.map(function(r){
      return '<tr><td>'+APP.esc(r[0])+'</td><td>'+APP.esc(r[1])+'</td><td class="num">'+r[2]+'</td>'+
        '<td class="num">'+APP.money(r[3])+'</td><td class="num">'+APP.money(r[4])+'</td><td class="num" style="font-weight:700">'+APP.money(r[5])+'</td></tr>';
    }).join('')+'</tbody></table></div>';
};
APP.lsHtml('st', APP.stListHtml);
APP.VIEWS.repStatements=function(){
  var rows=APP.allStatementsRows();
  var st=APP.stats();
  var body='<div class="grid">'+
    '<div class="kpi green"><div class="lbl">إجمالي المتبقي</div><div class="val">'+APP.money(st.balance)+'</div><div class="note">'+APP.db.customers.length+' عميل</div></div>'+
    '<div class="kpi"><div class="lbl">إجمالي العقود</div><div class="val">'+APP.money(st.totalSold)+'</div><div class="note">'+rows.length+' عقد</div></div>'+
    '</div>';
  body+='<div class="sectionhead"><h2>كل العقود</h2></div>';
  body+=APP.lsBox('st','ابحث باسم العميل أو الصنف');
  body+='<div id="st-list">'+APP.stListHtml()+'</div>';
  body+='<button class="btn" onclick="APP.printDoc(\'allstatements\')">طباعة كشوف الحسابات</button>';
  body+='<button class="btn ghost" onclick="APP.imgAllStatements()">إرسال كصورة</button>';
  body+='<button class="btn ghost" onclick="APP.exportAllStatements()">تصدير Excel</button>';
  body+='<div style="height:14px"></div>';
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'كشوف حسابات العملاء', sub:rows.length+' عقد · '+APP.db.customers.length+' عميل'});
  APP.render(h+'<div class="scroll">'+body+'</div>',null);
};
APP.imgAllStatements=function(cb){
  var m=APP.docModel('allstatements'); if(!m){ APP.toast('مفيش بيانات'); return; }
  APP.docImage(m, cb||function(dataUrl){ try{ if(window.A && A.shareImage) A.shareImage(dataUrl); }catch(e){} });
};
APP.exportAllStatements=function(){
  var rows=APP.allStatementsRows();
  APP.exportSheets([{name:'كشوف الحسابات', title:'كشوف حسابات العملاء — '+APP.db.settings.company,
    cols:[{h:'العميل',w:24},{h:'الصنف',w:22},{h:'التاريخ',w:12},{h:'الإجمالي',w:14},{h:'المدفوع',w:14},{h:'المتبقي',w:14}],
    rows:rows}], 'Taysir-كشوف-الحسابات-'+APP.today()+'.xlsx');
};

})();
