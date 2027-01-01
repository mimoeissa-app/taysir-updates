/* Al-Taysir — «مستحق بكره»: كل اللي عليهم قسط بكره في شاشة واحدة، وواتساب بضغطة لكل واحد */
(function(){
'use strict';
var APP=window.APP;

APP.dueTomorrowList=function(){
  var tm=APP.addDays(APP.today(),1), out=[];
  APP.openInstallments().forEach(function(x){ if(x.due===tm) out.push(x); });
  out.sort(function(a,b){ return (b.amount||0)-(a.amount||0); });
  return out;
};
APP.VIEWS.dueTomorrow=function(){
  var rows=APP.dueTomorrowList(), tm=APP.addDays(APP.today(),1);
  var total=0; rows.forEach(function(x){ total=APP.round2(total+(+x.amount||0)); });
  var h=APP.header({back:'APP.go(\'#/collect\')', title:'مستحق بكره', sub:APP.fmtDate(tm)+' · '+APP.dayName(tm)});
  h+='<div class="scroll">';
  h+='<div class="grid">'+
     '<div class="kpi gold"><div class="lbl">مستحق بكره</div><div class="val">'+APP.money(total)+'</div><div class="note">'+rows.length+' قسط</div></div>'+
     '<div class="kpi"><div class="lbl">عملاء</div><div class="val">'+(function(){ var m={}; rows.forEach(function(x){ m[x.cid]=1; }); return Object.keys(m).length; })()+'</div><div class="note">عليهم قسط بكره</div></div>'+
     '</div>';
  if(!rows.length){
    h+='<div class="card"><div class="empty">مفيش أقساط مستحقة بكره</div></div>';
  } else {
    h+='<div class="sectionhead"><h2>اضغط «واتساب» وابعت</h2></div>';
    h+='<div class="card">'+rows.map(function(x){
      return '<div class="row" style="align-items:flex-start">'+
        '<div class="av">'+APP.PERSON+'</div>'+
        '<div style="flex:1;min-width:0" onclick="APP.go(\'#/customer/'+x.cid+'\')"><div class="nm">'+APP.esc(x.name)+'</div>'+
          '<div class="meta">'+APP.esc(x.item||'')+' · قسط '+x.n+'</div></div>'+
        '<div class="end" style="flex:none"><div class="amt">'+APP.money(x.amount)+'</div>'+
          '<div style="display:flex;gap:6px;margin-top:5px">'+
            '<button class="m" onclick="event.stopPropagation();APP.waDue(\''+x.cid+'\','+(+x.amount||0)+',\''+x.due+'\')">واتساب</button>'+
            '<button class="m" onclick="event.stopPropagation();APP.go(\'#/customer/'+x.cid+'\')">فتح</button>'+
          '</div></div></div>';
    }).join('')+'</div>';
  }
  h+='<div style="font-size:10.5px;color:#8A968D;margin:8px 3px;line-height:1.8">الرسالة بتفتح على واتساب جاهزة باسم العميل والمبلغ والتاريخ — إنت اللي بتدوس إرسال. مفيش أي رسالة بتتبعت لوحدها.</div>';
  h+='<div style="height:14px"></div></div>';
  APP.render(h,'collect');
};

})();
