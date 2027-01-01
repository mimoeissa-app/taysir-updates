/* Al-Taysir — استيراد من Excel (قالبين)، أرشيف العملاء، حد الائتمان، تحذير النسخة الاحتياطية */
(function(){
'use strict';
var APP=window.APP;

/* ================= أدوات مشتركة ================= */
function toLatin(s){
  return String(s==null?'':s)
    .replace(/[\u0660-\u0669]/g,function(d){ return String(d.charCodeAt(0)-0x0660); })
    .replace(/[\u06F0-\u06F9]/g,function(d){ return String(d.charCodeAt(0)-0x06F0); });
}
function pad(n){ return (n<10?'0':'')+n; }
function txt(v){ return String(v==null?'':v).trim(); }
function num(v){
  var s=toLatin(v).replace(/[,\s]/g,'').replace(/[^\d.\-]/g,'');
  if(!s || !/\d/.test(s)) return null;
  var n=parseFloat(s);
  return isFinite(n)?n:null;
}
function serialToDate(n){
  var d=new Date(Math.round((n-25569)*86400000));
  if(isNaN(d.getTime())) return null;
  return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
}
APP.impDate=function(v){
  if(v==null || txt(v)==='') return null;
  var s=toLatin(v).trim();
  if(/^\d{4,6}$/.test(s)){ var n=+s; if(n>=20000 && n<=80000) return serialToDate(n); }
  var m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
  if(m){
    var a=+m[1], b=+m[2], y=+m[3];
    if(y<100) y+=2000;
    var d=a, mo=b;
    if(mo>12 && d<=12){ mo=a; d=b; }
    if(d<1||d>31||mo<1||mo>12) return null;
    return y+'-'+pad(mo)+'-'+pad(d);
  }
  m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if(m) return m[1]+'-'+pad(+m[2])+'-'+pad(+m[3]);
  return null;
};
APP.impNorm=function(s){ return txt(s).replace(/\s+/g,' '); };

/* ================= تعريف الحقول — مصدر واحد للقوالب والاستيراد =================
   أي حقل جديد في التطبيق بيتضاف هنا مرة واحدة، والقالب والاستيراد بيتحدّثوا معاه. */
APP.IMP_SCHEMA = {
  customers:{
    sheet:'العملاء',
    file:'Taysir-قالب-العملاء-',
    title:'قالب استيراد العملاء — املا الصفوف اللي تحت صف العناوين. عمود «المرجع» إجباري ومابيتكررش.',
    fields:[
      {k:'ref',         h:'المرجع',        w:14, req:true, demo:'C-001'},
      {k:'name',        h:'الاسم',         w:26, req:true, demo:'محمد عبد الله'},
      {k:'phone',       h:'التليفون',      w:16, demo:'01234567890'},
      {k:'area',        h:'المنطقة',       w:16, demo:'سموحة'},
      {k:'birth',       h:'تاريخ الميلاد', w:15, type:'date', demo:'1988-04-01'},
      {k:'address',     h:'العنوان',       w:28, demo:'12 ش عبد السلام'},
      {k:'note',        h:'ملاحظة',        w:26, demo:''},
      {k:'creditLimit', h:'حد الائتمان',   w:13, type:'num', demo:''}
    ]
  },
  contracts:{
    sheet:'العقود',
    file:'Taysir-قالب-العقود-',
    title:'قالب استيراد العقود — عمود «المرجع» و«مرجع العميل» إجباريين. الأقساط بتتحسب من بيانات العقد، أو تتكتب في ورقة «الأقساط».',
    fields:[
      {k:'ref',            h:'المرجع',            w:14, req:true, demo:'K-001'},
      {k:'cref',           h:'مرجع العميل',       w:15, req:true, demo:'C-001'},
      {k:'cname',          h:'اسم العميل',        w:24, demo:'محمد عبد الله'},
      {k:'item',           h:'الصنف',             w:24, req:true, demo:'تليفون سامسونج A15'},
      {k:'date',           h:'تاريخ بداية العقد', w:17, type:'date', req:true, demo:'2026-06-10'},
      {k:'regDate',        h:'تاريخ التسجيل',     w:15, type:'date', demo:'2026-06-10'},
      {k:'cash',           h:'سعر الكاش',         w:13, type:'num', req:true, demo:5000},
      {k:'deposit',        h:'المقدم',            w:12, type:'num', demo:500},
      {k:'markup',         h:'نسبة المكسب',       w:13, type:'num', req:true, demo:20},
      {k:'months',         h:'عدد الشهور',        w:13, type:'num', req:true, demo:12},
      {k:'roundMode',      h:'تقريب القسط',       w:14, demo:'ceil10'},
      {k:'shiftDays',      h:'إزاحة يوم القسط',   w:15, type:'num', demo:0},
      {k:'warrantyMonths', h:'الضمان بالشهور',    w:15, type:'num', demo:12},
      {k:'note',           h:'ملاحظة',            w:24, demo:''}
    ],
    inst:{
      sheet:'الأقساط',
      title:'ورقة الأقساط (اختيارية) — لو كتبت أقساط العقد هنا بجدولها الحقيقي، التطبيق بيستوردها زي ما هي بدل ما يحسبها من جديد.',
      fields:[
        {k:'ref',    h:'مرجع العقد',       w:14, req:true},
        {k:'n',      h:'رقم القسط',        w:12, type:'num'},
        {k:'due',    h:'تاريخ الاستحقاق',  w:17, type:'date', req:true},
        {k:'amount', h:'المبلغ',           w:13, type:'num', req:true}
      ]
    }
  }
};

/* ================= القوالب ================= */
function sheetFor(def, withDemo){
  var rows=[];
  if(withDemo!==false) rows.push(def.fields.map(function(f){ return f.demo===undefined?'':f.demo; }));
  return {name:def.sheet, title:def.title,
    cols:def.fields.map(function(f){ return {h:f.h, w:f.w||16}; }),
    rows:rows};
}
APP.impTemplateCustomers=function(){
  var d=APP.IMP_SCHEMA.customers;
  APP.exportSheets([sheetFor(d)], d.file+APP.today()+'.xlsx');
};
APP.impTemplateContracts=function(){
  var d=APP.IMP_SCHEMA.contracts, sheets=[sheetFor(d)];
  if(d.inst) sheets.push(sheetFor(d.inst,false));
  APP.exportSheets(sheets, d.file+APP.today()+'.xlsx');
};
APP.impPick=function(){
  var el=document.getElementById('imp-file');
  if(el) el.click(); else APP.toast('اختيار الملفات مش متاح');
};
APP.impFilePicked=function(input){
  var f=input.files && input.files[0];
  try{ input.value=''; }catch(e){}
  if(!f) return;
  var fr=new FileReader();
  fr.onload=function(){ APP.impBuffer(f.name, fr.result); };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsArrayBuffer(f);
};

/* ================= قراءة الملف وتخطيطه ================= */
function findSheet(sheets, want){
  var i, w=APP.impNorm(want);
  for(i=0;i<sheets.length;i++){ if(APP.impNorm(sheets[i].name)===w) return sheets[i]; }
  for(i=0;i<sheets.length;i++){ if(APP.impNorm(sheets[i].name).indexOf(w)>=0) return sheets[i]; }
  return null;
}
function headerMap(rows, fields){
  var r, f;
  for(r=0;r<Math.min(rows.length,6);r++){
    var row=(rows[r]||[]).map(APP.impNorm);
    var hits=0;
    for(f=0;f<fields.length;f++){ if(row.indexOf(fields[f].h)>=0) hits++; }
    if(hits>=Math.max(2,Math.ceil(fields.length/2))){
      var map={};
      for(f=0;f<fields.length;f++){ var i=row.indexOf(fields[f].h); if(i>=0) map[fields[f].k]=i; }
      return {row:r, map:map};
    }
  }
  return null;
}
function cellReader(hc, fields){
  return function(row){
    var out={}, i, f, v;
    for(i=0;i<fields.length;i++){
      f=fields[i];
      var ci=hc.map[f.k];
      v = ci===undefined ? '' : row[ci];
      if(f.type==='num') out[f.k]=num(v);
      else if(f.type==='date') out[f.k]=APP.impDate(v);
      else out[f.k]=APP.impNorm(v);
    }
    return out;
  };
}
function rowEmpty(row){ return (row||[]).every(function(v){ return txt(v)===''; }); }

APP.impPlan=function(sheets){
  var S=APP.IMP_SCHEMA;
  var plan={customers:[], contracts:[], errors:[], skipped:[], instRows:0};
  var refsC={}, refsK={}, byName={};
  APP.db.customers.forEach(function(c){
    if(c.ref) refsC[APP.impNorm(c.ref).toLowerCase()]=c.id;
    var nm=APP.impNorm(c.name).toLowerCase();
    if(nm){ if(!byName[nm]) byName[nm]=[]; byName[nm].push(c); }
  });
  APP.db.contracts.forEach(function(k){ if(k.ref) refsK[APP.impNorm(k.ref).toLowerCase()]=k.id; });

  var cSheet=findSheet(sheets, S.customers.sheet), kSheet=findSheet(sheets, S.contracts.sheet);
  if(!cSheet && !kSheet){
    plan.errors.push({sheet:'—',row:'—',msg:'مفيش ورقة اسمها «'+S.customers.sheet+'» ولا «'+S.contracts.sheet+'» في الملف'});
    return plan;
  }

  /* --- العملاء --- */
  if(cSheet){
    var cF=S.customers.fields, hc=headerMap(cSheet.rows, cF);
    if(!hc){ plan.errors.push({sheet:S.customers.sheet,row:'—',msg:'صف العناوين مش موجود — لازم فيه: '+cF.map(function(f){return f.h;}).join(' · ')}); }
    else{
      var readC=cellReader(hc,cF);
      for(var r=hc.row+1;r<cSheet.rows.length;r++){
        var row=cSheet.rows[r]||[];
        if(rowEmpty(row)) continue;
        var x=readC(row), ref=APP.impNorm(x.ref), name=APP.impNorm(x.name), key=ref.toLowerCase();
        if(!ref){ plan.errors.push({sheet:S.customers.sheet,row:r+1,msg:'المرجع فاضي'}); continue; }
        if(!name){ plan.errors.push({sheet:S.customers.sheet,row:r+1,msg:'الاسم فاضي (مرجع '+ref+')'}); continue; }
        if(refsC[key]){ plan.skipped.push({sheet:S.customers.sheet,row:r+1,msg:'المرجع '+ref+' موجود عندك بالفعل — اتخطى'}); continue; }
        if(plan.customers.some(function(y){ return y.ref.toLowerCase()===key; })){
          plan.errors.push({sheet:S.customers.sheet,row:r+1,msg:'المرجع '+ref+' مكرر في نفس الملف'}); continue; }
        var cl=(x.creditLimit===null||x.creditLimit===undefined)?0:x.creditLimit;
        if(cl<0){ plan.errors.push({sheet:S.customers.sheet,row:r+1,msg:'حد الائتمان بالسالب'}); continue; }
        plan.customers.push({row:r+1, ref:ref, name:name, phone:APP.impNorm(x.phone),
          area:APP.impNorm(x.area), address:APP.impNorm(x.address), birth:x.birth||'',
          note:APP.impNorm(x.note), creditLimit:APP.round2(cl)});
        var nm2=name.toLowerCase();
        if(!byName[nm2]) byName[nm2]=[];
      }
    }
  }

  /* --- أقساط مكتوبة في الملف (اختياري) --- */
  var instByRef={};
  if(S.contracts.inst){
    var iSheet=findSheet(sheets, S.contracts.inst.sheet);
    if(iSheet){
      var iF=S.contracts.inst.fields, hi=headerMap(iSheet.rows, iF);
      if(!hi){ plan.errors.push({sheet:S.contracts.inst.sheet,row:'—',msg:'صف العناوين مش موجود — لازم فيه: '+iF.map(function(f){return f.h;}).join(' · ')}); }
      else{
        var readI=cellReader(hi,iF);
        for(var ri=hi.row+1;ri<iSheet.rows.length;ri++){
          var irow=iSheet.rows[ri]||[];
          if(rowEmpty(irow)) continue;
          var y=readI(irow), iref=APP.impNorm(y.ref).toLowerCase();
          if(!iref){ plan.errors.push({sheet:S.contracts.inst.sheet,row:ri+1,msg:'مرجع العقد فاضي'}); continue; }
          if(!y.due){ plan.errors.push({sheet:S.contracts.inst.sheet,row:ri+1,msg:'تاريخ استحقاق القسط مش مقروء (عقد '+y.ref+')'}); continue; }
          if(y.amount===null || y.amount<=0){ plan.errors.push({sheet:S.contracts.inst.sheet,row:ri+1,msg:'مبلغ القسط مش رقم صحيح (عقد '+y.ref+')'}); continue; }
          if(!instByRef[iref]) instByRef[iref]=[];
          instByRef[iref].push({n:(y.n===null?0:Math.round(y.n)), due:y.due, amount:APP.round2(y.amount), row:ri+1});
          plan.instRows++;
        }
      }
    }
  }

  /* --- العقود --- */
  if(kSheet){
    var kF=S.contracts.fields, hk=headerMap(kSheet.rows, kF);
    if(!hk){ plan.errors.push({sheet:S.contracts.sheet,row:'—',msg:'صف العناوين مش موجود — لازم فيه: '+kF.map(function(f){return f.h;}).join(' · ')}); }
    else{
      var readK=cellReader(hk,kF);
      for(var r2=hk.row+1;r2<kSheet.rows.length;r2++){
        var row2=kSheet.rows[r2]||[];
        if(rowEmpty(row2)) continue;
        var z=readK(row2);
        var kref=APP.impNorm(z.ref), cref=APP.impNorm(z.cref), cname=APP.impNorm(z.cname), item=APP.impNorm(z.item);
        var cash=z.cash, dep=(z.deposit===null?0:z.deposit), mk=z.markup, months=z.months;
        var bad=null, targetId=null, targetRef=null;
        if(!kref) bad='رقم المرجع فاضي';
        else if(refsK[kref.toLowerCase()]) bad='المرجع '+kref+' موجود عندك بالفعل';
        else if(plan.contracts.some(function(y){ return y.ref.toLowerCase()===kref.toLowerCase(); })) bad='المرجع '+kref+' مكرر في نفس الملف';
        else if(!item) bad='الصنف فاضي';
        else if(!z.date) bad='تاريخ بداية العقد مش مقروء';
        else if(cash===null || cash<=0) bad='سعر الكاش مش رقم صحيح';
        else if(dep<0) bad='المقدم بالسالب';
        else if(mk===null || mk<0 || mk>300) bad='نسبة المكسب لازم من 0 لـ300';
        else if(months===null || months<1 || months>60) bad='عدد الشهور لازم من 1 لـ60';
        if(!bad){
          if(cref){
            targetRef=cref;
            var kk=cref.toLowerCase();
            if(refsC[kk]) targetId=refsC[kk];
            else{
              var imp=null;
              plan.customers.forEach(function(y){ if(y.ref.toLowerCase()===kk) imp=y; });
              if(imp) targetRef=imp.ref;
              else bad='مرجع العميل '+cref+' مش موجود لا في الملف ولا عندك';
            }
          } else if(cname){
            var hits=byName[cname.toLowerCase()]||[];
            if(hits.length===1){ targetId=hits[0].id; targetRef=APP.impNorm(hits[0].ref||''); }
            else if(hits.length>1) bad='اسم العميل «'+cname+'» متكرر عندك أكتر من مرة — اكتب مرجع العميل';
            else{
              var imp2=null;
              plan.customers.forEach(function(y){ if(y.name.toLowerCase()===cname.toLowerCase()) imp2=y; });
              if(imp2) targetRef=imp2.ref;
              else bad='مفيش مرجع عميل ولا اسم مطابق لـ«'+cname+'»';
            }
          } else bad='مرجع العميل فاضي';
        }
        if(!bad && APP.isYearLocked && APP.isYearLocked(APP.yearOf(z.regDate||z.date))) bad='سنة التسجيل '+APP.yearOf(z.regDate||z.date)+' مقفولة';
        /* الأقساط المكتوبة في الملف */
        var sched=null, insts=instByRef[kref.toLowerCase()];
        if(!bad && insts){
          if(insts.length!==Math.round(months)) bad='ورقة الأقساط فيها '+insts.length+' قسط والعقد مكتوب فيه '+Math.round(months)+' شهر';
          else{
            var sorted=insts.slice().sort(function(a,b){ return a.due<b.due?-1:(a.due>b.due?1:0); });
            var badRow=null;
            for(var q=0;q<sorted.length;q++){
              if(q>0 && sorted[q].due<sorted[q-1].due){ badRow=sorted[q].row; break; }
              if(!(sorted[q].amount>0)){ badRow=sorted[q].row; break; }
            }
            if(badRow) bad='تواريخ أو مبالغ الأقساط مش مرتبة (صف '+badRow+')';
            else sched=sorted.map(function(it,i){ return {n:i+1, due:it.due, amount:APP.round2(it.amount)}; });
          }
        }
        if(bad){ plan.errors.push({sheet:S.contracts.sheet,row:r2+1,msg:bad}); continue; }
        plan.contracts.push({row:r2+1, ref:kref, cref:targetRef, cid:targetId, cname:cname, item:item,
          date:z.date, regDate:z.regDate||z.date, cash:APP.round2(cash), deposit:APP.round2(dep),
          markup:mk, months:Math.round(months),
          roundMode:(APP.impNorm(z.roundMode).toLowerCase()==='pound'?'pound':'ceil10'),
          shiftDays:(z.shiftDays===null?0:Math.round(z.shiftDays)),
          warrantyMonths:(z.warrantyMonths===null?12:Math.round(z.warrantyMonths)),
          note:APP.impNorm(z.note), sched:sched});
      }
    }
  }
  /* أقساط لمراجع مش موجودة في ورقة العقود */
  Object.keys(instByRef).forEach(function(rf){
    var known = kSheet && (function(){
      for(var i=0;i<plan.contracts.length;i++) if(plan.contracts[i].ref.toLowerCase()===rf) return true;
      return false;
    })();
    if(!known && !refsK[rf]){
      plan.errors.push({sheet:S.contracts.inst.sheet,row:instByRef[rf][0].row,msg:'أقساط لمرجع عقد مش موجود في ورقة العقود ('+instByRef[rf][0].row+' وما بعدها)'});
    }
  });
  return plan;
};

/* معاينة */
APP.impBuffer=function(name, buf){
  try{
    var sheets=APP.readXlsx(buf);
    APP._impx={plan:APP.impPlan(sheets), name:name};
    APP.go('#/cust-import'); APP.route();
  }catch(e){ APP.toast('الملف مش مقروء: '+(e&&e.message?e.message:e)); }
};
APP.impReset=function(){ APP._impx=null; APP.go('#/customers'); APP.route(); };
function planContractState(x){
  var k={id:'x',customerId:'x',item:x.item,date:x.date,regDate:x.regDate,cash:x.cash,deposit:x.deposit,
         markup:x.markup,months:x.months,roundMode:x.roundMode,shiftDays:x.shiftDays,
         total:APP.contractTotal(x.cash,x.deposit,x.markup)};
  if(x.sched){
    k.schedFix=x.sched; k.fixedSched=true; k.total=APP.schTotal(x.sched); k.months=x.sched.length;
  } else {
    k.total=APP.schTotal(APP.roundUnpaid(APP.schedule({total:k.total,months:x.months,date:x.date,
      roundMode:x.roundMode,shiftDays:x.shiftDays})));
  }
  return APP.contractState(k);
}
APP.VIEWS.custImport=function(){
  var im=APP._impx;
  var h=APP.header({back:'APP.impReset()', title:'استيراد من Excel', sub:im?im.name:''});
  h+='<div class="scroll">';
  if(!im){ h+='<div class="card"><div class="empty">مفيش ملف</div></div></div>'; APP.render(h,null); return; }
  var p=im.plan;
  h+='<div class="card" style="padding:11px 13px"><div style="font-size:11.5px;color:#3E4C43;line-height:1.8">الاستيراد إضافي بس: بيضيف الجديد، ومابيمسحش ومابيعدّلش أي حاجة عندك. أي صف فيه مشكلة بيترفض لوحده وبيتقالك السبب، والباقي بيتضاف.</div></div>';
  h+='<div class="grid">'+
     '<div class="kpi green"><div class="lbl">عملاء جداد</div><div class="val">'+p.customers.length+'</div></div>'+
     '<div class="kpi green"><div class="lbl">عقود جديدة</div><div class="val">'+p.contracts.length+'</div></div>'+
     '<div class="kpi'+(p.errors.length?' red':'')+'"><div class="lbl">صفوف مرفوضة</div><div class="val">'+p.errors.length+'</div></div>'+
     '<div class="kpi"><div class="lbl">مراجع موجودة اتخطت</div><div class="val">'+p.skipped.length+'</div></div>'+
     '</div>';
  if(p.customers.length){
    h+='<div class="sectionhead"><h2>عملاء هيتضافوا</h2></div><div class="card">'+
      p.customers.slice(0,40).map(function(x){
        return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1"><div class="nm" style="font-size:12.5px">'+APP.esc(x.name)+'</div>'+
          '<div class="meta">مرجع '+APP.esc(x.ref)+(x.phone?' · '+APP.esc(APP.ltrNum(x.phone)):'')+(x.area?' · '+APP.esc(x.area):'')+
          (x.creditLimit?(' · حد '+APP.money(x.creditLimit)):'')+'</div></div>';
      }).join('')+(p.customers.length>40?('<div class="empty" style="padding:10px">و'+(p.customers.length-40)+' كمان…</div>'):'')+'</div>';
  }
  if(p.contracts.length){
    h+='<div class="sectionhead"><h2>عقود هتتضاف</h2></div><div class="card">'+
      p.contracts.slice(0,40).map(function(x){
        var st=planContractState(x);
        return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1"><div class="nm" style="font-size:12.5px">'+APP.esc(x.item)+' · '+APP.money(st.total)+'</div>'+
          '<div class="meta">مرجع '+APP.esc(x.ref)+' · عميل '+APP.esc(x.cref||x.cname||'')+' · بداية '+APP.fmtDate(x.date)+' · '+x.months+' قسط · قسط '+APP.money(st.sch.length?st.sch[0].amount:0)+
          (x.sched?(' · أقساط من الملف ('+x.sched.length+')'):'')+'</div></div>';
      }).join('')+(p.contracts.length>40?('<div class="empty" style="padding:10px">و'+(p.contracts.length-40)+' كمان…</div>'):'')+'</div>';
  }
  if(p.errors.length){
    h+='<div class="sectionhead"><h2>صفوف مرفوضة — بالسبب</h2></div><div class="card">'+
      p.errors.map(function(e){
        return '<div style="padding:9px 13px;border-bottom:1px solid #F1F4F1"><div class="nm" style="font-size:12px;color:#B3261E">'+APP.esc(e.sheet)+' · صف '+APP.esc(String(e.row))+'</div>'+
          '<div class="meta">'+APP.esc(e.msg)+'</div></div>';
      }).join('')+'</div>';
  }
  if(p.skipped.length){
    h+='<div class="sectionhead"><h2>اتخطت (المرجع موجود)</h2></div><div class="card">'+
      p.skipped.map(function(e){
        return '<div style="padding:8px 13px;border-bottom:1px solid #F1F4F1"><div class="meta">'+APP.esc(e.sheet)+' · صف '+APP.esc(String(e.row))+' — '+APP.esc(e.msg)+'</div></div>';
      }).join('')+'</div>';
  }
  h+='<button class="btn" style="margin-top:12px" onclick="APP.impApply()">تطبيق الاستيراد ('+(p.customers.length+p.contracts.length)+' سجل)</button>';
  h+='<button class="btn ghost" onclick="APP.impReset()">إلغاء</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
APP.impApply=function(){
  var im=APP._impx; if(!im||!im.plan) return;
  var p=im.plan;
  if(!p.customers.length && !p.contracts.length){ APP.toast('مفيش صفوف صالحة تتضاف'); return; }
  var mapRef={};
  APP.db.customers.forEach(function(c){ if(c.ref) mapRef[APP.impNorm(c.ref).toLowerCase()]=c.id; });
  var nC=0,nK=0,nFixed=0;
  p.customers.forEach(function(x){
    var c={id:APP.uid('c'), name:x.name, phone:x.phone||'', area:x.area||'', address:x.address||'',
           note:x.note||'', ref:x.ref, createdAt:APP.today()};
    if(x.birth) c.birth=x.birth;
    if(x.creditLimit) c.creditLimit=x.creditLimit;
    APP.db.customers.push(c);
    mapRef[x.ref.toLowerCase()]=c.id; nC++;
  });
  p.contracts.forEach(function(x){
    var cid=x.cid || mapRef[(x.cref||'').toLowerCase()];
    if(!cid) return;
    var k={id:APP.uid('k'), customerId:cid, item:x.item, date:x.date, regDate:x.regDate,
           cash:x.cash, deposit:x.deposit, markup:x.markup, months:x.months,
           roundMode:x.roundMode, note:x.note||'', warrantyMonths:x.warrantyMonths, ref:x.ref};
    if(x.shiftDays) k.shiftDays=x.shiftDays;
    if(x.sched){
      k.schedFix=x.sched.map(function(it){ return {due:it.due, amount:APP.round2(it.amount)}; });
      k.fixedSched=true;
      k.total=APP.schTotal(x.sched);
      k.months=x.sched.length;
      nFixed++;
    } else {
      var base=APP.contractTotal(x.cash,x.deposit,x.markup);
      var sch=APP.roundUnpaid(APP.schedule({total:base,months:x.months,date:x.date,roundMode:x.roundMode,shiftDays:x.shiftDays}));
      k.total=sch.length?APP.schTotal(sch):base;
    }
    APP.db.contracts.push(k); nK++;
  });
  if(APP.audit) APP.audit('استيراد من Excel', nC+' عميل · '+nK+' عقد'+(nFixed?(' · '+nFixed+' منهم بأقساط من الملف'):'')+
    ' · '+(p.errors.length+p.skipped.length)+' صف اتخطى ('+p.errors.length+' مرفوض، '+p.skipped.length+' مرجع موجود)');
  APP._impx=null;
  APP.save();
  APP.toast('اتضاف '+nC+' عميل و'+nK+' عقد');
  APP.go('#/customers'); APP.route();
};

/* ================= النسخة الاحتياطية: تحذير + آخر نسخة ================= */
APP.backupAge=function(){
  var s=(APP.db.settings||{});
  if(!s.lastBackupAt) return null;
  var t=new Date(s.lastBackupAt).getTime();
  if(!isFinite(t)) return null;
  return Math.floor((Date.now()-t)/86400000);
};
APP.backupWarnHtml=function(){
  var has=APP.hasBackupFolder(), age=APP.backupAge();
  if(has && (age===null || age<=7)) return '';
  var msg = !has
    ? 'مفيش مكان للنسخة الاحتياطية متحدد — كل بياناتك على التليفون بس، ولو التطبيق اتشال أو التليفون باظ مفيش رجوع.'
    : ('آخر نسخة اتحفظت من '+(age||0)+' يوم — عدّى أسبوع من غير نسخة. خد نسخة النهاردة.');
  return '<button class="card" style="display:block;width:100%;text-align:right;padding:12px 13px;background:#FDECEA;border-color:#F7D7D2;margin-top:10px" onclick="APP.go(\'#/settings\')">'+
    '<div style="font-size:12.5px;font-weight:700;color:#B3261E">النسخة الاحتياطية محتاجة ضبط</div>'+
    '<div style="font-size:11px;color:#7A3B35;margin-top:4px;line-height:1.7">'+APP.esc(msg)+'</div>'+
    '<div style="font-size:11px;color:#B3261E;margin-top:6px;font-weight:700">اضبط المجلد من الإعدادات ›</div></button>';
};

/* ================= تذكير واتساب بضغطة ================= */
function oldestOverdue(ks){
  var d='';
  (ks.sch||[]).forEach(function(it){ if(it.status==='overdue' && (!d || it.due<d)) d=it.due; });
  return d;
}
APP.waRemindContract=function(kid){
  var k=APP.db.contracts.filter(function(x){ return x.id===kid; })[0]; if(!k) return;
  var c=APP.customerOf(k.customerId)||{};
  var num=APP.waDigits(c.phone);
  if(!num || num.length<9){ APP.toast('العميل من غير رقم — اكتبه الأول'); APP.go('#/phones'); return; }
  var ks=APP.contractState(k);
  var hasOver=ks.overdueAmt>0.5;
  var dueAmt=hasOver ? ks.overdueAmt : (ks.next?ks.next.amount:0);
  var dueDate=hasOver ? oldestOverdue(ks) : (ks.next?ks.next.due:'');
  var msg='الأستاذ/ة '+c.name+'، تذكير بخصوص '+(k.item||'العقد')+':\n'+
    'المبلغ المستحق: '+APP.money(dueAmt)+' ج.م\n'+
    'تاريخ الاستحقاق: '+(dueDate?APP.fmtDate(dueDate):'—')+'\n'+
    'المتبقي الكلي: '+APP.money(ks.balance)+' ج.م\n'+
    (APP.db.settings.company||'')+'\nشكراً لتعاونك.';
  APP.openLink('https://wa.me/'+num+'?text='+encodeURIComponent(msg));
  if(APP.audit) APP.audit('تذكير واتساب', (c.name||'')+' — '+APP.money(dueAmt)+(dueDate?(' · استحقاق '+APP.fmtDate(dueDate)):''), null, {k:kid,c:k.customerId});
  APP.save();
};

/* ================= أرشفة العميل ================= */
APP.isArchived=function(c){ return !!(c && c.archived); };
APP.activeCustomers=function(){ return APP.db.customers.filter(function(c){ return !c.archived; }); };
APP.archiveCustomer=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var st=APP.customerState(c);
  if(st.balance>0.5){
    APP.toast('عليه متبقي '+APP.money(st.balance)+' ج.م — سدده أو احذف عقوده الأول');
    return;
  }
  APP._ar={cid:cid, reason:''};
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>أرشفة العميل</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
    '<div class="meta">'+st.contracts.length+' عقد · المتبقي '+APP.money(st.balance)+' ج.م</div>'+
    '<div style="font-size:11px;color:#3E4C43;margin-top:7px;line-height:1.8">الأرشفة بتشيله من قوايم العملاء والتحصيل والتذكيرات، وبتفضل كل عقوده ودفعاته وسجله في التطبيق والتقارير. تقدر ترجّعه في أي وقت.</div></div>'+
    '<div class="inp"><label>سبب الأرشفة</label><input class="name" placeholder="مثال: عميل خلص ومش هيرجع" oninput="APP._ar.reason=this.value"></div>'+
    '<button class="btn" onclick="APP.doArchive()">أرشف العميل</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button></div></div>';
  document.body.appendChild(ov);
};
APP.doArchive=function(){
  var q=APP._ar; if(!q) return;
  var c=APP.customerOf(q.cid); if(!c){ APP.closeOverlay(); return; }
  c.archived=true; c.archivedAt=APP.today();
  if(APP.audit) APP.audit('أرشفة عميل', (c.name||'')+(q.reason?(' · السبب: '+q.reason):''), null, {c:c.id});
  APP._ar=null;
  APP.save(); APP.closeOverlay(); APP.toast('اتأرشف — مش هيظهر في القوايم');
  APP.go('#/customers'); APP.route();
};
APP.unarchiveCustomer=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  c.archived=false; delete c.archivedAt;
  if(APP.audit) APP.audit('إرجاع عميل من الأرشيف', c.name||'', null, {c:c.id});
  APP.save(); APP.toast('رجع للقوايم'); APP.route();
};

/* ================= حد الائتمان ================= */
APP.creditLimitOf=function(c){ return +((c&&c.creditLimit)||0)||0; };
APP.creditLimitEdit=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var cur=APP.creditLimitOf(c);
  var v=prompt('حد الائتمان للعميل '+c.name+' بالجنيه (0 = بدون حد):', String(cur||0));
  if(v===null) return;
  var n=num(v);
  if(n===null || n<0){ APP.toast('رقم غير صحيح'); return; }
  c.creditLimit=APP.round2(n);
  if(APP.audit) APP.audit('حد ائتمان', (c.name||'')+' — '+(c.creditLimit?APP.money(c.creditLimit)+' ج.م':'بدون حد'), null, {c:c.id});
  APP.save(); APP.toast(c.creditLimit?('حد الائتمان '+APP.money(c.creditLimit)+' ج.م'):'اتشال حد الائتمان'); APP.route();
};
APP.creditBlocked=function(c, addTotal){
  var lim=APP.creditLimitOf(c);
  if(!lim) return null;
  var st=APP.customerState(c);
  var after=APP.round2(st.balance+(+addTotal||0));
  if(after<=lim+0.005) return null;
  return {limit:lim, before:st.balance, after:after};
};

})();
