/* Al-Taysir — طباعة حرارية (ESC/POS) — نفس تنفيذ ماربيلا vc94 اللي أحمد أكد إنه بيطبع على طابعته */
(function(){
'use strict';
var APP=window.APP;

var tpFound=[], tpScanning=false, printing=false, printRes=null;
var DEFAULTS={mode:'',addr:'',name:'',type:1,host:'',port:9100,paper:58,cut:false};

APP.tpSet=function(){
  var s=(APP.db.settings||{}).tp||{};
  return Object.assign({},DEFAULTS,s);
};
APP.tpSave=function(o){
  APP.db.settings.tp=Object.assign(APP.tpSet(),o);
  APP.save();
  return APP.tpSet();
};
APP.hasNative=function(){ return !!(window.AndroidApp && window.AndroidApp.printBytes); };

/* ---------- قايمة الأجهزة ---------- */
function tpListHtml(){
  var sorted=tpFound.slice().sort(function(a,b){
    return (b.printer-a.printer) || (b.bonded-a.bonded) || ((b.name?1:0)-(a.name?1:0));
  });
  var h='';
  if(tpScanning && !tpFound.length) h+='<div class="empty" style="padding:10px 0">بيدوّر على طابعات…</div>';
  h+=sorted.map(function(d){
    var i=tpFound.indexOf(d);
    return '<button class="row" onclick="APP.tpPick('+i+')">'+
      '<div class="av">'+(d.printer?'🖨':APP.PERSON)+'</div>'+
      '<div style="flex:1;min-width:0"><div class="nm">'+APP.esc(d.name||'(بدون اسم)')+'</div>'+
      '<div class="meta" style="direction:ltr;text-align:right">'+APP.esc(d.addr)+(d.bonded?' · متزاوج':'')+'</div></div>'+
      '<div class="end"><span class="chip g">اختار</span></div></button>';
  }).join('');
  if(!tpScanning && !tpFound.length) h+='<div class="empty" style="padding:10px 0">دوس «ابحث عن طابعة» وشغّل الطابعة تكون قريبة</div>';
  return h;
}
function tpRefresh(){
  var el=document.getElementById('tp-list');
  if(el) el.innerHTML=tpListHtml();
  var sel=document.getElementById('tp-sel');
  if(sel) sel.innerHTML=tpSelText();
}
function tpSelText(){
  var t=APP.tpSet();
  if(t.mode==='bt') return t.addr ? ('المختارة: <b>'+APP.esc(t.name||t.addr)+'</b> <small dir="ltr">'+APP.esc(t.addr)+'</small>') : 'لسه مفيش طابعة مختارة';
  if(t.mode==='net') return 'العنوان: <b dir="ltr">'+APP.esc(t.host||'-')+':'+APP.esc(t.port)+'</b>';
  return '';
}

/* ---------- كارت الإعدادات ---------- */
APP.tpCard=function(){
  var t=APP.tpSet();
  if(!APP.hasNative()){
    return '<div class="lbl2">طابعة الإيصالات (حرارية)</div>'+
      '<div class="card" style="padding:12px 13px"><div class="nm">الطباعة المباشرة على الطابعة</div>'+
      '<div class="meta">الطباعة على طابعة بلوتوث أو شبكة شغالة في تطبيق الأندرويد بس. من المتصفح استخدم «طباعة / PDF».</div></div>';
  }
  var h='<div class="lbl2">طابعة الإيصالات (حرارية)</div>';
  h+='<div class="card" style="padding:12px 13px">';
  h+='<div class="methods">'+
     '<button class="m '+(t.mode==='bt'?'on':'')+'" onclick="APP.tpMode(\'bt\')">بلوتوث</button>'+
     '<button class="m '+(t.mode==='net'?'on':'')+'" onclick="APP.tpMode(\'net\')">شبكة / Wi-Fi</button>'+
     '</div>';
  h+='<div class="meta" id="tp-sel" style="margin-top:8px">'+tpSelText()+'</div>';
  if(t.mode==='bt'){
    h+='<div class="methods" style="margin-top:9px"><button class="m" onclick="APP.tpScan()">ابحث عن طابعة</button></div>';
    h+='<div id="tp-list" style="margin-top:8px">'+tpListHtml()+'</div>';
    h+='<div style="font-size:10.5px;color:#8A968D;margin-top:7px">شغّل الطابعة وقرّبها من التليفون. أول مرة التليفون ممكن يطلب كود اقتران (غالبًا 0000 أو 1234).</div>';
  } else if(t.mode==='net'){
    h+='<div class="pair" style="margin-top:8px">'+
       '<div class="inp" style="flex:2"><label>عنوان الطابعة (IP)</label><input class="name" dir="ltr" inputmode="decimal" placeholder="192.168.1.50" value="'+APP.esc(t.host)+'" onchange="APP.tpHost(this.value)"></div>'+
       '<div class="inp" style="flex:1"><label>البورت</label><input class="name" dir="ltr" inputmode="numeric" value="'+APP.esc(t.port)+'" onchange="APP.tpPort(this.value)"></div></div>';
  }
  h+='<div class="methods" style="margin-top:9px">'+
     '<button class="m '+(t.paper==58?'on':'')+'" onclick="APP.tpPaper(58)">إيصال 58mm</button>'+
     '<button class="m '+(t.paper==80?'on':'')+'" onclick="APP.tpPaper(80)">إيصال 80mm</button></div>';
  h+='<div class="card" style="padding:10px 13px;margin-top:9px;border-radius:12px"><div style="display:flex;align-items:center;gap:10px">'+
     '<div style="flex:1"><div class="nm">قصّ الورق بعد الطباعة</div><div class="meta">شغّله بس لو الطابعة فيها قاطع.</div></div>'+
     '<button class="switch '+(t.cut?'on':'')+'" onclick="APP.tpCut('+(t.cut?'false':'true')+')"></button></div></div>';
  h+='<button class="m" style="margin-top:8px" onclick="APP.tpTest()">تجربة طباعة</button>';
  h+='</div>';
  return h;
};

APP.tpMode=function(m){ APP.tpSave({mode:m}); APP.VIEWS.settings(); };
APP.tpPaper=function(n){ APP.tpSave({paper:(+n===80?80:58)}); APP.VIEWS.settings(); };
APP.tpCut=function(on){ APP.tpSave({cut:!!on}); APP.VIEWS.settings(); };
APP.tpHost=function(v){ APP.tpSave({host:String(v||'').trim()}); tpRefresh(); };
APP.tpPort=function(v){ APP.tpSave({port:(+v||9100)}); tpRefresh(); };
APP.tpScan=function(){
  if(!APP.hasNative()){ APP.toast('الطباعة المباشرة في تطبيق الأندرويد بس'); return; }
  tpScanning=true; tpFound=[]; tpRefresh();
  try{ AndroidApp.btScan(); }catch(e){ tpScanning=false; APP.toast(e.message); }
};
APP.tpPick=function(i){
  var d=tpFound[Number(i)]; if(!d) return;
  APP.tpSave({mode:'bt', addr:d.addr, name:d.name, type:d.type||1});
  try{ AndroidApp.scanStop(); }catch(e){}
  tpScanning=false; tpRefresh();
  APP.toast('اخترت الطابعة: '+(d.name||d.addr));
};

/* ---------- جسر النداءات من الجافا ---------- */
window.__printResult=function(ok,msg){
  printing=false; var r=printRes; printRes=null;
  if(r) r({ok:!!ok, msg:msg||''});
};
window.__tpFound=function(arr){ tpFound=arr||[]; tpRefresh(); };
window.__tpScanDone=function(){ tpScanning=false; tpRefresh(); };

/* ---------- رسم الإيصال كصورة بعرض الطابعة ---------- */
function thermalCanvas(doc,W){
  doc=doc.slice();
  var base=(W>=560?25:20), m=6, R=W-m;
  function run(x,draw){
    var y=6;
    x.direction='rtl'; x.textBaseline='alphabetic'; x.fillStyle='#000';
    function font(b,k){ return (b?'700 ':'')+Math.round(base*k)+'px Tahoma, Arial, sans-serif'; }
    function wrap(txt,maxW){
      var out=[];
      String(txt).split('\n').forEach(function(para){
        var line='';
        para.split(' ').forEach(function(w){
          var t=line?line+' '+w:w;
          if(x.measureText(t).width<=maxW){ line=t; return; }
          if(line) out.push(line);
          line=w;
          while(x.measureText(line).width>maxW && line.length>1){
            var k=line.length-1;
            while(k>1 && x.measureText(line.slice(0,k)).width>maxW) k--;
            out.push(line.slice(0,k)); line=line.slice(k);
          }
        });
        out.push(line);
      });
      return out;
    }
    function put(s,al,yy,px){ x.textAlign=al; x.fillText(s,px,yy); }
    doc.forEach(function(d){
      var k=d.k||1, lh=Math.round(base*k*1.45);
      x.font=font(d.b,k);
      if(d.t==='gap'){ y+=(d.n||10); return; }
      if(d.t==='sep'){ if(draw){ for(var px=m;px<R;px+=10) x.fillRect(px,y+4,6,2); } y+=12; return; }
      if(d.t==='kv'){
        var vw=x.measureText(d.v).width;
        wrap(d.s,R-m-vw-12).forEach(function(ln,i){
          if(draw){ put(ln,'right',y+base*k,R); if(i===0) put(d.v,'left',y+base*k,m); }
          y+=lh;
        });
        return;
      }
      if(d.t==='item'){
        wrap(d.s,R-m).forEach(function(ln){ if(draw) put(ln,'right',y+base*k,R); y+=lh; });
        x.font=font(0,k*0.9);
        if(draw){ put(d.sub,'right',y+base*k*0.9,R); x.font=font(1,k); put(d.v,'left',y+base*k*0.9,m); }
        y+=Math.round(base*k*1.45)+4;
        return;
      }
      wrap(d.s,R-m).forEach(function(ln){
        if(draw) put(ln, d.t==='c'?'center':'right', y+base*k, d.t==='c'?W/2:R);
        y+=lh;
      });
    });
    return y+8;
  }
  var mc=document.createElement('canvas').getContext('2d');
  var H=Math.ceil(run(mc,false));
  var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  var x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,W,H);
  run(x,true);
  return cv;
}

function escposBytes(cv,cut){
  var W=cv.width, H=cv.height, wb=W>>3, BAND=96;
  var px=cv.getContext('2d').getImageData(0,0,W,H).data;
  var out=new Uint8Array(2+Math.ceil(H/BAND)*8+wb*H+8), o=0;
  out[o++]=0x1b; out[o++]=0x40;
  for(var y0=0;y0<H;y0+=BAND){
    var h=Math.min(BAND,H-y0);
    out[o++]=0x1d; out[o++]=0x76; out[o++]=0x30; out[o++]=0x00;
    out[o++]=wb&255; out[o++]=(wb>>8)&255; out[o++]=h&255; out[o++]=(h>>8)&255;
    for(var y=y0;y<y0+h;y++){
      for(var bx=0;bx<wb;bx++){
        var v=0;
        for(var b=0;b<8;b++){
          var i=(y*W+bx*8+b)*4;
          if(px[i]*0.3+px[i+1]*0.59+px[i+2]*0.11<165) v|=0x80>>b;
        }
        out[o++]=v;
      }
    }
  }
  out[o++]=0x1b; out[o++]=0x64; out[o++]=4;
  if(cut){ out[o++]=0x1d; out[o++]=0x56; out[o++]=0x42; out[o++]=0x00; }
  return out.subarray(0,o);
}

function b64of(u8){
  var s='';
  for(var i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));
  return btoa(s);
}

