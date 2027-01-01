/* Al-Taysir — views: تقرير مخصص + تقرير الأقساط المتأجلة والمعدّلة */
(function(){
'use strict';
var APP=window.APP;

/* ================= تقرير مخصص ================= */
APP.CUSTOM_COLS=[
  {k:'name',    h:'العميل'},
  {k:'phone',   h:'التليفون'},
  {k:'area',    h:'المنطقة'},
  {k:'item',    h:'الصنف'},
  {k:'date',    h:'تاريخ بداية العقد'},
  {k:'regDate', h:'تاريخ التسجيل'},
  {k:'cash',    h:'سعر الكاش'},
  {k:'deposit', h:'المقدم'},
  {k:'markup',  h:'النسبة %'},
  {k:'months',  h:'عدد الأقساط'},
  {k:'total',   h:'إجمالي العقد'},
  {k:'paid',    h:'المدفوع'},
  {k:'balance', h:'المتبقي'},
  {k:'overdue', h:'متأخر'},
  {k:'nextDue', h:'القسط الجاي'},
  {k:'lastPay', h:'آخر دفعة'},
  {k:'status',  h:'الحالة'},
  {k:'vip',     h:'مميز'}
];
APP.custColsState=function(){
  var st=APP.db.settings.customReport;
  if(!st || typeof st!=='object') st={};
  if(!st.cols || !st.cols.length) st.cols=['name','item','total','paid','balance'];
  if(!st.filter || typeof st.filter!=='object') st.filter={status:'all',from:'',to:'',q:''};
  APP.db.settings.customReport=st;
  return st;
};
APP.custColToggle=function(k){
  var st=APP.custColsState(), i=st.cols.indexOf(k);
  if(i>=0){ if(st.cols.length===1){ APP.toast('لازم عمود واحد على الأقل'); return; } st.cols.splice(i,1); }
  else st.cols.push(k);
  APP.save(); APP.VIEWS.repCustom();
};
APP.custStatusSet=function(v){
  var st=APP.custColsState(); st.filter.status=v; APP.save(); APP.VIEWS.repCustom();
};
APP.custFilterSet=function(k,v){
  var st=APP.custColsState(); st.filter[k]=v; APP.save();
  APP.repCustomTable();   /* بدون إعادة رسم الشاشة — الكيبورد مبيقعش */
};
APP.customRows=function(){
  var st=APP.custColsState(), f=st.filter, out=[], q=(f.q||'').trim();
  APP.db.customers.forEach(function(c){
    var cs=APP.customerState(c), cls=APP.custClass(cs);
    cs.contracts.forEach(function(k){
      var ks=APP.contractState(k);
      var stt = k.cancelled ? 'ملغي' : (k.freezeFrom ? 'مجمّد' :
                (ks.overdue ? 'متأخر' : (ks.balance<=0.5 ? 'مسدد' : 'منتظم')));
      if(f.status==='late' && !(ks.overdue>0)) return;
      if(f.status==='bad' && cls.key!=='bad') return;
      if(f.status==='good' && cls.key!=='good') return;
      if(f.status==='paid' && ks.balance>0.5) return;
      if(f.from && (k.date||'')<f.from) return;
      if(f.to && (k.date||'')>f.to) return;
      if(q && (c.name||'').indexOf(q)<0 && (k.item||'').indexOf(q)<0 && (c.phone||'').indexOf(q)<0) return;
      out.push({
        name:c.name, phone:c.phone||'—', area:c.area||'—', vip:(c.vip?'★':''), item:k.item||'عقد',
        date:APP.fmtDate(k.date), regDate:APP.fmtDate(APP.regDateOf(k)), cash:APP.round2(k.cash), deposit:APP.round2(k.deposit),
        markup:+k.markup||0, months:+k.months||0, total:ks.total, paid:ks.paid,
        balance:ks.balance, overdue:ks.overdueAmt,
        nextDue: cs.nextUp ? APP.fmtDate(cs.nextUp) : (cs.next ? APP.fmtDate(cs.next) : '—'),
        lastPay: cs.lastPay ? APP.fmtDate(cs.lastPay.date) : '—',
        status:stt
      });
    });
  });
  out.sort(function(a,b){ return b.balance-a.balance; });
  return out;
};
APP.customSheet=function(){
  var st=APP.custColsState(), rows=APP.customRows();
  var cols=st.cols.map(function(k){
    var d=APP.CUSTOM_COLS.filter(function(x){ return x.k===k; })[0];
    return {h:d?d.h:k, w:(k==='name'?24:(k==='item'?22:14))};
  });
  return {name:'تقرير مخصص', title:'تقرير مخصص — '+APP.db.settings.company, cols:cols,
          rows:rows.map(function(r){ return st.cols.map(function(k){ return r[k]; }); })};
};
APP.exportCustom=function(){
  var sh=APP.customSheet();
  if(!sh.rows.length){ APP.toast('مفيش بيانات في الفلتر ده'); return; }
  APP.exportSheets([sh], 'Taysir-تقرير-مخصص-'+APP.today()+'.xlsx');
};
APP.repCustomTable=function(){
  var el=document.getElementById('cr-body'); if(!el) return;
  var sh=APP.customSheet(), cnt=document.getElementById('cr-count');
  if(cnt) cnt.textContent=sh.rows.length+' صف';
  if(!sh.rows.length){ el.innerHTML='<div class="card"><div class="empty">مفيش بيانات في الفلتر ده</div></div>'; return; }
  var shown=sh.rows.slice(0,150);
  el.innerHTML='<div class="card" style="overflow-x:auto"><table><thead><tr>'+
    sh.cols.map(function(c){ return '<th>'+APP.esc(c.h)+'</th>'; }).join('')+'</tr></thead><tbody>'+
    shown.map(function(row){
      return '<tr>'+row.map(function(v){
        return '<td'+(typeof v==='number'?' class="num"':'')+'>'+(typeof v==='number'? APP.money(v) : APP.esc(v))+'</td>';
      }).join('')+'</tr>';
    }).join('')+'</tbody></table></div>'+
    (sh.rows.length>shown.length ? '<div style="font-size:10.5px;color:#8A968D;margin:6px 2px">معروض أول '+shown.length+' صف — ملف الإكسل فيه كل اللي في الفلتر ('+sh.rows.length+')</div>' : '');
};
APP.VIEWS.repCustom=function(){
  var st=APP.custColsState(), f=st.filter;
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'تقرير مخصص', sub:'اختار الأعمدة والفلتر'});
  h+='<div class="scroll">';
  h+='<div class="lbl2">الأعمدة ('+st.cols.length+' مختار)</div>'+
     '<div class="methods">'+APP.CUSTOM_COLS.map(function(c){
       return '<button class="m '+(st.cols.indexOf(c.k)>=0?'on':'')+'" onclick="APP.custColToggle(\''+c.k+'\')">'+APP.esc(c.h)+'</button>';
     }).join('')+'</div>';
  h+='<div class="lbl2">الفلتر</div>'+
     '<div class="methods">'+[['all','الكل'],['late','متأخر'],['bad','مشكلة'],['good','منتظم'],['paid','مسدد']].map(function(x){
       return '<button class="m '+(f.status===x[0]?'on':'')+'" onclick="APP.custStatusSet(\''+x[0]+'\')">'+x[1]+'</button>';
     }).join('')+'</div>';
  h+='<div class="pair" style="margin-top:7px">'+
     '<div class="inp" style="flex:1"><label>من تاريخ</label><input type="date" value="'+APP.esc(f.from||'')+'" onchange="APP.custFilterSet(\'from\',this.value)"></div>'+
     '<div class="inp" style="flex:1"><label>إلى تاريخ</label><input type="date" value="'+APP.esc(f.to||'')+'" onchange="APP.custFilterSet(\'to\',this.value)"></div></div>';
  h+='<div class="search" style="margin:8px 0 10px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9AA69D" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'+
     '<input placeholder="بحث باسم العميل أو الصنف أو التليفون" value="'+APP.esc(f.q||'')+'" oninput="APP.custFilterSet(\'q\',this.value)"></div>';
  h+='<div class="sectionhead"><h2>النتيجة</h2><span style="font-size:11px;color:#6B7A70" id="cr-count"></span></div>';
  h+='<div id="cr-body"></div>';
  h+='<button class="btn" onclick="APP.exportCustom()">تصدير Excel بالأعمدة دي</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
  APP.repCustomTable();
};

