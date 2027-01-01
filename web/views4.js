/* Al-Taysir — Excel export (real .xlsx) + reports 6..10 */
(function(){
'use strict';
var APP=window.APP;

/* ================= tiny ZIP (store, no compression) ================= */
var CRC_TABLE=(function(){
  var t=new Uint32Array(256), c, n, k;
  for(n=0;n<256;n++){ c=n; for(k=0;k<8;k++){ c = (c&1)? (0xEDB88320 ^ (c>>>1)) : (c>>>1); } t[n]=c>>>0; }
  return t;
})();
function crc32(buf){
  var c=0xFFFFFFFF;
  for(var i=0;i<buf.length;i++){ c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c>>>8); }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function utf8(str){
  var out=[], i, c;
  for(i=0;i<str.length;i++){
    c=str.charCodeAt(i);
    if(c<0x80) out.push(c);
    else if(c<0x800){ out.push(0xC0|(c>>6), 0x80|(c&63)); }
    else if(c>=0xD800 && c<0xDC00 && i+1<str.length){
      var c2=str.charCodeAt(++i);
      var cp=0x10000+((c-0xD800)<<10)+(c2-0xDC00);
      out.push(0xF0|(cp>>18), 0x80|((cp>>12)&63), 0x80|((cp>>6)&63), 0x80|(cp&63));
    }
    else out.push(0xE0|(c>>12), 0x80|((c>>6)&63), 0x80|(c&63));
  }
  return new Uint8Array(out);
}
function u16(n){ return [n&0xFF, (n>>>8)&0xFF]; }
function u32(n){ return [n&0xFF, (n>>>8)&0xFF, (n>>>16)&0xFF, (n>>>24)&0xFF]; }
function dosTime(d){
  var time=((d.getHours()&31)<<11)|((d.getMinutes()&63)<<5)|((Math.floor(d.getSeconds()/2))&31);
  var date=(((d.getFullYear()-1980)&127)<<9)|(((d.getMonth()+1)&15)<<5)|(d.getDate()&31);
  return {time:time, date:date};
}
function zip(files){
  var parts=[], central=[], offset=0, dt=dosTime(new Date());
  files.forEach(function(f){
    var name=utf8(f.name), data=f.data, crc=crc32(data);
    var lh=[].concat([0x50,0x4b,0x03,0x04], u16(20), u16(0), u16(0), u16(dt.time), u16(dt.date),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
    parts.push(new Uint8Array(lh), name, data);
    central.push({name:name, crc:crc, size:data.length, offset:offset});
    offset += lh.length + name.length + data.length;
  });
  var cd=[], cdStart=offset, cdSize=0;
  central.forEach(function(c){
    var h=[].concat([0x50,0x4b,0x01,0x02], u16(20), u16(20), u16(0), u16(0), u16(dt.time), u16(dt.date),
      u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset));
    cd.push(new Uint8Array(h), c.name);
    cdSize += h.length + c.name.length;
  });
  var eocd=new Uint8Array([].concat([0x50,0x4b,0x05,0x06], u16(0), u16(0), u16(central.length), u16(central.length),
    u32(cdSize), u32(cdStart), u16(0)));
  var all=parts.concat(cd); all.push(eocd);
  var total=all.reduce(function(a,x){ return a+x.length; },0);
  var out=new Uint8Array(total), p=0;
  all.forEach(function(x){ out.set(x,p); p+=x.length; });
  return out;
}
function b64(bytes){
  var s='', i, chunk=0x8000;
  for(i=0;i<bytes.length;i+=chunk){ s += String.fromCharCode.apply(null, bytes.subarray(i,i+chunk)); }
  return btoa(s);
}

/* ================= tiny XLSX writer ================= */
function xesc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function colName(n){ var s=''; n++; while(n>0){ var m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=Math.floor((n-1)/26); } return s; }
/* تاريخ إكسل حقيقي: رقم تسلسلي من 1899-12-30 مع تنسيق dd/mm/yyyy (مش نص) */
function excelSerial(iso){
  var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
  if(!m) return null;
  var days=Math.round((Date.UTC(+m[1], +m[2]-1, +m[3]) - Date.UTC(1899,11,30))/86400000);
  return days>0? days : null;
}
function cellXml(ref, val, style){
  if(val && typeof val==='object' && val.n!==undefined){
    var iv=+val.n;
    if(!isFinite(iv)) return '<c r="'+ref+'"/>';
    return '<c r="'+ref+'" s="'+(val.int?4:2)+'"><v>'+iv+'</v></c>';
  }
  if(val && typeof val==='object' && val.date!==undefined){
    var n=excelSerial(val.date);
    if(n===null) return '<c r="'+ref+'"'+(style?' s="'+style+'"':'')+'/>';
    return '<c r="'+ref+'" s="3"><v>'+n+'</v></c>';
  }
  if(val===null || val===undefined || val==='') return '<c r="'+ref+'"'+(style?' s="'+style+'"':'')+'/>';
  if(typeof val==='number' && isFinite(val)) return '<c r="'+ref+'"'+(style?' s="'+style+'"':'')+'><v>'+val+'</v></c>';
  return '<c r="'+ref+'" t="inlineStr"'+(style?' s="'+style+'"':'')+'><is><t xml:space="preserve">'+xesc(val)+'</t></is></c>';
}
function sheetXml(sh){
  var cols=(sh.cols||[]).map(function(c,i){
    return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(c.w||16)+'" customWidth="1"/>';
  }).join('');
  var rows='', headRow=sh.note? 3 : 2;
  rows+='<row r="1">'+cellXml('A1', sh.title, 1)+'</row>';
  if(sh.note) rows+='<row r="2" ht="42" customHeight="1">'+cellXml('A2', sh.note, 0)+'</row>';
  rows+='<row r="'+headRow+'">'+sh.cols.map(function(c,i){ return cellXml(colName(i)+headRow, c.h, 1); }).join('')+'</row>';
  sh.rows.forEach(function(r,ri){
    var n=headRow+1+ri, cells='';
    for(var ci=0; ci<sh.cols.length; ci++){
      var v=r[ci];
      var st = (typeof v==='number' && sh.cols[ci].num!==false) ? 2 : 0;
      cells += cellXml(colName(ci)+n, v, st);
    }
    rows+='<row r="'+n+'">'+cells+'</row>';
  });
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
   '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
   '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'+
   '<sheetViews><sheetView rightToLeft="1" workbookViewId="0">'+
   '<pane ySplit="'+headRow+'" topLeftCell="A'+(headRow+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
   (cols? '<cols>'+cols+'</cols>':'')+
   '<sheetData>'+rows+'</sheetData>'+
   '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>'+
   '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}
var STYLES='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
 '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>'+
 '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'+
 '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
 '<fill><patternFill patternType="solid"><fgColor rgb="FFEAF4EC"/><bgColor indexed="64"/></patternFill></fill></fills>'+
 '<borders count="1"><border/></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
 '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'+
 '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'+
 '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'+
 '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'+
 '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

APP.xlsx = function(sheets, fileTitle){
  var names=sheets.map(function(s,i){
    var n=(s.name||('ورقة'+(i+1))).replace(/[\\\/\?\*\[\]:]/g,' ').slice(0,31);
    return n;
  });
  var files=[];
  var ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+
    sheets.map(function(s,i){ return '<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('')+
    '</Types>';
  files.push({name:'[Content_Types].xml', data:utf8(ct)});
  files.push({name:'_rels/.rels', data:utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')});
  var wb='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+
    names.map(function(n,i){ return '<sheet name="'+xesc(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>'; }).join('')+
    '</sheets></workbook>';
  files.push({name:'xl/workbook.xml', data:utf8(wb)});
  var rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    sheets.map(function(s,i){ return '<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>'; }).join('')+
    '<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+
    '</Relationships>';
  files.push({name:'xl/_rels/workbook.xml.rels', data:utf8(rels)});
  files.push({name:'xl/styles.xml', data:utf8(STYLES)});
  sheets.forEach(function(s,i){ files.push({name:'xl/worksheets/sheet'+(i+1)+'.xml', data:utf8(sheetXml(s))}); });
  return b64(zip(files));
};

/* ============ تصدير كامل: سبع شيتات بتواريخ وأرقام حقيقية + ملخص ============ */
APP.FULL_EXPORT_NOTE='ده ملف للقراءة والتعديل برّه. أي تعديل فيه مش بيرجع للتطبيق.';
APP.fullExcelSheets=function(){
  var D=function(s){ return {date:s}; };
  var company=(APP.db.settings&&APP.db.settings.company)||'التيسير';
  var today=APP.today();
  /* العملاء */
  var cust=APP.db.customers.map(function(c){
    var st=APP.customerState(c);
    return [c.name||'', c.phone||'', c.createdAt? D(c.createdAt) : '', st.contracts.length,
            APP.round2(st.total), APP.round2(st.paid), APP.round2(st.balance),
            APP.round2(st.overdueAmt), APP.round2(st.credit||0)];
  });
  /* العقود */
  var cons=APP.db.contracts.map(function(k){
    var ks=APP.contractState(k), c=APP.customerOf(k.customerId);
    var status = k.cancelled? 'ملغي' : (k.freezeFrom? 'مجمّد' : (ks.balance<=0.005? 'مسدد' : 'نشط'));
    return [c?c.name:'', k.item||'', k.date? D(k.date):'', APP.regDateOf(k)? D(APP.regDateOf(k)):'',
            APP.round2(+k.cash||0), APP.round2(+k.deposit||0), +k.months||0,
            APP.cardTotal(k,ks), APP.round2(ks.paid), APP.round2(ks.balance), APP.round2(ks.overdueAmt),
            status, +k.warrantyMonths||0];
  });
  /* الدفعات */
  var byId={}; APP.db.contracts.forEach(function(k){ byId[k.id]=k; });
  var pdOf=function(p){ return p.date || (byId[p.contractId]? APP.regDateOf(byId[p.contractId]) : ''); };
  var pays=APP.db.payments.slice().sort(function(a,b){ var x=pdOf(a), y=pdOf(b); return x<y?-1:(x>y?1:0); })
    .map(function(p){
      var k=byId[p.contractId], c=k?APP.customerOf(k.customerId):null;
      /* الدفعة اللي من غير تاريخ بتتاخد بتاريخ تسجيل عقدها — نفس قاعدة التقارير */
      var pd=p.date || (k? APP.regDateOf(k) : '');
      var note=p.note||'';
      if(!pd) note=(note? note+' · ':'')+'تاريخ الدفعة مش مسجل في التطبيق';
      return [pd? D(pd):'', APP.payEntryText(p), c?c.name:'', k?(k.item||''):'', APP.round2(+p.amount||0), p.method||'كاش', note];
    });
  /* المصروفات */
  var exps=(APP.db.expenses||[]).slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?-1:1; })
    .map(function(e){ return [e.date? D(e.date):'', e.title||e.name||e.what||'', APP.round2(+e.amount||0), e.note||'']; });
  /* المسحوبات */
  var pname={}; (APP.db.partners||[]).forEach(function(p){ pname[p.id]=p.name||''; });
  var wds=(APP.db.withdrawals||[]).slice().sort(function(a,b){ return (a.date||'')<(b.date||'')?-1:1; })
    .map(function(w){ return [w.date? D(w.date):'', pname[w.partnerId]||w.partnerName||'', APP.round2(+w.amount||0), w.note||'']; });
  /* المساهمين */
  var cap=(APP.db.partners||[]).reduce(function(a,p){ return a+(+p.amount||0); },0);
  var parts=(APP.db.partners||[]).map(function(p){
    var amt=APP.round2(+p.amount||0);
    var wd=APP.round2((APP.db.withdrawals||[]).filter(function(w){ return w.partnerId===p.id; })
      .reduce(function(a,w){ return a+(+w.amount||0); },0));
    return [p.name||'', amt, p.amountDate? D(p.amountDate):'', cap>0? APP.round2(amt/cap*100) : 0, wd];
  });
  /* الأرقام اللي في الملخص — من نفس محرك الشاشات */
  var sumBal=0, sumOd=0, sumCr=0, sumTot=0, sumPaid=0;
  APP.db.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    sumBal=APP.round2(sumBal+ks.balance); sumOd=APP.round2(sumOd+ks.overdueAmt);
    sumCr=APP.round2(sumCr+(ks.credit||0)); sumTot=APP.round2(sumTot+APP.cardTotal(k,ks)); sumPaid=APP.round2(sumPaid+ks.paid);
  });
  var cash=APP.cashLedger(today).balance;
  var expTotal=APP.round2((APP.db.expenses||[]).reduce(function(a,e){ return a+(+e.amount||0); },0));
  var wdTotal=APP.round2((APP.db.withdrawals||[]).reduce(function(a,w){ return a+(+w.amount||0); },0));
  var I=function(v){ return {n:v, int:true}; };
  var summary=[
    ['عدد العملاء', I(APP.db.customers.length)],
    ['عدد العقود', I(APP.db.contracts.length)],
    ['عدد الدفعات', I(APP.db.payments.length)],
    ['إجمالي التعاقد', sumTot],
    ['إجمالي المدفوع', sumPaid],
    ['إجمالي المتبقي على العملاء', sumBal],
    ['المتأخر', sumOd],
    ['الرصيد الدائن للعملاء', sumCr],
    ['النقدي المتاح', APP.round2(cash)],
    ['إجمالي المصروفات', expTotal],
    ['إجمالي مسحوبات المساهمين', wdTotal],
    ['تاريخ الملف', D(today)]
  ];
  return [
    {name:'ملخص', title:'ملخص — '+company+' — '+APP.fmtDate(today), note:APP.FULL_EXPORT_NOTE,
     cols:[{h:'البند',w:34},{h:'القيمة',w:18}], rows:summary},
    {name:'العملاء', title:'العملاء — '+company,
     cols:[{h:'العميل',w:26},{h:'التليفون',w:15},{h:'تاريخ الإضافة',w:13},{h:'عدد العقود',w:11},
           {h:'إجمالي التعاقد',w:15},{h:'المدفوع',w:14},{h:'المتبقي',w:14},{h:'المتأخر',w:13},{h:'رصيد دائن',w:12}],
     rows:cust},
    {name:'العقود', title:'العقود — '+company,
     cols:[{h:'العميل',w:24},{h:'الصنف',w:22},{h:'تاريخ البداية',w:13},{h:'تاريخ التسجيل',w:13},
           {h:'سعر الكاش',w:13},{h:'المقدم',w:12},{h:'عدد الأقساط',w:11},{h:'إجمالي العقد',w:14},
           {h:'المدفوع',w:13},{h:'المتبقي',w:13},{h:'المتأخر',w:12},{h:'الحالة',w:10},{h:'الضمان (شهور)',w:11}],
     rows:cons},
    {name:'الدفعات', title:'الدفعات — '+company,
     cols:[{h:'التاريخ',w:13},{h:'تاريخ الإدخال',w:14},{h:'العميل',w:24},{h:'الصنف',w:20},{h:'المبلغ',w:13},{h:'الطريقة',w:11},{h:'ملاحظة',w:24}],
     rows:pays},
    {name:'المصروفات', title:'المصروفات — '+company,
     cols:[{h:'التاريخ',w:13},{h:'البيان',w:26},{h:'المبلغ',w:13},{h:'ملاحظة',w:24}],
     rows:exps},
    {name:'المسحوبات', title:'مسحوبات المساهمين — '+company,
     cols:[{h:'التاريخ',w:13},{h:'المساهم',w:22},{h:'المبلغ',w:13},{h:'ملاحظة',w:24}],
     rows:wds},
    {name:'المساهمين', title:'المساهمين — '+company,
     cols:[{h:'المساهم',w:22},{h:'المبلغ',w:14},{h:'تاريخ الدخول',w:13},{h:'النسبة %',w:11},{h:'إجمالي المسحوبات',w:14}],
     rows:parts}
  ];
};
APP.exportFullExcel=function(){
  var name='Taysir-كل-البيانات-'+APP.today()+'.xlsx';
  var b=APP.xlsx(APP.fullExcelSheets(), name);
  APP.saveFile(name, b, XMIME);
  if(APP.audit) APP.audit('تصدير كل البيانات إكسل','ملف واحد بسبع شيتات — '+name);
  APP.toast('تم تجهيز ملف Excel');
  return name;
};

APP.saveFile=function(name, base64, mime){
  if(window.A && A.shareBase64){ A.shareBase64(name, base64, mime); return true; }
  var a=document.createElement('a');
  a.href='data:'+mime+';base64,'+base64; a.download=name;
  document.body.appendChild(a); a.click(); a.remove();
  return true;
};
var XMIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
APP.exportSheets=function(sheets, fileName){
  var b=APP.xlsx(sheets, fileName);
  APP.saveFile(fileName, b, XMIME);
  APP.toast('تم تجهيز ملف Excel');
};
APP.exportOne=function(id){
  var r=APP.REPORT_DEFS.filter(function(x){ return x.id===id; })[0];
  if(!r) return;
  var sh=(typeof r.sheet==='function') ? r.sheet()
    : {name:r.name, title:r.title+' — '+APP.db.settings.company, cols:r.cols||[],
       rows:(typeof r.rows==='function'? r.rows() : (r.rows||[]))};
  APP.exportSheets([sh], 'Taysir-'+r.file+'-'+APP.today()+'.xlsx');
};

/* ================= report data ================= */
function num(x){ return APP.round2(x); }
function paidOffRows(){
  var out=[];
  APP.db.customers.forEach(function(c){
    var st=APP.customerState(c);
    if(st.balance>0.5) return;
    var pays=APP.db.payments.filter(function(p){ return st.contracts.some(function(k){ return k.id===p.contractId; }); });
    var last=pays.map(function(p){ return p.date||''; }).sort().pop()||'';
    out.push([c.name, st.contracts.length, num(st.total), num(st.paid), last?APP.fmtDate(last):'—']);
  });
  return out.sort(function(a,b){ return b[2]-a[2]; });
}
function topDebtRows(){
  return APP.db.customers.map(function(c){ var st=APP.customerState(c); return {c:c, st:st}; })
    .filter(function(r){ return r.st.balance>0.5; })
    .sort(function(a,b){ return b.st.balance-a.st.balance; })
    .slice(0,10)
    .map(function(r){ return [r.c.name, num(r.st.balance), num(r.st.overdueAmt), r.st.contracts.length]; });
}
function monthSalesRows(){
  var mk=APP.today().slice(0,7), out=[];
  APP.db.contracts.filter(function(k){ return (k.date||'').slice(0,7)===mk; })
    .sort(function(a,b){ return a.date<b.date?-1:1; })
    .forEach(function(k){
      var c=APP.customerOf(k.customerId);
      out.push([APP.fmtDate(k.date), c?c.name:'', k.item||'', num(k.cash), num(k.total)]);
    });
  return out;
}
function collect12Rows(){
  var out=[], d=new Date();
  for(var i=11;i>=0;i--){
    var t=new Date(d.getFullYear(), d.getMonth()-i, 1);
    var key=t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2);
    var sum=0, cnt=0;
    APP.db.payments.forEach(function(p){ if((p.date||'').slice(0,7)===key){ sum+=+p.amount||0; cnt++; } });
    out.push([APP.monthName(key), num(sum), cnt]);
  }
  return out;
}
function agingRows(){
  var rows={}, tot=[0,0,0,0];
  APP.openInstallments().forEach(function(x){
    if(x.late<=0) return;
    var b=x.late<=30?0:(x.late<=60?1:2);
    var r=rows[x.cid]||(rows[x.cid]=[x.name,0,0,0,0]);
    r[b+1]=num(r[b+1]+x.amount); r[4]=num(r[4]+x.amount);
    tot[b]=num(tot[b]+x.amount); tot[3]=num(tot[3]+x.amount);
  });
  var list=Object.keys(rows).map(function(k){ return rows[k]; }).sort(function(a,b){ return b[4]-a[4]; });
  list.push(['الإجمالي', tot[0], tot[1], tot[2], tot[3]]);
  return list;
}
function weekRows(){
  var today=APP.today(), end=APP.addDays(today,7);
  return APP.openInstallments().filter(function(x){ return x.due>=today && x.due<=end; })
    .sort(function(a,b){ return a.due<b.due?-1:1; })
    .map(function(x){ return [APP.fmtDate(x.due), APP.dayName(x.due), x.name, x.item, x.n, num(x.amount)]; });
}
function collectRows(){
  var mk=APP.today().slice(0,7), due={}, col={}, out=[];
  APP.openInstallments().forEach(function(x){ if(x.due.slice(0,7)===mk) due[x.due]=num((due[x.due]||0)+x.amount); });
  APP.db.payments.forEach(function(p){ if((p.date||'').slice(0,7)===mk) col[p.date]=num((col[p.date]||0)+p.amount); });
  Object.keys(due).concat(Object.keys(col)).filter(function(v,i,a){ return a.indexOf(v)===i; }).sort().forEach(function(d){
    out.push([APP.fmtDate(d), num(due[d]||0), num(col[d]||0), num((col[d]||0)-(due[d]||0))]);
  });
  return out;
}
function profitRows(){
  var realized=0, expected=0, paid=0, bal=0, per={};
  APP.db.contracts.forEach(function(k){
    var ks=APP.contractState(k);
    var profit=num(ks.total+(+k.deposit||0)-(+k.cash||0));
    var rate=(ks.total>0)? profit/ks.total:0;
    realized=num(realized+ks.paid*rate); expected=num(expected+ks.balance*rate);
    paid=num(paid+ks.paid); bal=num(bal+ks.balance);
  });
  APP.db.payments.forEach(function(p){
    var k=APP.db.contracts.filter(function(x){ return x.id===p.contractId; })[0]; if(!k) return;
    var ks2=APP.contractState(k);
    var profit=num(ks2.total+(+k.deposit||0)-(+k.cash||0));
    var rate=(ks2.total>0)? profit/ks2.total:0;
    var m=(p.date||'').slice(0,7); if(!m) return;
    per[m]=num((per[m]||0)+(+p.amount||0)*rate);
  });
  var out=[['ربح محقّق (من المقبوض)', realized],['ربح متوقع (من المتبقي)', expected],
           ['إجمالي الربح', num(realized+expected)],['إجمالي المحصّل', paid],['إجمالي المتبقي', bal]];
  Object.keys(per).sort().reverse().forEach(function(m){ out.push(['ربح '+APP.monthName(m), per[m]]); });
  return out;
}
function itemsRows(){
  var map={};
  APP.db.contracts.forEach(function(k){
    var cat=APP.itemCategory(k.item), st=APP.contractState(k);
    var r=map[cat]||(map[cat]=[cat,0,0,0,0]);
    r[1]++; r[2]=num(r[2]+(+k.total||0)); r[3]=num(r[3]+st.balance); r[4]=num(r[4]+st.overdueAmt);
  });
  return Object.keys(map).map(function(k){ return map[k]; }).sort(function(a,b){ return b[3]-a[3]; });
}

APP.REPORT_DEFS=[
 {id:'aging', name:'أعمار المتأخرات', file:'aging', title:'أعمار المتأخرات حتى '+APP.fmtDate(APP.today()),
  cols:[{h:'العميل',w:26},{h:'١–٣٠ يوم',w:14},{h:'٣١–٦٠ يوم',w:14},{h:'أكتر من ٦٠',w:14},{h:'الإجمالي',w:14}],
  rows:agingRows},
 {id:'week', name:'أقساط الأسبوع الجاي', file:'week', title:'أقساط الأسبوع الجاي',
  cols:[{h:'التاريخ',w:13},{h:'اليوم',w:11},{h:'العميل',w:24},{h:'الصنف',w:20},{h:'القسط',w:8},{h:'المبلغ',w:13}],
  rows:weekRows},
 {id:'collect', name:'التحصيل الشهر ده', file:'collect', title:'التحصيل يوم بيوم — '+APP.monthName(APP.today().slice(0,7)),
  cols:[{h:'اليوم',w:13},{h:'مستحق',w:13},{h:'محصّل',w:13},{h:'الفرق',w:13}],
  rows:collectRows},
 {id:'profit', name:'الأرباح', file:'profit', title:'الأرباح — محقّق ومتوقع',
  cols:[{h:'البند',w:28},{h:'القيمة',w:16}],
  rows:profitRows},
 {id:'items', name:'حسب الصنف', file:'items', title:'حسب الصنف',
  cols:[{h:'الصنف',w:24},{h:'عقود',w:9},{h:'القيمة',w:14},{h:'متبقي',w:14},{h:'متأخر',w:14}],
  rows:itemsRows},
 {id:'paidoff', name:'العملاء اللي خلصوا السداد', file:'paidoff', title:'العملاء اللي خلصوا السداد',
  cols:[{h:'العميل',w:26},{h:'عدد العقود',w:11},{h:'إجمالي العقود',w:15},{h:'إجمالي المدفوع',w:15},{h:'آخر دفعة',w:13}],
  rows:paidOffRows},
 {id:'top10', name:'أكبر ١٠ مديونية', file:'top10', title:'أكبر ١٠ مديونية',
  cols:[{h:'العميل',w:26},{h:'الرصيد',w:15},{h:'منه متأخر',w:15},{h:'عدد العقود',w:11}],
  rows:topDebtRows},
 {id:'sales', name:'مبيعات الشهر', file:'sales', title:'مبيعات '+APP.monthName(APP.today().slice(0,7)),
  cols:[{h:'التاريخ',w:13},{h:'العميل',w:24},{h:'الصنف',w:22},{h:'سعر الكاش',w:14},{h:'إجمالي العقد',w:15}],
  rows:monthSalesRows},
 {id:'collect12', name:'تحصيل آخر ١٢ شهر', file:'collect12', title:'التحصيل آخر ١٢ شهر',
  cols:[{h:'الشهر',w:16},{h:'المحصّل',w:15},{h:'عدد الدفعات',w:12}],
  rows:collect12Rows},
 {id:'partners', name:'المساهمين', file:'partners', title:'حقوق المساهمين حتى '+APP.fmtDate(APP.today()),
  cols:[{h:'المساهم',w:24},{h:'المبلغ',w:14},{h:'تاريخ المبلغ',w:12},{h:'ملاحظة',w:20},{h:'النسبة %',w:11},{h:'نصيبه من الربح المحقق',w:18},{h:'المسحوبات',w:14},{h:'الصافي المستحق',w:16}],
  rows:partnersRows},
 {id:'changes', name:'أقساط اتأجلت أو اتعدلت', file:'changes', title:'الأقساط المتأجلة والمعدّلة حتى '+APP.fmtDate(APP.today()),
  cols:[{h:'التاريخ',w:13},{h:'النوع',w:14},{h:'العميل',w:22},{h:'الصنف',w:18},{h:'البند',w:14},{h:'قبل',w:20},{h:'بعد',w:20},{h:'الفرق',w:12}],
  rows:function(){ return (APP.changeRows?APP.changeRows({}):[]).map(function(r){ return [APP.fmtDate(r.date), r.type, r.name, r.item, r.what, r.from, r.to, r.diff]; }); }},
 {id:'warranty', name:'الضمانات', file:'warranty', title:'الضمانات حتى '+APP.fmtDate(APP.today()),
  cols:[{h:'العميل',w:24},{h:'الصنف',w:24},{h:'بداية العقد',w:13},{h:'الشهور',w:9},{h:'ينتهي',w:13},{h:'الباقي (يوم)',w:11},{h:'الحالة',w:13}],
  rows:warrantySheetRows}
];
function partnersRows(){
  var wb=(APP.withdrawByPartner?APP.withdrawByPartner():{});
  var rows=APP.partnerRows().map(function(r){
    var w=APP.round2(r.withdrawn!==undefined?r.withdrawn:(wb[r.id]||0));
    return [r.name, num(r.amount), (r.amountDate?APP.fmtDate(r.amountDate):''), r.note||'',
            r.pct, num(r.share), num(w), num(APP.round2(r.share-w))];
  });
  var t=rows.reduce(function(a,r){ return [a[0], num(a[1]+r[1]), '', '', '', num(a[5]+r[5]), num(a[6]+r[6]), num(a[7]+r[7])]; },['الإجمالي',0,'','','',0,0,0]);
  rows.push(t);
  return rows;
}
function warrantySheetRows(){
  return APP.warrantyRows().map(function(r){
    return [r.name, r.item, APP.fmtDate(r.sale), r.months, APP.fmtDate(r.end), r.left,
            r.left<0?'خلص':'ساري'];
  });
}
APP.REPORT_DEFS.forEach(function(r){
  r.sheet=function(){ return {name:r.name, title:r.title+' — '+APP.db.settings.company, cols:r.cols, rows:r.rows()}; };
});

APP.exportStatement=function(cid){
  var c=APP.customerOf(cid); if(!c) return;
  var st=APP.customerState(c);
  var rows=st.contracts.map(function(k){
    var ks=APP.contractState(k);
    return [k.item||'عقد', APP.fmtDate(k.date), num(+k.total||0), num(ks.paid), num(ks.balance)];
  });
  rows.push(['الإجمالي','',num(st.total),num(st.paid),num(st.balance)]);
  var pays=APP.db.payments.filter(function(p){ return st.contracts.some(function(k){ return k.id===p.contractId; }); })
    .sort(function(a,b){ return (a.date||'')<(b.date||'')?1:-1; });
  var sheets=[
    {name:'العقود', title:'كشف حساب — '+c.name+' — '+APP.fmtDate(APP.today()),
     cols:[{h:'الصنف',w:22},{h:'التاريخ',w:13},{h:'الإجمالي',w:14},{h:'مدفوع',w:14},{h:'متبقي',w:14}], rows:rows},
    {name:'الدفعات', title:'دفعات — '+c.name,
     cols:[{h:'التاريخ',w:13},{h:'تاريخ الإدخال',w:14},{h:'المبلغ',w:14},{h:'الطريقة',w:12},{h:'ملاحظة',w:26}],
     rows:pays.map(function(p){ return [APP.fmtDate(p.date), APP.payEntryText(p), num(+p.amount||0), p.method||'كاش', p.note||'']; })}
  ];
  APP.exportSheets(sheets, 'Taysir-كشف-'+c.name.replace(/\s+/g,'_')+'-'+APP.today()+'.xlsx');
};

APP.exportAll=function(){
  /* أي تقرير اتضاف بعد ما اتعرّفت التقارير (زي مسحوبات المساهمين) مالوش sheet — بنبنيه على الطاير */
  var sheets=APP.REPORT_DEFS.map(function(r){
    if(typeof r.sheet==='function') return r.sheet();
    return {name:r.name, title:r.title+' — '+APP.db.settings.company, cols:r.cols||[],
            rows:(typeof r.rows==='function'? r.rows() : (r.rows||[]))};
  });
  APP.exportSheets(sheets, 'Taysir-تقارير-'+APP.today()+'.xlsx');
};

/* generic table screen for the new reports */
APP.viewReport=function(id){
  var r=APP.REPORT_DEFS.filter(function(x){ return x.id===id; })[0];
  if(!r){ APP.go('#/reports'); return; }
  var rows=r.rows();
  var h=APP.header({back:'APP.go(\'#/reports\')', title:r.name, sub:'حتى '+APP.fmtDate(APP.today())});
  h+='<div class="scroll">'+APP.reportStrip('حتى '+APP.fmtDate(APP.today()),'الكل');
  h+='<div class="card" style="overflow-x:auto"><table><thead><tr>'+
     r.cols.map(function(c){ return '<th>'+APP.esc(c.h)+'</th>'; }).join('')+'</tr></thead><tbody>'+
     (rows.length? rows.map(function(row){
        return '<tr>'+row.map(function(v,i){
          return '<td'+(typeof v==='number'?' class="num"':'')+'>'+ (typeof v==='number'? APP.money(v) : APP.esc(v)) +'</td>';
        }).join('')+'</tr>';
     }).join('') : '<tr><td colspan="'+r.cols.length+'" class="empty">مفيش بيانات</td></tr>')+
     '</tbody></table></div>';
  h+='<button class="btn" style="margin-top:6px" onclick="APP.exportOne(\''+id+'\')">تصدير Excel</button>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};

APP.VIEWS.repPaidOff=function(){ APP.viewReport('paidoff'); };
APP.VIEWS.repTop10=function(){ APP.viewReport('top10'); };
APP.VIEWS.repSales=function(){ APP.viewReport('sales'); };
APP.VIEWS.repCollect12=function(){ APP.viewReport('collect12'); };
APP.VIEWS.repExport=function(){
  var h=APP.header({back:'APP.go(\'#/reports\')', title:'تصدير Excel', sub:'ملف .xlsx حقيقي'});
  h+='<div class="scroll">';
  h+='<div class="card" style="padding:13px"><div style="font-size:12px;line-height:1.7;color:#3E4C43">ملف Excel فيه كل التقارير، كل تقرير في ورقة لوحده، بالعناوين والأرقام والأعمدة العربية من اليمين للشمال.</div></div>';
  h+='<button class="btn" onclick="APP.exportAll()">تصدير كل التقارير (Excel)</button>'+
     '<button class="btn ghost" onclick="APP.exportFullExcel()">تصدير كل البيانات إكسل (كل الجداول + ملخص)</button>'+'<button class="btn ghost" style="margin-top:8px" onclick="APP.exportYearLedger()">سجل المعاملات المالية — سنة بسنة (يبدأ بالسنة الجديدة)</button>'+'<button class="btn ghost" style="margin-top:8px" onclick="APP.go(\'#/ledger-import\')">استيراد تعديلات من ملف السجل (بعد ما تعدله في Excel)</button>';
  h+='<div class="sectionhead"><h2>تصدير تقرير واحد</h2></div><div class="card">'+
     APP.REPORT_DEFS.map(function(r){
       return '<button class="row" onclick="APP.exportOne(\''+r.id+'\')"><div class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B3A" stroke-width="1.8"><path d="M12 3v12M8 11l4 4 4-4M4 19h16"/></svg></div>'+
         '<div><div class="nm">'+r.name+'</div><div class="meta">ورقة واحدة</div></div><div class="end"><span class="chip g">xlsx</span></div></button>';
     }).join('')+'</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,null);
};
})();
