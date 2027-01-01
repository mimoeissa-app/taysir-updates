/* Al-Taysir — قفل التطبيق بالبصمة أو رمز الجهاز (native biometric bridge: window.Bio) */
(function(){
'use strict';
var APP=window.APP;

function bridge(){ try{ return window.Bio||null; }catch(e){ return null; } }
APP.bioAvail=function(){ var b=bridge(); try{ return !!(b && b.avail && b.avail()); }catch(e){ return false; } };
APP.bioLockOn=function(){ var b=bridge(); try{ return !!(b && b.lockOn && b.lockOn()); }catch(e){ return false; } };
APP.bioSetLock=function(on){ var b=bridge(); if(!b||!b.setLock) return false; try{ b.setLock(!!on); return true; }catch(e){ return false; } };

/* شاشة القفل: تتقفل قبل ما التطبيق يرسم أي حاجة، وتفتح بالبصمة أو رمز التليفون */
APP.showBioLock=function(done){
  var tries=0, opened=false;
  var d=document.createElement('div');
  d.id='biolock';
  d.setAttribute('dir','rtl');
  d.style.cssText='position:fixed;inset:0;z-index:99999;background:#0F3B22;display:flex;flex-direction:column;'+
    'align-items:center;justify-content:center;padding:26px;text-align:center';
  d.innerHTML=
    '<img src="logo.png" alt="" style="width:104px;height:104px;border-radius:26px;background:#fff;padding:8px;box-shadow:0 12px 30px rgba(0,0,0,.35)">'+
    '<div style="margin-top:18px;font-size:20px;font-weight:700;color:#fff">التيسير للتقسيط</div>'+
    '<div style="margin-top:7px;font-size:13px;color:#BFD9C8">التطبيق مقفول — افتح ببصمة الصباع أو الوش أو رمز التليفون</div>'+
    '<button id="bio-go" style="margin-top:26px;min-width:236px;padding:15px 18px;border:0;border-radius:14px;'+
      'background:#E1A02E;color:#1B2A20;font-size:15px;font-weight:700;font-family:inherit">افتح ببصمة الصباع أو الوش</button>'+
    '<div id="bio-msg" style="margin-top:14px;font-size:11.5px;color:#9DBFA9;line-height:1.9;min-height:16px"></div>'+
    '<button id="bio-code" style="margin-top:6px;background:none;border:0;color:#CFE6D6;'+
      'font-size:12.5px;text-decoration:underline;font-family:inherit">استخدم رمز التليفون</button>';

  function msg(t){ var m=document.getElementById('bio-msg'); if(m) m.textContent=t||''; }
  function close(){ opened=true; window.__bioResult=null; try{ if(d.parentNode) d.parentNode.removeChild(d); }catch(e){} }
  /* الطريق الوحيد للفتح: نجاح البصمة أو رمز الجهاز من شاشة النظام */
  function finish(ok){
    if(opened) return;
    if(ok){ close(); done(); return; }
    tries++;
    msg(tries>=3 ? 'مش اتأكدنا ٣ مرات. جرّب تاني، أو دوس «استخدم رمز التليفون» — التطبيق مش هيفتح من غير واحد منهم.'
                 : 'مش اتأكدنا. جرّب تاني، أو استخدم رمز التليفون.');
  }
  window.__bioResult=finish;

  function ask(kind){
    var b=bridge();
    if(!b || !(kind==='code' ? (b.authDevice||b.auth) : b.auth)){
      msg('شاشة التأكيد مش جاهزة على الجهاز ده. اقفل التطبيق وافتحه تاني.');
      return;
    }
    msg('');
    try{
      if(kind==='code' && b.authDevice) b.authDevice('افتح التيسير');
      else b.auth('افتح التيسير');
    }catch(e){ msg('مش قادر أشغّل شاشة التأكيد. جرّب تاني.'); }
  }
  d.querySelector('#bio-go').onclick=function(){ ask('bio'); };
  d.querySelector('#bio-code').onclick=function(){ ask('code'); };

  document.body.appendChild(d);
  setTimeout(function(){ ask('bio'); }, 320);
};
})();