function tpSend(bytes){
  var t=APP.tpSet();
  return new Promise(function(res){
    if(printing) return res({ok:false,msg:'فيه طباعة شغالة، استنى لحظة'});
    printing=true; printRes=res;
    try{
      AndroidApp.printBytes(t.mode, t.mode==='net'?t.host:t.addr, Number(t.port)||9100, Number(t.type)||1, b64of(bytes));
    }catch(e){ printing=false; printRes=null; res({ok:false,msg:e.message}); return; }
    setTimeout(function(){
      if(printing && printRes===res){ printing=false; printRes=null; res({ok:false,msg:'الطباعة أخدت وقت طويل. اتأكد إن الطابعة شغالة وقريبة'}); }
    },90000);
  });
}

APP.tpPrint=function(doc){
  var t=APP.tpSet();
  if(!APP.hasNative()){ APP.toast('الطباعة المباشرة شغالة في تطبيق الأندرويد بس'); return Promise.resolve(false); }
  if(!t.mode || (t.mode==='bt' && !t.addr) || (t.mode==='net' && !t.host)){
    APP.toast('اختار الطابعة الأول من الإعدادات'); APP.go('#/settings'); return Promise.resolve(false);
  }
  var cv=thermalCanvas(doc, t.paper==80?576:384);
  APP.toast('بيطبع…');
  return tpSend(escposBytes(cv,t.cut)).then(function(r){
    APP.toast(r.ok ? 'اتطبع' : (r.msg||'تعذرت الطباعة'));
    return r.ok;
  });
};

