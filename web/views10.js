/* Al-Taysir — printable document images (PNG) */
(function(){
'use strict';
var APP=window.APP;
var F='"Noto Sans Arabic",sans-serif', FK='"Noto Kufi Arabic",sans-serif';

function ell(x, text, max){
  text=String(text==null?'':text);
  if(x.measureText(text).width<=max) return text;
  while(text.length>1 && x.measureText(text+'…').width>max) text=text.slice(0,-1);
  return text+'…';
}

APP.docImage=function(spec, cb){
  var img=new Image();
  img.onload=function(){
    var W=spec.width||1000, pad=44;
    var rows=(spec.table&&spec.table.rows)||[], cols=(spec.table&&spec.table.cols)||[];
    var rowH=54, headH=56;
    var H = 224 + (spec.meta?spec.meta.length*44:0) + (cols.length? headH+rows.length*rowH+20:0)
          + (spec.note?70:0) + (spec.totals?spec.totals.length*52+24:0) + 130;
    var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    var x=cv.getContext('2d');
    x.fillStyle='#fff'; x.fillRect(0,0,W,H);
    x.direction='rtl'; x.textAlign='right';

    /* header band */
    x.fillStyle='#1B6B3A'; x.fillRect(0,0,W,150);
    var lh=96, lw=lh*img.width/img.height, lx=W-pad-lw-16, lcy=75;
    (function(){
      var rx=lx-9, ry=lcy-lh/2-9, rw=lw+18, rh=lh+18, r=12;
      x.beginPath();
      x.moveTo(rx+r,ry); x.lineTo(rx+rw-r,ry); x.quadraticCurveTo(rx+rw,ry,rx+rw,ry+r);
      x.lineTo(rx+rw,ry+rh-r); x.quadraticCurveTo(rx+rw,ry+rh,rx+rw-r,ry+rh);
      x.lineTo(rx+r,ry+rh); x.quadraticCurveTo(rx,ry+rh,rx,ry+rh-r);
      x.lineTo(rx,ry+r); x.quadraticCurveTo(rx,ry,rx+r,ry); x.closePath();
      x.fillStyle='#fff'; x.fill();
    })();
    x.drawImage(img, lx, lcy-lh/2, lw, lh);
    x.textAlign='right';
    x.fillStyle='#fff'; x.font='700 30px '+FK;
    x.fillText(APP.db.settings.company, lx-24, 66);
    x.fillStyle='rgba(255,255,255,.82)'; x.font='400 17px '+F;
    x.fillText(APP.db.settings.subtitle||'', lx-24, 96);
    x.font='600 17px '+F; x.textAlign='left';
    x.fillText(APP.fmtDate(APP.today()), pad, 68);
    x.textAlign='right';

    var y=204;
    x.fillStyle='#0E3D22'; x.font='700 34px '+FK;
    x.fillText(spec.title, W-pad, y); y+=18;
    x.strokeStyle='#E7ECE8'; x.beginPath(); x.moveTo(pad,y); x.lineTo(W-pad,y); x.stroke(); y+=42;

    (spec.meta||[]).forEach(function(m){
      x.fillStyle='#6B7A70'; x.font='400 19px '+F; x.fillText(m[0], W-pad, y);
      var mv=String(m[1]==null?'':m[1]);
      x.fillStyle='#14211A'; x.font='600 19px '+F; x.textAlign='left';
      if(APP.isNumish(mv)) x.direction='ltr';
      x.fillText(ell(x, mv, 520), pad, y);
      x.direction='rtl'; x.textAlign='right';
      y+=44;
    });

    if(cols.length){
      var tw=W-pad*2, cw=[], sum=0;
      cols.forEach(function(c){ sum+=(c.w||1); });
      cols.forEach(function(c){ cw.push(Math.round(tw*(c.w||1)/sum)); });
      var xs=[], acc=W-pad;
      cw.forEach(function(w){ acc-=w; xs.push(acc); });
      /* head */
      x.fillStyle='#EAF4EC'; x.fillRect(pad, y-30, tw, headH-8);
      x.fillStyle='#0E3D22'; x.font='700 18px '+F;
      cols.forEach(function(c,i){
        x.textAlign = (c.num?'left':'right');
        x.fillText(ell(x, c.h, cw[i]-16), (c.num? xs[i]+8 : xs[i]+cw[i]-8), y+8);
      });
      x.textAlign='right'; y+=headH-8+8;
      rows.forEach(function(r,ri){
        if(ri%2===1){ x.fillStyle='#FAFCFA'; x.fillRect(pad, y-32, tw, rowH-8); }
        cols.forEach(function(c,i){
          var v=r[i]; var s=(typeof v==='number')? APP.money(v) : String(v==null?'':v);
          x.fillStyle= (i===cols.length-1 && c.num)? '#0E3D22':'#14211A';
          x.font=(i===0?'600 18px ':'400 18px ')+F;
          x.textAlign=(c.num?'left':'right');
          x.fillText(ell(x, s, cw[i]-16), (c.num? xs[i]+8 : xs[i]+cw[i]-8), y+12);
        });
        y+=rowH;
      });
      x.textAlign='right';
      x.strokeStyle='#DDE4DE'; x.beginPath(); x.moveTo(pad,y-26); x.lineTo(W-pad,y-26); x.stroke();
      y+=16;
    }

    if(spec.note){
      x.fillStyle='#3E4C43'; x.font='400 19px '+F;
      x.fillText(ell(x, spec.note, W-pad*2), W-pad, y+6); y+=52;
    }

    (spec.totals||[]).forEach(function(t,i){
      var last = i===(spec.totals.length-1);
      x.fillStyle= last? '#EAF4EC' : '#F7FAF7';
      x.fillRect(pad, y-26, W-pad*2, 46);
      x.fillStyle='#0E3D22'; x.font=(last?'700 22px ':'600 19px ')+F;
      x.fillText(t[0], W-pad-14, y+4);
      x.textAlign='left'; x.fillText(APP.money(t[1]), pad+14, y+4); x.textAlign='right';
      y+=52;
    });

    x.fillStyle='#9AA69D'; x.font='400 15px '+F; x.textAlign='center';
    x.fillText((APP.db.settings.company||'')+' · '+APP.fmtDate(APP.today())+' · صدر من تطبيق التيسير', W/2, H-36);

    var data=cv.toDataURL('image/png');
    if(cb) cb(data);
    else if(window.A && A.shareImage) A.shareImage(data);
    else APP.toast('المشاركة غير متاحة');
  };
  img.onerror=function(){ APP.toast('تعذر إنشاء الصورة'); };
  img.src=(window.APP_LOGO_DATA||'logo.png');
};

/* print header for in-app screen printing (reports etc.) */
(function(){
  var base=APP.render;
  APP.render=function(inner, active){
    base(inner, active);
    var app=document.getElementById('app'); if(!app) return;
    if(document.getElementById('print-head')) return;
    var S=APP.db.settings||{};
    var d=document.createElement('div'); d.id='print-head';
    d.innerHTML='<img src="logo.png"><div><div class="co">'+APP.esc(S.company||'')+'</div>'+
      '<div class="sub">'+APP.esc(S.subtitle||'')+'</div></div><div class="dt">'+APP.fmtDate(APP.today())+'</div>';
    app.insertBefore(d, app.firstChild);
  };
})();

/* ---- one template for every document ---- */
APP.docModel=function(kind, id){
  var S=APP.db.settings||{};
  if(kind==='receipt'){
    var d=APP.receiptData(id); if(!d) return null;
    return {title:'إيصال استلام دفعة',
      meta:[['العميل', d.c.name], ['العقد', d.k.item||'عقد'], ['طريقة الدفع', d.p.method||'كاش'], ['التاريخ', APP.fmtDate(d.p.date)]],
      totals:[['المبلغ المستلم', +d.p.amount||0], ['إجمالي مدفوع', d.ks.paid], ['المتبقي بعد الدفعة', d.ks.balance]],
      note:'شكراً لسدادكم. الإيصال صادر إلكترونياً من '+(S.company||'')+'.'};
  }
  if(kind==='statement'){
    var c=APP.customerOf(id); if(!c) return null;
    var st=APP.customerState(c);
    return {title:'كشف حساب عميل',
      meta:[['العميل', c.name], ['التليفون', (c.phone?APP.ltrNum(c.phone):'—')], ['عدد العقود', String(st.contracts.length)]],
      table:{cols:[{h:'الصنف',w:3},{h:'السيريال',w:2},{h:'التاريخ',w:2},{h:'الإجمالي',w:2,num:true},{h:'المدفوع',w:2,num:true},{h:'المتبقي',w:2,num:true}],
        rows:st.contracts.map(function(k){ var ks=APP.contractState(k); return [k.item||'عقد', ((k.dev&&k.dev.serial)||'—'), APP.fmtDate(k.date), ks.total, ks.paid, ks.balance]; })},
      totals:[['إجمالي مدفوع', st.paid], ['متأخر', st.overdueAmt], ['الرصيد المتبقي', st.balance]]};
  }
  if(kind==='custfile'){
    var cf=APP.customerOf(id); if(!cf) return null;
    var sf=APP.customerState(cf), clf=APP.custClass(sf);
    var mf=[['العميل', cf.name], ['التليفون', (cf.phone?APP.ltrNum(cf.phone):'—')]];
    if(cf.area) mf.push(['المنطقة', cf.area]);
    if(cf.address) mf.push(['العنوان', cf.address]);
    mf.push(['التصنيف', clf.label]);
    mf.push(['عدد العقود', String(sf.contracts.length)]);
    var oa=APP.openAggOf(cf.id);
    mf.push(['عقود مفتوحة', String(oa.count)]);
    mf.push(['المستحق الشهري (مجموع الأقساط)', APP.money(oa.monthly)+' ج.م']);
    mf.push(['المتبقي من العقود المفتوحة', APP.money(oa.balance)+' ج.م']);
    mf.push(['المدفوع من العقود المفتوحة', APP.money(oa.paid)+' ج.م']);
    mf.push(['إجمالي المدفوع', APP.money(sf.paid)+' ج.م']);
    mf.push(['آخر دفعة', sf.lastPay ? (APP.money(sf.lastPay.amount)+' ج.م · '+APP.fmtDate(sf.lastPay.date)+(APP.payEntryNote(sf.lastPay)?(' · '+APP.payEntryNote(sf.lastPay)):'')) : '—']);
    mf.push(['القسط الجاي', (sf.nextUp||sf.next) ? (APP.money(sf.nextUp?sf.nextUpAmt:sf.nextAmt)+' ج.م · '+APP.fmtDate(sf.nextUp||sf.next)) : '—']);
    return {title:'ملف العميل',
      meta:mf,
      table:{cols:[{h:'الصنف',w:3},{h:'التاريخ',w:2},{h:'الإجمالي',w:2,num:true},{h:'المدفوع',w:2,num:true},{h:'المتبقي',w:2,num:true},{h:'الحالة',w:2}],
        rows:sf.contracts.map(function(k){
          var ks=APP.contractState(k);
          var stt = k.cancelled ? 'ملغي' : (k.freezeFrom ? 'مجمّد' :
                    (ks.overdue ? (ks.overdue+' أقساط متأخر') : (ks.balance<=0.5 ? 'مسدد' : 'منتظم')));
          return [k.item||'عقد', APP.fmtDate(k.date), ks.total, ks.paid, ks.balance, stt];
        })},
      totals:[['إجمالي التعاقد', sf.total], ['إجمالي المدفوع', sf.paid], ['متأخر', sf.overdueAmt], ['الرصيد المتبقي', sf.balance]],
      note: cf.note ? ('ملاحظة: '+cf.note) : ''};
  }
  if(kind==='schedule' || kind==='contract'){
    var k=APP.db.contracts.filter(function(x){ return x.id===id; })[0]; if(!k) return null;
    var cu=APP.customerOf(k.customerId)||{name:''}, ks=APP.contractState(k);
    var sch={cols:[{h:'#',w:1},{h:'الاستحقاق',w:2},{h:'القسط',w:2,num:true},{h:'المدفوع',w:2,num:true},{h:'الحالة',w:2}],
      rows:ks.sch.map(function(it){
        var lb=APP.itLabel(it);
        if(!lb && (+it.disc||0)>0.005) lb='مدفوع · خصم '+APP.money(it.disc);
        if(!lb){ lb = it.amount<-0.005?'تسوية':(it.status==='paid'?'مدفوع':(it.status==='overdue'?'متأخر':(it.status==='due'?'مستحق اليوم':(it.status==='partial'?('مدفوع جزئي · متبقي '+APP.money(APP.round2(it.amount-(it.paid||0)))):'لسه')))); }
        return [String(it.n), APP.fmtDate(it.due), it.amount, it.paid, lb]; })};
    if(kind==='schedule') return {title:'جدول الأقساط',
      meta:[['العميل', cu.name], ['الصنف', k.item||'عقد'], ['عدد الأقساط', String(k.months)], ['تاريخ بداية العقد', APP.fmtDate(k.date)], ['تاريخ التسجيل', APP.fmtDate(APP.regDateOf(k))]]
        .concat((+k.adjTotal||0)?[['تعديل على العقد', ((+k.adjTotal>0?'+':'')+APP.money(k.adjTotal))]]:[]),
      table:sch, totals:APP.ctTotals(ks)};
    var dv=k.dev||{}, devMeta=[];
    if(dv.type) devMeta.push(['نوع الجهاز', dv.type]);
    if(dv.model) devMeta.push(['الموديل', dv.model]);
    if(dv.serial) devMeta.push(['السيريال', dv.serial]);
    if(dv.buyDate) devMeta.push(['تاريخ الشراء', APP.fmtDate(dv.buyDate)]);
    return {title:'عقد بيع بالتقسيط',
      meta:[['العميل', cu.name], ['التليفون', (cu.phone?APP.ltrNum(cu.phone):'—')], ['الصنف', k.item||''], ['تاريخ بداية العقد', APP.fmtDate(k.date)], ['تاريخ التسجيل', APP.fmtDate(APP.regDateOf(k))]]
        .concat(devMeta)
        .concat([['عدد الأقساط', String(k.months)], ['سعر الكاش', APP.money(k.cash)+' ج.م'], ['المقدم', APP.money(k.deposit)+' ج.م']])
        .concat((+k.adjTotal||0)?[['تعديل على العقد', ((+k.adjTotal>0?'+':'')+APP.money(k.adjTotal))]]:[]),
      table:sch, totals:APP.ctTotals(ks),
      note:'القسط الشهري '+(ks.sch[0]?APP.money(ks.sch[0].amount):'—')+' ج.م، وأول استحقاق '+(ks.sch[0]?APP.fmtDate(ks.sch[0].due):'—')+'.'};
  }
  if(kind==='reminder'){
    var c2=APP.customerOf(id); if(!c2) return null;
    var st2=APP.customerState(c2), nx=null;
    st2.contracts.forEach(function(kk){ var s2=APP.contractState(kk); if(s2.next && (!nx||s2.next.due<nx.due)) nx=s2.next; });
    return {title:'تذكير بالمتبقي',
      meta:[['العميل', c2.name], ['التاريخ', APP.fmtDate(APP.today())]],
      totals:[['المتأخر', st2.overdueAmt], ['المتبقي', st2.balance], ['القسط الجاي', nx?nx.amount:0]],
      note: nx? ('تاريخ القسط الجاي '+APP.fmtDate(nx.due)+'. برجاء السداد في الموعد.') : 'لا توجد أقساط قادمة.'};
  }
  if(kind==='allstatements'){
    var rowsA=APP.allStatementsRows?APP.allStatementsRows():[];
    if(!rowsA.length) return null;
    var T=0,P=0,B=0;
    rowsA.forEach(function(r){ T=APP.round2(T+r[3]); P=APP.round2(P+r[4]); B=APP.round2(B+r[5]); });
    return {title:'كشوف حسابات العملاء',
      meta:[['عدد العملاء', String(APP.db.customers.length)], ['عدد العقود', String(rowsA.length)]],
      table:{cols:[{h:'العميل',w:3},{h:'الصنف',w:3},{h:'التاريخ',w:2},{h:'الإجمالي',w:2,num:true},{h:'المدفوع',w:2,num:true},{h:'المتبقي',w:2,num:true}],
        rows:rowsA},
      totals:[['إجمالي العقود', T], ['إجمالي المدفوع', P], ['إجمالي المتبقي', B]]};
  }
  return null;
};

APP.docHtml=function(m){
  if(!m) return '';
  var S=APP.db.settings||{};
  var meta=(m.meta||[]).map(function(r){ return '<div class="kv"><span>'+APP.esc(r[0])+'</span><b>'+APP.esc(r[1])+'</b></div>'; }).join('');
  var tbl='';
  if(m.table && m.table.rows.length){
    tbl='<table><thead><tr>'+m.table.cols.map(function(c){ return '<th'+(c.num?' class="n"':'')+'>'+APP.esc(c.h)+'</th>'; }).join('')+'</tr></thead><tbody>'+
      m.table.rows.map(function(r){ return '<tr>'+m.table.cols.map(function(c,i){
        var v=r[i]; return '<td'+(c.num?' class="n"':'')+'>'+APP.esc(typeof v==='number'?APP.money(v):v)+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table>';
  }
  var tot=(m.totals||[]).map(function(t,i){
    var last=i===(m.totals.length-1);
    return '<div class="kv tot'+(last?' last':'')+'"><span>'+APP.esc(t[0])+'</span><b>'+APP.money(t[1])+'</b></div>'; }).join('');
  return '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>'+
   "@page{size:A4;margin:12mm}"+
   "body{font-family:'Noto Sans Arabic',sans-serif;color:#14211A;margin:0}"+
   '.head{background:#1B6B3A;color:#fff;padding:12px 16px;border-radius:8px;display:flex;align-items:center;gap:12px}'+
   '.head img{height:62px;width:auto;background:#fff;border-radius:10px;padding:5px}'+
   '.head .co{font-weight:700;font-size:17px}.head .sub{font-size:10.5px;opacity:.85}'+
   '.head .dt{margin-right:auto;font-size:11px}'+
   'h1{font-size:19px;margin:14px 0 6px;color:#0E3D22}'+
   '.kv{display:flex;justify-content:space-between;font-size:12px;padding:4px 0;border-bottom:1px dashed #E7ECE8}'+
   '.kv span{color:#6B7A70}'+
   'table{width:100%;border-collapse:collapse;font-size:11px;margin:10px 0}'+
   'th,td{border:1px solid #DDE4DE;padding:5px 6px;text-align:right}'+
   'th{background:#EAF4EC;color:#0E3D22}'+
   'td.n,th.n{text-align:left}'+
   '.tot{font-size:13px;border-bottom:1px solid #EFF3EF;padding:6px 0}'+
   '.tot.last{background:#EAF4EC;font-weight:700;padding:8px 6px;border:0;border-radius:6px;margin-top:6px}'+
   '.note{font-size:11.5px;color:#3E4C43;margin-top:10px}'+
   '.ft{margin-top:14px;text-align:center;font-size:9.5px;color:#9AA69D}'+
   '</style></head><body>'+
   '<div class="head"><img src="logo.png"><div><div class="co">'+APP.esc(S.company||'')+'</div>'+
   '<div class="sub">'+APP.esc(S.subtitle||'')+'</div></div><div class="dt">'+APP.fmtDate(APP.today())+'</div></div>'+
   '<h1>'+APP.esc(m.title)+'</h1>'+meta+tbl+tot+
   (m.note? '<div class="note">'+APP.esc(m.note)+'</div>':'')+
   '<div class="ft">'+APP.esc(S.company||'')+' · '+APP.fmtDate(APP.today())+' · صدر من تطبيق التيسير</div>'+
   '</body></html>';
};
APP.printDoc=function(kind, id){
  var html=APP.docHtml(APP.docModel(kind,id));
  if(!html){ APP.toast('مفيش بيانات'); return; }
  if(window.A && A.printHtml){ A.printHtml(html); return; }
  var w=window.open('','_blank');
  if(!w){ APP.toast('الطباعة غير متاحة'); return; }
  w.document.write(html); w.document.close(); setTimeout(function(){ w.print(); },400);
};
APP.imgReceipt=function(pid, cb){ var m=APP.docModel('receipt',pid); if(m) APP.docImage(m,cb); };
APP.imgStatement=function(cid, cb){ var m=APP.docModel('statement',cid); if(m) APP.docImage(m,cb); };
APP.imgSchedule=function(kid, cb){ var m=APP.docModel('schedule',kid); if(m) APP.docImage(m,cb); };
APP.imgContract=function(kid, cb){ var m=APP.docModel('contract',kid); if(m) APP.docImage(m,cb); };
APP.imgReminder=function(cid, cb){ var m=APP.docModel('reminder',cid); if(m) APP.docImage(m,cb); };
APP.imgCustomerFile=function(cid, cb){ var m=APP.docModel('custfile',cid); if(m) APP.docImage(m,cb); };
})();
