/* Al-Taysir — مستندات العميل: صور و PDF محفوظة على الجهاز */
(function(){
'use strict';
var APP=window.APP;

APP.DOC_KINDS=[
  {k:'id-front', h:'البطاقة — الوش'},
  {k:'id-back',  h:'البطاقة — الضهر'},
  {k:'contract', h:'نسخة العقد'},
  {k:'signed',   h:'ورق موقّع'},
  {k:'other',    h:'مستند تاني'}
];
APP.docKindLabel=function(k){
  var d=APP.DOC_KINDS.filter(function(x){ return x.k===k; })[0];
  return d? d.h : 'مستند';
};
APP.docsOf=function(c){ return (c && c.docs) || []; };
APP.docIsPdf=function(d){
  return !!d && (((d.mime||'').indexOf('pdf')>=0) || /\.pdf$/i.test(d.path||''));
};

/* ---------- إضافة ---------- */
APP.docKindPick=function(cid, mode){
  var c=APP.customerOf(cid); if(!c) return;
  APP._docPick={cid:cid, kind:'other', mode:mode||'img'};
  var d=document.createElement('div'); d.id='overlay';
  d.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+
      (mode==='pdf'?'ملف PDF':(mode==='cam'?'تصوير مستند':'صورة مستند'))+'</h1></div><div class="scroll">'+
    '<div class="card" style="padding:11px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
      '<div class="meta">اختار نوع المستند الأول — عشان يتحفظ في مكانه الصح</div></div>'+
    '<div class="methods" style="margin-top:8px">'+
      APP.DOC_KINDS.map(function(x){ return '<button class="m" onclick="APP.docKindGo(\''+x.k+'\')">'+x.h+'</button>'; }).join('')+
    '</div>'+
    '<button class="btn ghost" style="margin-top:12px" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  document.body.appendChild(d);
};
APP.docKindGo=function(kind){
  var p=APP._docPick; if(!p) return;
  p.kind=kind;
  APP.closeOverlay();
  if(p.mode==='cam'){
    if(window.A && A.captureDoc) A.captureDoc(p.cid+'|'+kind);
    else APP.toast('الكاميرا على الأندرويد بس');
    return;
  }
  var el=document.getElementById(p.mode==='pdf'?'doc-file-pdf':'doc-file-img');
  if(el) el.click(); else APP.toast('اختيار الملفات مش متاح');
};
APP.docFileChosen=function(input, mode){
  var f=input.files && input.files[0];
  var p=APP._docPick||{};
  try{ input.value=''; }catch(e){}
  if(!f || !p.cid) return;
  if(mode==='pdf' && f.size > 12*1024*1024){ APP.toast('الملف أكبر من ١٢ ميجا — قسّمه أو صوّره'); return; }
  var fr=new FileReader();
  fr.onload=function(){
    var res=String(fr.result||'');
    if(mode==='pdf'){ APP.docSaveData(p.cid, p.kind, f.name, res, 'pdf'); return; }
    APP.docShrink(res, function(small){ APP.docSaveData(p.cid, p.kind, f.name, small, 'jpg'); });
  };
  fr.onerror=function(){ APP.toast('مش قادر أقرا الملف'); };
  fr.readAsDataURL(f);
};
/* تصغير الصورة قبل الحفظ: أقصى ١٦٠٠ بكسل وضغط JPEG ٨٠ */
APP.docShrink=function(dataUrl, cb){
  var img=new Image();
  img.onload=function(){
    var max=1600, w=img.width||0, h=img.height||0;
    if(!w || !h){ APP.toast('الصورة مش صالحة'); return; }
    if(w>max || h>max){ var r=Math.min(max/w, max/h); w=Math.round(w*r); h=Math.round(h*r); }
    var cv=document.createElement('canvas'); cv.width=w; cv.height=h;
    var x=cv.getContext('2d');
    x.fillStyle='#fff'; x.fillRect(0,0,w,h);
    x.drawImage(img,0,0,w,h);
    cb(cv.toDataURL('image/jpeg',0.8));
  };
  img.onerror=function(){ APP.toast('الصورة مش صالحة'); };
  img.src=dataUrl;
};
APP.docSaveData=function(cid, kind, name, dataUrl, ext){
  var path='';
  try{ path=(window.A && A.saveDoc)? A.saveDoc(dataUrl, ext) : ''; }catch(e){ path=''; }
  if(!path){ APP.toast('حفظ المستندات على التليفون بس'); return; }
  APP.docAttach(cid, kind, name, path, ext==='pdf'?'application/pdf':'image/jpeg');
};
APP.docAttach=function(cid, kind, name, path, mime){
  var c=APP.customerOf(cid); if(!c || !path) return;
  if(!c.docs) c.docs=[];
  var d={id:APP.uid('d'), kind:kind||'other', title:String(name||'').slice(0,80),
         path:path, mime:mime||'image/jpeg', addedAt:APP.today()};
  c.docs.push(d);
  if(APP.audit) APP.audit('إضافة مستند', (c.name||'')+' — '+APP.docKindLabel(d.kind)+(d.title?(' · '+d.title):''), null, {c:cid});
  APP.save(); APP.closeOverlay(); APP.toast('اتضاف المستند'); APP.route();
};
/* من الكاميرا (الأندرويد بينده الدالة دي) */
APP.onDoc=function(cid, kind, path){
  APP.docAttach(cid, kind, '', path, 'image/jpeg');
};

/* ---------- عرض ---------- */
APP.docOpen=function(cid, id){
  var c=APP.customerOf(cid); if(!c) return;
  var d=APP.docsOf(c).filter(function(x){ return x.id===id; })[0]; if(!d) return;
  if(APP.docIsPdf(d)) APP.docPdfView(cid, d);
  else APP.docImageView(cid, d);
};
APP.docHead=function(c, d, title){
  return '<div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+APP.esc(title||APP.docKindLabel(d.kind))+'</h1></div>';
};
APP.docMeta=function(c, d){
  return '<div class="card" style="padding:10px 13px"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
    '<div class="meta">'+APP.docKindLabel(d.kind)+(d.title?(' · '+APP.esc(d.title)):'')+' · اتضاف '+APP.fmtDate(d.addedAt)+'</div></div>';
};
APP.docActions=function(c, d){
  return '<div class="methods" style="margin-top:8px">'+
    '<button class="m" onclick="APP.docOpenExternal(\''+d.path+'\')">افتح في تطبيق تاني</button>'+
    '<button class="m" style="color:#B3261E" onclick="APP.docDelete(\''+c.id+'\',\''+d.id+'\')">حذف المستند</button>'+
    '</div>';
};
APP.docOpenExternal=function(path){
  if(window.A && A.openDoc){ A.openDoc(path); return; }
  APP.toast('الفتح بتطبيق خارجي على التليفون بس');
};
APP.docImageView=function(cid, d){
  var c=APP.customerOf(cid)||{};
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>'+APP.esc(APP.docKindLabel(d.kind))+'</h1></div>'+
    '<div class="scroll" style="background:#0E1A13">'+
      '<img src="'+d.path+'" style="width:100%;border-radius:10px;background:#fff">'+
      '<div style="background:#fff;border-radius:12px;padding:10px 13px;margin-top:8px">'+
        '<div class="nm">'+APP.esc(c.name||'')+'</div>'+
        '<div class="meta">'+APP.docKindLabel(d.kind)+(d.title?(' · '+APP.esc(d.title)):'')+' · اتضاف '+APP.fmtDate(d.addedAt)+'</div>'+
        '<div class="methods" style="margin-top:8px">'+
          '<button class="m" onclick="APP.docOpenExternal(\''+d.path+'\')">افتح في تطبيق تاني</button>'+
          '<button class="m" style="color:#B3261E" onclick="APP.docDelete(\''+cid+'\',\''+d.id+'\')">حذف المستند</button>'+
        '</div>'+
      '</div>'+
    '</div></div>';
  document.body.appendChild(ov);
};
APP.docPdfView=function(cid, d){
  var c=APP.customerOf(cid)||{};
  var pages=[];
  try{ pages=(window.A && A.pdfPages)? JSON.parse(A.pdfPages(d.path)||'[]') : []; }catch(e){ pages=[]; }
  var body;
  if(pages && pages.length){
    body='<div class="scroll" style="background:#0E1A13">'+pages.map(function(p,i){
      return '<div style="margin-bottom:8px"><img src="'+p+'" style="width:100%;border-radius:10px;background:#fff">'+
        '<div style="text-align:center;font-size:10px;color:#CFE6D6;margin-top:4px">صفحة '+(i+1)+' من '+pages.length+'</div></div>';
    }).join('')+'</div>';
  } else {
    body='<div class="scroll">'+APP.docMeta(c, d)+
      '<div class="card" style="padding:11px 13px"><div class="empty">مش قادر أعرض صفحات الملف هنا — افتحه بتطبيق PDF على التليفون.</div></div>'+
      APP.docActions(c, d)+'</div>';
  }
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay">'+APP.docHead(c, d, 'PDF · '+APP.docKindLabel(d.kind))+
    (pages && pages.length? ('<div style="background:#fff;padding:8px 13px;border-bottom:1px solid #F1F4F1"><div class="nm">'+APP.esc(c.name||'')+'</div>'+
      '<div class="meta">'+APP.docKindLabel(d.kind)+(d.title?(' · '+APP.esc(d.title)):'')+' · اتضاف '+APP.fmtDate(d.addedAt)+'</div>'+
      '<div class="methods" style="margin-top:6px"><button class="m" onclick="APP.docOpenExternal(\''+d.path+'\')">افتح في تطبيق تاني</button>'+
      '<button class="m" style="color:#B3261E" onclick="APP.docDelete(\''+cid+'\',\''+d.id+'\')">حذف المستند</button></div></div>') : '')+
    body+'</div>';
  document.body.appendChild(ov);
};

/* ---------- حذف ---------- */
APP.docDelete=function(cid, id){
  var c=APP.customerOf(cid); if(!c) return;
  var d=APP.docsOf(c).filter(function(x){ return x.id===id; })[0]; if(!d) return;
  APP._dd={cid:cid, id:id, reason:''};
  var ov=document.createElement('div'); ov.id='overlay';
  ov.innerHTML='<div class="overlay"><div class="topbar"><button class="iconbtn" onclick="APP.closeOverlay()">'+APP.BACK+'</button><h1>حذف مستند</h1></div><div class="scroll">'+
    '<div class="card" style="padding:12px 13px;background:#FDECEA;border-color:#F7D7D2">'+
      '<div style="font-size:13px;font-weight:700;color:#B3261E">متأكد إنك عايز تحذف المستند؟</div>'+
      '<div style="font-size:12px;color:#7A3B35;margin-top:5px">'+APP.esc(c.name||'')+' · '+APP.docKindLabel(d.kind)+'<br>'+
      (d.title? (APP.esc(d.title)+'<br>') : '')+'اتضاف '+APP.fmtDate(d.addedAt)+'</div>'+
      '<div style="font-size:11px;color:#7A3B35;margin-top:7px">الحذف نهائي — الملف بيتشال من التليفون ومش هيرجع إلا من نسخة احتياطية.</div></div>'+
    '<div class="inp"><label>سبب الحذف</label><input class="name" placeholder="مثال: صورة مش واضحة" oninput="APP._dd.reason=this.value"></div>'+
    '<button class="btn" style="margin-top:14px;background:#B3261E" onclick="APP.doDocDelete()">تأكيد الحذف</button>'+
    '<button class="btn ghost" onclick="APP.closeOverlay()">إلغاء</button>'+
    '</div></div>';
  document.body.appendChild(ov);
};
APP.doDocDelete=function(){
  var q=APP._dd; if(!q) return;
  var c=APP.customerOf(q.cid); if(!c) return;
  var d=APP.docsOf(c).filter(function(x){ return x.id===q.id; })[0];
  if(!d){ APP.closeOverlay(); return; }
  c.docs=APP.docsOf(c).filter(function(x){ return x.id!==q.id; });
  try{ if(window.A && A.deleteDoc) A.deleteDoc(d.path); }catch(e){}
  if(APP.audit) APP.audit('حذف مستند', (c.name||'')+' — '+APP.docKindLabel(d.kind)+(d.title?(' · '+d.title):'')+(q.reason?(' · السبب: '+q.reason):''), null, {c:q.cid});
  APP._dd=null;
  APP.save(); APP.closeOverlay(); APP.toast('اتحذف المستند'); APP.route();
};

/* ---------- كارت المستندات في ملف العميل ---------- */
APP.docsCardHtml=function(c){
  var docs=APP.docsOf(c);
  var thumbs=docs.map(function(d){
    var inner = APP.docIsPdf(d)
      ? '<div style="width:104px;height:104px;border-radius:10px;background:#FDECEA;border:1px solid #F7D7D2;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px">'+
          '<b style="color:#B3261E;font-size:13px">PDF</b><span style="font-size:9px;color:#7A3B35">'+APP.esc((d.title||'').slice(0,14)||'ملف')+'</span></div>'
      : '<img src="'+d.path+'" style="width:104px;height:104px;object-fit:cover;border-radius:10px;background:#fff;border:1px solid #E7ECE8">';
    return '<div style="text-align:center;cursor:pointer" onclick="APP.docOpen(\''+c.id+'\',\''+d.id+'\')">'+inner+
      '<div style="font-size:9px;color:#6B7A70;margin-top:3px;max-width:104px">'+APP.esc(APP.docKindLabel(d.kind))+'</div></div>';
  }).join('');
  return '<div class="note2" id="docs-card" style="margin-top:10px">'+
    '<div class="h"><span class="t">مستندات العميل</span><span class="chip '+(docs.length?'g':'n')+'">'+docs.length+' مستند</span></div>'+
    '<div class="b">'+(docs.length? 'البطاقة (وش وضهر) · نسخة العقد · أي ورق موقّع — كلها محفوظة على التليفون.' : '<span style="color:#9AA69D">مفيش مستندات لسه — ضيف صورة البطاقة (وش وضهر) ونسخة العقد وأي ورق موقّع.</span>')+'</div>'+
    (docs.length? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:9px">'+thumbs+'</div>' : '')+
    '<div class="methods" style="margin-top:9px">'+
      '<button class="m" onclick="APP.docKindPick(\''+c.id+'\',\'img\')">صورة من الجاليري</button>'+
      '<button class="m" onclick="APP.docKindPick(\''+c.id+'\',\'cam\')">تصوير بالكاميرا</button>'+
      '<button class="m" onclick="APP.docKindPick(\''+c.id+'\',\'pdf\')">ملف PDF</button>'+
    '</div></div>';
};
})();