/* ---------- موديلات المستندات ---------- */
APP.tpHead=function(title){
  var S=APP.db.settings||{};
  var d=[{t:'c',s:S.company||'التيسير للتقسيط',b:1,k:1.25}];
  if(S.subtitle) d.push({t:'c',s:S.subtitle,k:0.85});
  d.push({t:'sep'});
  if(title) d.push({t:'c',s:title,b:1});
  return d;
};
APP.tpDocReceipt=function(paymentId){
  var d=APP.receiptData(paymentId); if(!d) return null;
  var doc=APP.tpHead('إيصال استلام دفعة');
  doc.push({t:'r',s:'التاريخ: '+APP.fmtDate(d.p.date),b:1});
  doc.push({t:'r',s:'رقم الإيصال: '+String(d.p.id||'').slice(-6)});
  doc.push({t:'sep'});
  doc.push({t:'kv',s:'العميل',v:d.c?d.c.name:''});
  doc.push({t:'kv',s:'العقد',v:d.k.item||'عقد'});
  doc.push({t:'kv',s:'طريقة الدفع',v:d.p.method||'كاش'});
  doc.push({t:'sep'});
  doc.push({t:'c',s:'المبلغ المستلم',k:0.95});
  doc.push({t:'c',s:APP.money(d.p.amount)+' ج.م',b:1,k:1.4});
  doc.push({t:'sep'});
  doc.push({t:'kv',s:'المتبقي بعد الدفعة',v:APP.money(d.ks.balance),b:1});
  if(d.ks.next) doc.push({t:'kv',s:'القسط الجاي',v:APP.fmtDate(d.ks.next.due)+' · '+APP.money(d.ks.next.amount)});
  doc.push({t:'gap',n:8});
  doc.push({t:'c',s:'شكراً لتعاملكم معنا',k:0.9});
  doc.push({t:'c',s:APP.SIGN,k:0.75});
  doc.push({t:'gap',n:14});
  return doc;
};
APP.tpDocTest=function(){
  var t=APP.tpSet();
  var d=APP.tpHead('طباعة تجريبية');
  d.push({t:'r',s:'التاريخ: '+APP.fmtDate(APP.today())});
  d.push({t:'r',s:'عرض الورق: '+t.paper+' مم ('+(t.paper==80?576:384)+' نقطة)'});
  d.push({t:'r',s:'الاتصال: '+(t.mode==='bt'?('بلوتوث '+(t.name||'')):('شبكة '+t.host+':'+t.port))});
  d.push({t:'sep'});
  d.push({t:'item',s:'صنف تجريبي بإسم طويل شوية عشان نشوف اللف',sub:'3 × 222.00',v:'666.00'});
  d.push({t:'sep'});
  d.push({t:'kv',s:'الإجمالي',v:'666.00 ج.م',b:1,k:1.15});
  d.push({t:'gap',n:8});
  d.push({t:'c',s:'لو الكلام ده واضح وسليم، الطابعة جاهزة',k:0.9});
  d.push({t:'c',s:APP.SIGN,k:0.75});
  d.push({t:'gap',n:14});
  return d;
};
APP.tpPrintReceipt=function(paymentId){
  var doc=APP.tpDocReceipt(paymentId);
  if(!doc){ APP.toast('مفيش إيصال'); return; }
  return APP.tpPrint(doc);
};
APP.tpTest=function(){ return APP.tpPrint(APP.tpDocTest()); };

})();
