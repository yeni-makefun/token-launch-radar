/* Implied-Value Board — trading desk variant. Reads window.RADAR (../data.js). No network. */
(function(){
"use strict";
var R=window.RADAR;
if(!R){document.body.innerHTML="<p style='padding:20px'>Data failed to load.</p>";return;}
var rows=R.rows, live=R.live, fit=R.fit;
var $=function(id){return document.getElementById(id);};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});};
function money(v){if(v==null||isNaN(v))return "—";
  var a=Math.abs(v);
  if(a>=1e9)return "$"+(v/1e9).toFixed(v%1e9?2:0).replace(/\.00$/,"")+"B";
  if(a>=1e6)return "$"+(v/1e6).toFixed(a>=1e8?0:1).replace(/\.0$/,"")+"M";
  if(a>=1e3)return "$"+(v/1e3).toFixed(1).replace(/\.0$/,"")+"K";
  return "$"+Math.round(v);}
function pct(v,sign){if(v==null||isNaN(v))return "—";return (sign&&v>0?"+":"")+v.toFixed(2)+"%";}
function mult(v){return "x"+v.toFixed(3);}
function cls(v){return v>0?"pos":v<0?"neg":"";}
function chains(c){return c.length<=2?c.join(", "):c.slice(0,2).join(", ")+" +"+(c.length-2);}
var state={q:"",cat:"",chain:"",watch:false,minTvl:0,sort:"implied_value_usd",dir:-1};
var SORT_LABEL={implied_value_usd:"implied value",tvl_usd:"TVL",change_7d:"7d change",upside_pct:"upside"};

/* meta + model line */
var totImp=rows.reduce(function(s,r){return s+r.implied_value_usd;},0);
$("meta").innerHTML="BOARD <b>"+R.board_size+"</b>  WATCHLIST <b>"+R.watchlist_size+
  "</b>\nLIVE FIT <b>"+fit.live_count+"</b>  GLOBAL MEDIAN <b>"+mult(fit.global.median)+
  "</b>\nTOTAL IMPLIED <b>"+money(totImp)+"</b>";
$("modelLine").innerHTML="MODEL <b>radar-2</b> — implied = TVL &times; fitted multiple &times; growth &times; maturity &middot; fitted from <b>"+
  fit.live_count+"</b> live protocols, global median multiple <b>"+mult(fit.global.median)+
  "</b> &middot; top implied value <b>"+money(rows[0].implied_value_usd)+"</b> ("+esc(rows[0].name)+")";
$("globMed").textContent=mult(fit.global.median);

/* hero: top 10 by implied value */
$("hero").innerHTML=rows.slice(0,10).map(function(r){
  return '<div class="cell"><div class="rk">#'+r.rank+'</div><div class="nm" title="'+esc(r.name)+'">'+esc(r.name)+
  '</div><div class="vl">'+money(r.implied_value_usd)+'</div><div class="up">'+pct(r.upside_pct,true)+' upside</div></div>';
}).join("");

/* filter dropdowns */
var cats=[],chSet={};
rows.forEach(function(r){if(cats.indexOf(r.category)<0)cats.push(r.category);r.chains.forEach(function(c){chSet[c]=1;});});
cats.sort().forEach(function(c){$("cat").appendChild(new Option(c,c));});
Object.keys(chSet).sort().forEach(function(c){$("chain").appendChild(new Option(c,c));});

/* board */
function filtered(){
  var q=state.q.trim().toLowerCase();
  return rows.filter(function(r){
    if(state.watch&&!r.watchlist)return false;
    if(state.cat&&r.category!==state.cat)return false;
    if(state.chain&&r.chains.indexOf(state.chain)<0)return false;
    if(state.minTvl&&r.tvl_usd<state.minTvl*1e6)return false;
    if(q&&(r.name.toLowerCase().indexOf(q)<0&&r.slug.indexOf(q)<0&&r.category.toLowerCase().indexOf(q)<0))return false;
    return true;
  }).sort(function(a,b){return (a[state.sort]-b[state.sort])*state.dir;});
}
function renderBoard(){
  var list=filtered();
  $("rows").innerHTML=list.map(function(r){
    return '<tr data-slug="'+r.slug+'"><td class="mut">#'+r.rank+'</td><td><b>'+esc(r.name)+
    '</b></td><td>'+esc(r.category)+'</td><td class="tag">'+esc(chains(r.chains))+
    '</td><td class="num">'+money(r.tvl_usd)+'</td><td class="num '+cls(r.change_7d)+'">'+pct(r.change_7d,true)+
    '</td><td class="num" style="color:var(--grn);font-weight:700">'+money(r.implied_value_usd)+
    '</td><td class="num '+cls(r.upside_pct)+'">'+pct(r.upside_pct,true)+
    '</td><td class="num">'+mult(r.multiple)+'</td></tr>';
  }).join("")||'<tr><td colspan="9" style="color:var(--dim)">No protocols match these filters.</td></tr>';
  $("count").textContent=list.length+" / "+rows.length+" shown";
  $("sortNote").textContent="Sorted by "+SORT_LABEL[state.sort]+(state.dir<0?" ↓":" ↑")+".";
  document.querySelectorAll("#board th[data-k]").forEach(function(th){
    th.classList.toggle("sorted",th.dataset.k===state.sort);
    var base=th.dataset.k==="rank"?"#":th.textContent.replace(/ [↓↑]$/,"");
    th.textContent=base+(th.dataset.k===state.sort?(state.dir<0?" ↓":" ↑"):"");
  });
}
document.querySelectorAll("#board th[data-k]").forEach(function(th){
  th.addEventListener("click",function(){
    var k=th.dataset.k;
    if(state.sort===k)state.dir*=-1;else{state.sort=k;state.dir=k==="rank"?1:-1;}
    renderBoard();
  });
});
$("rows").addEventListener("click",function(e){
  var tr=e.target.closest("tr[data-slug]");
  if(tr)showDetail(tr.dataset.slug,true);
});
$("q").addEventListener("input",function(){state.q=this.value;renderBoard();});
$("cat").addEventListener("change",function(){state.cat=this.value;renderBoard();});
$("chain").addEventListener("change",function(){state.chain=this.value;renderBoard();});
$("watch").addEventListener("change",function(){state.watch=this.checked;renderBoard();});
$("minTvl").addEventListener("input",function(){state.minTvl=parseFloat(this.value)||0;renderBoard();});