/* ================= الأقساط اللي اتأجلت أو اتعدلت ================= */
APP.changeRows=function(f){
  f=f||{}; var from=f.from||'', to=f.to||'', type=f.type||'all', out=[];
  APP.db.contracts.forEach(function(k){
    var c=APP.customerOf(k.customerId)||{};
    (k.postpones||[]).forEach(function(p){
      out.push({date:p.date||'', type:'تأجيل قسط', name:c.name||'', item:k.item||'عقد',
        what:'قسط '+p.n, from:APP.fmtDate(p.from), to:APP.fmtDate(p.to),
        diff:APP.diffDays(p.from,p.to)+' يوم'});
    });
    (k.adjHistory||[]).forEach(function(a){
      var d=APP.round2((+a.to||0)-(+a.from||0));
      out.push({date:(a.ts||'').slice(0,10), type:'تعديل عقد', name:c.name||'', item:k.item||'عقد',
        what:'إجمالي العقد', from:APP.money(a.from), to:APP.money(a.to),
        diff:(d>0?'+':'')+APP.money(d)});
    });
  });
  (APP.db.payments||[]).forEach(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0]; if(!k) return;
    var c=APP.customerOf(k.customerId)||{};
    (p.edits||[]).forEach(function(e){
      var d=APP.round2((+e.to.amount||0)-(+e.from.amount||0));
      out.push({date:(e.ts||'').slice(0,10), type:'تعديل دفعة', name:c.name||'', item:k.item||'عقد',
        what:'دفعة', from:APP.money(e.from.amount)+' · '+APP.fmtDate(e.from.date),
        to:APP.money(e.to.amount)+' · '+APP.fmtDate(e.to.date), diff:(d>0?'+':'')+APP.money(d)});
    });
  });
  out=out.filter(function(r){
    if(type!=='all' && r.type!==type) return false;
    if(from && r.date && r.date<from) return false;
    if(to && r.date && r.date>to) return false;
    return true;
  });
  out.sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; });
  return out;
};
APP.changeState=function(){
  var st=APP.db.settings.changeReport;
  if(!st || typeof st!=='object') st={};
  if(!st.type) st.type='all';
  if(st.from===undefined) st.from='';
  if(st.to===undefined) st.to='';
  APP.db.settings.changeReport=st;
  return st;
};
APP.changeType=function(v){ var st=APP.changeState(); st.type=v; APP.save(); APP.VIEWS.repChanges(); };
APP.changeRange=function(k,v){ var st=APP.changeState(); st[k]=v; APP.save(); APP.VIEWS.repChanges(); };
APP.changeSheet=function(){
  var st=APP.changeState(), rows=APP.changeRows(st);
  return {name:'تأجيل وتعديل', title:'الأقساط المتأجلة والمعدّلة — '+APP.db.settings.company,
    cols:[{h:'التاريخ',w:13},{h:'النوع',w:14},{h:'العميل',w:22},{h:'الصنف',w:18},
          {h:'البند',w:14},{h:'قبل',w:20},{h:'بعد',w:20},{h:'الفرق',w:12}],
    rows:rows.map(function(r){ return [APP.fmtDate(r.date), r.type, r.name, r.item, r.what, r.from, r.to, r.diff]; })};
};
APP.exportChanges=function(){
  var sh=APP.changeSheet();
  if(!sh.rows.length){ APP.toast('مفيش حركات في الفلتر ده'); return; }
  APP.exportSheets([sh], 'Taysir-تأجيل-وتعديل-'+APP.today()+'.xlsx');
};
APP.VIEWS.repChanges=function(){
  var st=APP.changeState(), rows=APP.changeRows(st);
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'أقساط اتأجلت أو اتعدلت', sub:rows.length+' حركة'});
  h+='<div class="scroll">';
  h+='<div class="methods">'+[['all','الكل'],['تأجيل قسط','تأجيل قسط'],['تعديل عقد','تعديل عقد'],['تعديل دفعة','تعديل دفعة']].map(function(x){
    return '<button class="m '+(st.type===x[0]?'on':'')+'" onclick="APP.changeType(\''+x[0]+'\')">'+x[1]+'</button>';
  }).join('')+'</div>';
  h+='<div class="pair" style="margin-top:7px">'+
     '<div class="inp" style="flex:1"><label>من تاريخ</label><input type="date" value="'+APP.esc(st.from||'')+'" onchange="APP.changeRange(\'from\',this.value)"></div>'+
     '<div class="inp" style="flex:1"><label>إلى تاريخ</label><input type="date" value="'+APP.esc(st.to||'')+'" onchange="APP.changeRange(\'to\',this.value)"></div></div>';
  h+='<div class="sectionhead"><h2>الحركات</h2></div>';
  if(!rows.length) h+='<div class="card"><div class="empty">مفيش أقساط اتأجلت أو اتعدلت في الفترة دي</div></div>';
  else h+='<div class="card">'+rows.slice(0,80).map(function(r){
    return '<div class="row" style="align-items:flex-start">'+
      '<div style="flex:1"><div class="nm">'+APP.esc(r.name)+' — '+APP.esc(r.item)+'</div>'+
      '<div class="meta">'+APP.esc(r.what)+' · من '+APP.esc(r.from)+' إلى '+APP.esc(r.to)+'</div>'+
      '<div class="meta">'+APP.fmtDate(r.date)+'</div></div>'+
      '<div class="end"><span class="chip '+(r.type==='تأجيل قسط'?'y':(r.type==='تعديل عقد'?'n':'r'))+'">'+r.type+'</span>'+
      '<span class="meta">'+APP.esc(r.diff)+'</span></div></div>';
  }).join('')+'</div>';
  if(rows.length>80) h+='<div style="font-size:10.5px;color:#8A968D;margin:6px 2px">معروض أول 80 — التصدير فيه كل الحركات ('+rows.length+')</div>';
  h+='<button class="btn" onclick="APP.exportChanges()">تصدير Excel</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

/* تسجيل الحركات (تاريخ) — بيتنادى من تعديل الدفعة وتعديل العقد */
APP.logPayEdit=function(p, before, after){
  if(!p) return;
  if(!p.edits) p.edits=[];
  p.edits.push({ts:new Date().toISOString(), from:before, to:after});
};
})();
