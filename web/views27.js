/* توزيع مواعيد الدفعات القديمة: معاينة قابلة للمراجعة قبل التسجيل. */
(function(){
'use strict';
var APP=window.APP;
function okDate(d){ return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&APP.iso(APP.parse(d))===d; }
function noDate(p){return p.date===null||p.date===undefined||String(p.date).trim()==='';}
function safeId(s){return typeof s==='string'&&/^[\w-]{1,72}$/.test(s);}
function locked(d){return okDate(d)&&APP.isYearLocked(APP.yearOf(d));}
function label(g){ return (g.customer||'عميل')+' · '+(g.item||'عقد'); }
function cents(v){return Math.round((+v||0)*100);}
APP.missingPayDatesPlan=function(){
  var db=APP.db, byId=Object.create(null), groups=Object.create(null), counts=Object.create(null), payIds=Object.create(null), today=APP.today();
  var out={rows:[],groups:[],missing:0,missingAmount:0,missingContracts:0,skipped:0,stops:[]};
  (db.contracts||[]).forEach(function(k){if(!k)return;byId[k.id]=k;counts[k.id]=(counts[k.id]||0)+1;});
  (db.payments||[]).forEach(function(p){
    if(!p) return; (groups[p.contractId]||(groups[p.contractId]=[])).push(p); payIds[p.id]=(payIds[p.id]||0)+1;
  });
  Object.keys(groups).forEach(function(id){
    var k=byId[id], pays=groups[id], missing=pays.filter(noDate); if(!missing.length) return;
    out.missing+=missing.length; out.missingAmount+=missing.reduce(function(a,p){return a+cents(p.amount);},0); out.missingContracts++;
    var cust=k&&APP.customerOf(k.customerId), g={id:id,item:k&&k.item,customer:cust&&cust.name,date:k&&k.date||'',rows:[],missing:missing.length,blocked:[]};
    function block(p,why){g.blocked.push({id:p.id,amount:+p.amount||0,why:why});out.skipped++;}
    if(!k||counts[id]!==1||!safeId(id)||!okDate(k.date)||locked(APP.regDateOf(k))||k.cancelled){
      var why=!k||counts[id]!==1?'العقد غير موجود أو مكرر':!okDate(k.date)?'اكتب تاريخ البيع في ملف العقد الأول':k.cancelled?'العقد ملغي':'العقد في سنة مقفولة أو غير صالح للتعديل';
      missing.forEach(function(p){block(p,why);});out.stops.push(g); return;
    }
    var sum=pays.reduce(function(n,p){return n+cents(p.amount);},0);
    var full=cents(k.total)>0&&sum===cents(k.total);
    g.full=full;
    var dates=(full?[]:APP.schedule(k)).filter(function(x){return okDate(x.due)&&x.due>=k.date;})
      .slice().sort(function(a,b){return a.due<b.due?-1:a.due>b.due?1:a.n-b.n;});
    var used=Object.create(null);
    if(!full) pays.filter(function(p){return okDate(p.date);}).forEach(function(p){
      for(var j=0;j<dates.length;j++){
        if(!used[j]&&p.date.slice(0,7)===dates[j].due.slice(0,7)){used[j]=true;break;}
      }
    });
    var j=0;
    missing.forEach(function(p){
      if(!safeId(p.id)||payIds[p.id]!==1){block(p,'معرّف الدفعة غير صالح أو مكرر');return;}
      if(!full){while(used[j])j++;}
      var inst=full?null:dates[j++], day=full?k.date:(inst&&inst.due);
      if(!day){block(p,'مفيش موعد كفاية في جدول العقد');return;}
      if(day>today){block(p,'التاريخ المقترح لسه مجاش');return;}
      if(locked(day)){block(p,'التاريخ المقترح في سنة مقفولة');return;}
      var r={id:p.id,k:id,c:k.customerId,old:p.date,day:day,n:inst&&inst.n,amount:p.amount,method:p.method,sale:k.date};
      g.rows.push(r);out.rows.push(r);
    });
    if(g.rows.length) out.groups.push(g);
    if(g.blocked.length) out.stops.push(g);
  });
  out.missingAmount/=100;
  return out;
};
function samePlan(a,b){return JSON.stringify(a.rows)===JSON.stringify(b.rows)&&JSON.stringify(a.stops)===JSON.stringify(b.stops);}
function setDate(p,row,day,action){
  var before={date:p.date==null?'':p.date,amount:p.amount,method:p.method};
  if(day===undefined) delete p.date; else p.date=day;
  var after={date:p.date==null?'':p.date,amount:p.amount,method:p.method};
  if(APP.logPayEdit) APP.logPayEdit(p,before,after);
  if(APP.audit) APP.audit(action, 'دفعة '+p.id+' · '+APP.money(p.amount)+' · '+(before.date?APP.fmtDate(before.date):'بدون تاريخ')+' ← '+(after.date?APP.fmtDate(after.date):'بدون تاريخ'),p.id,{p:p.id,k:row.k,c:row.c});
}
APP.commitMissingPayDates=function(ack){
  var shown=APP._missingDatesPreview, now=APP.missingPayDatesPlan();
  if(!shown||!samePlan(shown,now)){APP.toast('البيانات اتغيرت؛ راجع المعاينة الجديدة');APP.VIEWS.missingPayDates();return false;}
  if(!shown.rows.length) return false;
  if(!ack){
    APP.askBox('توزيع تواريخ الدفعات','توافق تحفظ '+shown.rows.length+' تاريخ مقترح على '+shown.groups.length+' عقد؟ مبالغ الدفعات هتفضل زي ما هي.',
      function(){ APP.commitMissingPayDates(true); }, 'احفظ التواريخ');
    return true;
  }
  shown.rows.forEach(function(r){ var p=APP.payById(r.id); setDate(p,r,r.day,'توزيع تاريخ دفعة ناقص'); r.editCount=(p.edits||[]).length; });
  APP._undoMissingDates={db:APP.db,rows:shown.rows};
  APP.save();APP.toast('اتحفظ '+shown.rows.length+' تاريخ');APP.VIEWS.missingPayDates();return true;
};
APP.undoMissingPayDates=function(ack){
  var u=APP._undoMissingDates;
  if(!u||u.db!==APP.db||u.rows.some(function(r){
    var p=APP.payById(r.id), k=(APP.db.contracts||[]).filter(function(x){return x.id===r.k;})[0];
    return !p||!k||p.contractId!==r.k||p.date!==r.day||p.amount!==r.amount||p.method!==r.method||k.date!==r.sale||(p.edits||[]).length!==r.editCount||locked(r.day)||locked(APP.regDateOf(k));
  })){APP.toast('مش ممكن نتراجع؛ حركة اتعدلت أو السنة اتقفلت'); return false;}
  if(!ack){
    APP.askBox('تراجع عن التوزيع','ترجع آخر توزيع وتخلي تواريخ '+u.rows.length+' دفعة فاضية زي الأول؟',
      function(){ APP.undoMissingPayDates(true); }, 'تراجع');
    return true;
  }
  u.rows.forEach(function(r){setDate(APP.payById(r.id),r,r.old,'تراجع عن توزيع تاريخ دفعة');});
  APP._undoMissingDates=null;APP.save();APP.toast('اتلغى آخر توزيع');APP.VIEWS.missingPayDates();return true;
};
APP.VIEWS.missingPayDates=function(){
  var p=APP.missingPayDatesPlan();APP._missingDatesPreview=p;
  var h=APP.header({back:'APP.go(\'#/reports\')',title:'وزّع التواريخ الناقصة',sub:'معاينة قبل الحفظ'});
  h+='<div class="scroll"><div class="card" style="padding:12px 14px"><div class="nm">دي تواريخ مقترحة، مش إثبات لمواعيد التحصيل الفعلية</div><div class="meta" style="margin-top:4px;line-height:1.75">هنغيّر تاريخ الدفعة بس. التواريخ بتدخل في التقارير والخزنة بعد الحفظ. الدفعات المتأرخة مش هتتغير.</div></div>'+
    '<div class="grid"><div class="kpi green"><div class="lbl">دفعات هتتظبط</div><div class="val">'+p.rows.length+'</div><div class="note">على '+p.groups.length+' عقد</div></div><div class="kpi"><div class="lbl">دفعات هتفضل زي ما هي</div><div class="val">'+p.skipped+'</div><div class="note">من '+p.missing+' دفعة بدون تاريخ</div></div></div>';
  if(p.stops.length) h+='<div class="sectionhead"><h2>محتاجة مراجعة</h2></div>'+p.stops.map(function(g){
    var reasons=Object.create(null);g.blocked.forEach(function(x){reasons[x.why]=(reasons[x.why]||0)+1;});
    var action=g.blocked.some(function(x){return x.why==='اكتب تاريخ البيع في ملف العقد الأول';})&&safeId(g.id)?'<button class="m" data-k="'+APP.esc(g.id)+'" onclick="APP.openMissingPayContract(this.dataset.k)">افتح تعديل العقد</button>':'';
    return '<div class="card" style="padding:9px 12px"><div class="nm">'+APP.esc(label(g))+'</div><div class="meta">'+Object.keys(reasons).map(function(t){return reasons[t]+' دفعة · '+APP.esc(t);}).join('<br>')+'</div>'+action+'</div>';
  }).join('');
  if(p.rows.length){
    h+='<button class="btn" onclick="APP.commitMissingPayDates()">تأكيد وحفظ '+p.rows.length+' تاريخ</button>';
    h+='<div class="sectionhead"><h2>التواريخ المقترحة لكل دفعة</h2></div>';
    h+=p.groups.map(function(g,i){
      return '<details class="card" style="padding:10px 12px"'+(i===0?' open':'')+'><summary class="nm" style="cursor:pointer">'+APP.esc(label(g))+' · '+g.rows.length+' دفعة</summary><div class="meta" style="margin:4px 0 8px">'+(g.full?'المدفوع يساوي إجمالي العقد، التواريخ الناقصة على تاريخ البيع.':'توزيع على مواعيد الأقساط من بداية العقد.')+'</div><table><thead><tr><th>الدفعة</th><th>المبلغ</th><th>التاريخ المقترح</th></tr></thead><tbody>'+g.rows.map(function(r){
        return '<tr><td>'+APP.esc(r.id)+(r.n?' · قسط '+r.n:'')+'</td><td class="num">'+APP.money(r.amount)+'</td><td class="num">'+APP.fmtDate(r.day)+'</td></tr>';
      }).join('')+'</tbody></table></details>';
    }).join('');
  }else h+='<div class="card"><div class="empty">مفيش تواريخ جاهزة للتوزيع</div></div>';
  if(APP._undoMissingDates&&APP._undoMissingDates.db===APP.db)h+='<button class="btn ghost" onclick="APP.undoMissingPayDates()">تراجع عن آخر توزيع (قبل إغلاق التطبيق)</button>';
  APP.render(h+'</div>',null);
};
APP.openMissingPayContract=function(kid){
  var k=safeId(kid)&&(APP.db.contracts||[]).filter(function(x){return x.id===kid;})[0];
  if(!k||okDate(k.date)||locked(APP.regDateOf(k))) return;
  var c=APP.customerOf(k.customerId), ov=document.createElement('div');ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>إدخال تاريخ البيع</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc((c?c.name:'')+' · '+(k.item||'عقد'))+'</div><div class="meta">اختار تاريخ البيع الفعلي من العقد أو الإيصال. مش هنغيّر مبلغ العقد أو أي دفعة.</div></div>'+
    '<div class="inp"><label>تاريخ البيع الفعلي</label><input id="missing-k-date" type="date" max="'+APP.today()+'"></div>'+
    '<button class="btn" data-k="'+APP.esc(kid)+'" onclick="APP.saveMissingSaleDate(this.dataset.k)">حفظ تاريخ البيع</button><button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
};
APP.saveMissingSaleDate=function(kid, ack){
  var k=safeId(kid)&&(APP.db.contracts||[]).filter(function(x){return x.id===kid;})[0], el=document.getElementById('missing-k-date'), d=el&&el.value;
  if(!k||okDate(k.date)||!okDate(d)||d>APP.today()){APP.toast('اختار تاريخ بيع فعلي صحيح');return false;}
  if(locked(APP.regDateOf(k))||locked(d)){APP.toast('السنة مقفولة، التاريخ ما اتغيرش');return false;}
  if(!ack){
    APP.askBox('تاريخ البيع الفعلي','تأكد إن '+APP.fmtDate(d)+' هو تاريخ البيع الفعلي. نحفظه؟',
      function(){ APP.saveMissingSaleDate(kid, true); }, 'احفظ');
    return true;
  }
  k.date=d;
  if(APP.audit) APP.audit('استكمال تاريخ بيع عقد','بدون تاريخ ← '+APP.fmtDate(d),null,{k:k.id,c:k.customerId});
  APP.save();APP.closeOverlay();APP.VIEWS.missingPayDates();return true;
};

/* ============================================================
   دفعات بدون تاريخ: شاشة واحدة تظبط كل دفعة بإيدها — من غير تصدير ولا استيراد
   ============================================================ */
APP.undatedPays=function(){
  var byId=Object.create(null), groups=Object.create(null), out={count:0, amount:0, groups:[]};
  (APP.db.contracts||[]).forEach(function(k){ byId[k.id]=k; });
  (APP.db.payments||[]).forEach(function(p){
    if(!p || APP.dateOK(p.date)) return;
    (groups[p.contractId]||(groups[p.contractId]=[])).push(p);
  });
  Object.keys(groups).forEach(function(kid){
    var k=byId[kid], c=k?APP.customerOf(k.customerId):null, rows=groups[kid];
    var sum=0; rows.forEach(function(p){ sum=APP.round2(sum+(+p.amount||0)); });
    out.count+=rows.length; out.amount=APP.round2(out.amount+sum);
    rows.sort(function(a,b){ return String(a.createdAt||'').localeCompare(String(b.createdAt||'')); });
    out.groups.push({k:k, c:c, rows:rows, sum:sum,
      kDate:(k&&APP.dateOK(k.date))?k.date:null,
      kNoDate:!(k&&APP.dateOK(k.date)),
      locked:(k&&APP.isYearLocked(APP.yearOf(APP.regDateOf(k))))||false});
    var g=out.groups[out.groups.length-1];
    g.settle=(g.locked && g.kDate)? APP.settleDate(g.kDate) : null;
  });
  out.groups.sort(function(a,b){ return b.sum-a.sum; });
  return out;
};
/* الحالة اللي بتتأثر بالتواريخ — بتتحسب من جديد كل رندر */
APP.nodateState=function(){
  var st={cash:0, y2026:0, net2026:0};
  try{ st.cash=APP.cashLedger().balance; }catch(e){}
  try{ var y=APP.yearStats(APP.yearOf(APP.today())); st.y2026=y.realized||0; st.net2026=APP.round2((y.realized||0)-(y.expenses||0)); }catch(e){}
  return st;
};
/* قرار أحمد: الدفعة اللي تاريخها في سنة مقفولة بتتسجل تسوية على أول سنة مفتوحة بعدها
   (1/1 من السنة المفتوحة) — مش بتتقفل جوه السنة القديمة ومش بتترفض. */
APP.settleDate=function(day){
  var y=APP.yearOf(day)||APP.yearOf(APP.today());
  for(var i=0;i<12;i++){ if(!APP.isYearLocked(y)) return y+'-01-01'; y++; }
  return APP.today();
};
APP.setPayDate=function(pid, day, ack){
  var p=APP.payById(pid); if(!p){ APP.toast('الدفعة مش موجودة'); return; }
  if(!APP.dateOK(day)){ APP.toast('اختار تاريخ صحيح (يوم/شهر/سنة)'); return; }
  if(day>APP.today()){ APP.toast('التاريخ بعد النهاردة — صحّحه'); return; }
  var k=(APP.db.contracts||[]).filter(function(x){ return x.id===p.contractId; })[0];
  /* سنة مقفولة: التاريخ بيتحوّل لتسوية على أول سنة مفتوحة */
  var locked=APP.isYearLocked(APP.yearOf(day)) || (k && APP.isYearLocked(APP.yearOf(APP.regDateOf(k))));
  var use=locked? APP.settleDate(day) : day;
  var before=p.date||'';
  if(before===use){ APP.toast('التاريخ زي ما هو'); return; }
  if(!ack){
    var c=k?APP.customerOf(k.customerId):null;
    APP.askBox(locked?'تاريخ الدفعة — تسوية':'تاريخ الدفعة',
      (c?c.name:'')+' · '+(k?(k.item||'عقد'):'')+'\n'+APP.money(p.amount)+' — التاريخ هيتحفظ '+APP.fmtDate(use)+'.\n'+
      (locked? ('سنة '+APP.yearOf(day)+' مقفولة، فالدفعة هتتسجل تسوية على '+APP.yearOf(use)+' (مش جوه السنة القديمة).\n')
             : '')+
      'الدفعة هتدخل الخزنة والتقفيل على التاريخ ده.',
      function(){ APP.setPayDate(pid, day, true); }, 'احفظ التاريخ');
    return;
  }
  var log=(p.edits||[]).slice();
  log.push({ts:new Date().toISOString(), from:before, to:use, why:(locked?'تسوية على سنة مفتوحة':'استكمال تاريخ دفعة'), orig:day});
  p.edits=log;
  p.date=use;
  if(locked) p.settleFrom=day;
  if(APP.logPayEdit) { try{ APP.logPayEdit(p,{date:before,amount:p.amount,method:p.method},{date:day,amount:p.amount,method:p.method}); }catch(e){} }
  if(APP.audit) APP.audit(locked?'تسوية دفعة بدون تاريخ':'استكمال تاريخ دفعة',
    (k?(APP.customerOf(k.customerId)||{}).name+' — '+(k.item||'عقد')+' · ':'')+APP.money(p.amount)+': من غير تاريخ ← '+APP.fmtDate(use)+
    (locked? (' (تسوية على '+APP.yearOf(use)+' — التاريخ الأصلي '+APP.fmtDate(day)+' في سنة مقفولة)'):''), p.id, {p:p.id, k:p.contractId, c:k?k.customerId:null});
  APP.save();
  APP.toast('اتحفظ '+APP.fmtDate(use)+' — الدفعة دخلت الحسابات'+(locked?' كتسوية '+APP.yearOf(use):''));
  APP.VIEWS.noDatePays();
};
APP.setAllPayDatesForContract=function(kid, ack){
  var k=(APP.db.contracts||[]).filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  if(!APP.dateOK(k.date)){ APP.toast('العقد مالوش تاريخ بداية — اكتب تاريخ العقد الأول'); return; }
  var rows=(APP.db.payments||[]).filter(function(p){ return p.contractId===kid && !APP.dateOK(p.date); });
  if(!rows.length){ APP.toast('مفيش دفعات بدون تاريخ على العقد ده'); return; }
  var locked=APP.isYearLocked(APP.yearOf(APP.regDateOf(k))) || APP.isYearLocked(APP.yearOf(k.date));
  var use=locked? APP.settleDate(k.date) : k.date;
  var sum=0; rows.forEach(function(p){ sum=APP.round2(sum+(+p.amount||0)); });
  if(!ack){
    APP.askBox(locked?'حط تاريخ العقد — تسوية':'حط تاريخ العقد',
      rows.length+' دفعة بإجمالي '+APP.money(sum)+' ج.م هيتحط عليهم تاريخ '+APP.fmtDate(use)+'.\n'+
      (locked? ('سنة العقد '+APP.yearOf(k.date)+' مقفولة، فالدفعات هتتسجل تسوية على '+APP.yearOf(use)+' — مش جوه السنة القديمة.\n'):'')+
      'المبالغ مش هتتغير — التواريخ بس.',
      function(){ APP.setAllPayDatesForContract(kid, true); }, 'احفظ');
    return;
  }
  var c=APP.customerOf(k.customerId);
  rows.forEach(function(p){
    var before=p.date||'';
    p.date=use;
    if(locked) p.settleFrom=k.date;
    var log=(p.edits||[]).slice();
    log.push({ts:new Date().toISOString(), from:before, to:use, why:(locked?'تسوية على سنة مفتوحة':'تاريخ العقد'), orig:k.date});
    p.edits=log;
    if(APP.logPayEdit){ try{ APP.logPayEdit(p,{date:before,amount:p.amount,method:p.method},{date:use,amount:p.amount,method:p.method}); }catch(e){} }
  });
  if(APP.audit) APP.audit(locked?'تسوية دفعات بدون تاريخ':'استكمال تواريخ دفعات', (c?c.name:'')+' — '+(k.item||'عقد')+': '+rows.length+' دفعة بإجمالي '+APP.money(sum)+' على تاريخ '+APP.fmtDate(use)+(locked?(' (تسوية على '+APP.yearOf(use)+')'):''), null, {k:k.id, c:k.customerId});
  APP.save();
  APP.toast('اتحفظ '+rows.length+' تاريخ'+(locked?(' كتسوية '+APP.yearOf(use)):''));
  APP.VIEWS.noDatePays();
};
APP.saveNoDateRow=function(pid){
  var el=document.getElementById('nd-'+pid);
  APP.setPayDate(pid, el?el.value:'');
};
APP.openContractForDate=function(kid){
  APP.editContract(kid);
};
APP.VIEWS.noDatePays=function(){
  var d=APP.undatedPays(), st=APP.nodateState();
  var ready={n:0,sum:0}, lockY={n:0,sum:0}, noK={n:0,sum:0};
  d.groups.forEach(function(g){
    var t=(g.kNoDate?noK:(g.locked?lockY:ready));
    t.n+=g.rows.length; t.sum=APP.round2(t.sum+g.sum);
  });
  var h=APP.header({back:'APP.go(\'#/warnings\')', title:'دفعات بدون تاريخ',
    sub: d.count? (d.count+' دفعة · '+APP.money(d.amount)+' ج.م') : 'مفيش دفعات بدون تاريخ'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:12px 13px"><div class="nm">التاريخ هو اللي بيحط الدفعة في الخزنة والتقفيل</div>'+
     '<div class="meta" style="line-height:1.9">كل دفعة من غير تاريخ مش بتدخل الخزنة ولا تقفيل الشهر ولا تقفيل السنة ولا تقسيم أرباح المساهمين. اكتب التاريخ هنا لكل دفعة (أو حط تاريخ العقد لكل دفعات العقد مرة واحدة) — المبالغ مش هتتغير، والحسابات بتتعاد على طول.</div>'+
     '<div class="tt" style="margin-top:8px"><span>الخزنة دلوقتي</span><b>'+APP.money(st.cash)+'</b></div>'+
     '<div class="tt"><span>محصّل '+APP.yearOf(APP.today())+'</span><b>'+APP.money(st.y2026)+'</b></div>'+
     '<div class="tt"><span>صافي '+APP.yearOf(APP.today())+' بعد المصروفات</span><b>'+APP.money(st.net2026)+'</b></div>'+
     (ready.n? '<div class="tt" style="margin-top:7px"><span>جاهزة للتأريخ دلوقتي</span><b style="color:#1B6B3A">'+ready.n+' · '+APP.money(ready.sum)+'</b></div>':'')+
     (lockY.n? '<div class="tt"><span>على عقود سنة مقفولة (تسوية)</span><b style="color:#8A5A00">'+lockY.n+' · '+APP.money(lockY.sum)+'</b></div>':'')+
     (noK.n? '<div class="tt"><span>عقودها من غير تاريخ</span><b style="color:#B3261E">'+noK.n+' · '+APP.money(noK.sum)+'</b></div>':'')+
     '</div>';
  if(!d.count){
    h+='<div class="card"><div class="empty">كل الدفعات ليها تاريخ ✓</div></div>';
  } else {
    d.groups.forEach(function(g,gi){
      var nm=(g.c?g.c.name:'')+' · '+(g.k?(g.k.item||'عقد'):'عقد');
      h+='<details class="card" style="padding:11px 13px"'+(gi===0?' open':'')+'>'+
        '<summary class="nm" style="cursor:pointer">'+APP.esc(nm)+' · '+g.rows.length+' دفعة · '+APP.money(g.sum)+'</summary>'+
        '<div class="meta" style="margin:5px 0 8px;line-height:1.8">'+
          (g.k? ('تاريخ العقد: '+(g.kDate?APP.fmtDate(g.kDate):'<span style="color:#B3261E">مش متسجل — العقد نفسه محتاج تاريخ</span>')) : 'العقد مش موجود')+
          (g.locked? ' · <span style="color:#8A5A00">سنة العقد '+APP.yearOf(APP.regDateOf(g.k))+' مقفولة — هتتسجل تسوية '+APP.yearOf(g.settle)+'</span>':'')+
        '</div>'+
        (g.k && g.kDate && !g.locked? '<button class="m" style="width:100%;margin-bottom:8px" onclick="APP.setAllPayDatesForContract(\''+APP.esc(g.k.id)+'\')">حط تاريخ العقد ('+APP.fmtDate(g.kDate)+') على كل الدفعات دي</button>' : '')+
        (g.k && g.kNoDate? '<button class="m" style="width:100%;margin-bottom:8px" onclick="APP.openContractForDate(\''+APP.esc(g.k.id)+'\')">حط تاريخ العقد — افتح تعديل العقد</button>' : '')+
        (g.k && g.locked? '<button class="m" style="width:100%;margin-bottom:8px" onclick="APP.setAllPayDatesForContract(\''+APP.esc(g.k.id)+'\')">سجّلهم تسوية '+APP.yearOf(g.settle)+' ('+APP.fmtDate(g.settle)+') على كل الدفعات دي</button>' : '')+
        g.rows.map(function(p){
          var dis = g.kNoDate? ' disabled':'';
          return '<div style="display:flex;gap:7px;align-items:center;padding:7px 0;border-top:1px solid #F1F4F1">'+
            '<div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:600">'+APP.money(p.amount)+'</div>'+
            '<div class="meta" style="font-size:10px">'+(p.method?APP.esc(p.method):'بدون طريقة')+(p.note?(' · '+APP.esc(p.note)):'')+'</div></div>'+
            '<input id="nd-'+APP.esc(p.id)+'" type="date" max="'+APP.today()+'" value="'+(g.settle||g.kDate||'')+'" style="flex:0 0 150px;border:1px solid #E7ECE8;border-radius:10px;padding:8px;font-family:inherit;font-size:12px"'+dis+'>'+
            '<button class="m" onclick="APP.saveNoDateRow(\''+APP.esc(p.id)+'\')"'+dis+'>حفظ</button></div>';
        }).join('')+
        '</details>';
    });
    h+='<div style="font-size:10.5px;color:#8A968D;margin:10px 3px;line-height:1.8">كل تاريخ بيتسجل في سجل التعديلات باسم العميل والدفعة. الدفعة اللي على عقد سنة مقفولة بتتسجل تسوية على أول سنة مفتوحة (1/1) — مش جوه السنة القديمة.</div>';
  }
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

})();