/* detail */
function scenario(label,v,max,color){
  return '<div class="scen">'+label+' <b style="color:'+color+'">'+money(v)+
  '</b><div class="bar"><i style="width:'+Math.max(1,v/max*100).toFixed(1)+'%;background:'+color+'"></i></div></div>';
}
function showDetail(slug,scroll){
  var r=rows.filter(function(x){return x.slug===slug;})[0];
  if(!r)return false;
  var d=$("detail");
  var check=r.tvl_usd*r.multiple*r.growth_multiplier*r.maturity_multiplier;
  d.innerHTML='<button class="close" id="dClose">close ×</button><h2>DETAIL — '+esc(r.name.toUpperCase())+
  ' <span class="dim">#'+r.rank+' · '+esc(r.category)+' · age '+r.age_days+'d</span></h2>'+
  '<div class="grid"><div><h2>SCENARIOS</h2>'+
  scenario("BEAR (p25)",r.bear_value_usd,r.bull_value_usd,"var(--red)")+
  scenario("BASE (median)",r.implied_value_usd,r.bull_value_usd,"var(--grn)")+
  scenario("BULL (p75)",r.bull_value_usd,r.bull_value_usd,"var(--amb)")+
  '<p class="sub">Upside vs global median: <b>'+pct(r.upside_pct,true)+'</b> &middot; 7d TVL: <b class="'+cls(r.change_7d)+'">'+pct(r.change_7d,true)+'</b></p>'+
  '</div><div><h2>MODEL BREAKDOWN</h2><div class="eq">'+money(r.tvl_usd)+' TVL &times; '+mult(r.multiple)+
  ' multiple &times; '+r.growth_multiplier.toFixed(3)+' growth &times; '+r.maturity_multiplier.toFixed(4)+
  ' maturity<br>= <span class="res">'+money(check)+' ≈ '+money(r.implied_value_usd)+' implied</span></div>'+
  '<p>Multiple source: <b>'+esc(r.multiple_source)+'</b>. '+
  'Growth multiplier '+r.growth_multiplier.toFixed(3)+' from 7d change '+pct(r.change_7d,true)+
  '; maturity '+r.maturity_multiplier.toFixed(4)+' from '+r.age_days+' days old.</p></div></div>'+
  '<h2 style="margin-top:14px">HOW TO FARM IT — 6 STEPS</h2><ol>'+
  r.farm_steps.map(function(s){return "<li>"+esc(s)+"</li>";}).join("")+"</ol>";
  d.hidden=false;
  $("dClose").addEventListener("click",function(){d.hidden=true;});
  if(scroll)d.scrollIntoView({behavior:"auto",block:"start"});
  return true;
}

/* live tokens */
$("liveRows").innerHTML=live.map(function(r,i){
  return '<tr><td class="mut">'+(i+1)+'</td><td><b>'+esc(r.name)+
  '</b></td><td>'+esc(r.category)+'</td><td class="tag">'+esc(chains(r.chains))+
  '</td><td class="num">'+money(r.tvl_usd)+'</td><td class="num" style="color:var(--amb);font-weight:700">'+money(r.mcap_usd)+
  '</td><td class="num '+cls(r.change_7d)+'">'+pct(r.change_7d,true)+
  '</td><td class="num">'+mult(r.multiple)+'</td></tr>';
}).join("");

renderBoard();

/* screenshot params */
var q=new URLSearchParams(location.search);
var shot=q.get("shot")||"board";
if(shot==="filtered"){state.cat="RWA";$("cat").value="RWA";renderBoard();$("board").scrollIntoView();}
else if(shot==="detail"){var slug=q.get("protocol");if(!showDetail(slug,false))showDetail(rows[0].slug,false);$("detail").scrollIntoView();}
window.__shotReady=true;
})();
