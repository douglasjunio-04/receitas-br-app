(function(){
'use strict';
var R=window.RECEITAS, byId={}; R.forEach(function(r){byId[r.id]=r;});
var app=document.getElementById('app'), nav=document.getElementById('nav');
var LS={get:function(k,d){try{var v=localStorage.getItem('rd_'+k);return v?JSON.parse(v):d;}catch(e){return d;}},set:function(k,v){localStorage.setItem('rd_'+k,JSON.stringify(v));}};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function brl(n){return 'R$ '+n.toFixed(2).replace('.',',');}
var DIAS=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];

/* ---------- ACESSO ----------
   Preview: aceita qualquer e-mail. Produção: ACESSO_URL aponta para uma função (ex.: Vercel)
   que consulta a lista de compradores alimentada pelo webhook da Greenn. Link mágico: ?t=TOKEN */
var ACESSO_URL=null;
function acesso(){return LS.get('acesso',null);}
function telaLogin(msg){
  nav.style.display='none';
  app.innerHTML='<div class="card"><h2 style="margin-top:0">Entrar</h2><p>Use o e-mail que você usou na compra.</p>'+
   (msg?'<p class="banner">'+esc(msg)+'</p>':'')+
   '<input type="email" id="em" placeholder="seu@email.com" autocomplete="email"><p></p><button class="btn w" id="ent">Entrar</button>'+
   '<p class="muted">Não encontrou o acesso? Procure o e-mail da compra ou fale com o suporte.</p>'+
   '<p class="banner">DEMO: versão de pré-visualização, qualquer e-mail entra. Na versão final, só entra o e-mail da compra.</p></div>';
  document.getElementById('ent').onclick=function(){
    var em=document.getElementById('em').value.trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){telaLogin('Digite um e-mail válido.');return;}
    if(!ACESSO_URL){entrar(em);return;}
    fetch(ACESSO_URL+'?email='+encodeURIComponent(em)).then(function(r){return r.json();}).then(function(j){
      if(j&&j.ok)entrar(em);else telaLogin('Não encontramos uma compra com esse e-mail.');
    }).catch(function(){telaLogin('Sem conexão. Tente de novo quando estiver online.');});
  };
}
function entrar(em){LS.set('acesso',{email:em,desde:Date.now()});nav.style.display='';if(!location.hash)location.hash='#cardapio';route();}

/* ---------- CARDÁPIO (gerado automaticamente) ---------- */
function seedFrom(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){return function(){seed=(seed+0x6D2B79F5)|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function gerarCardapio(seedStr){
  var rand=rng(seedFrom(seedStr)), pool=R.filter(function(r){return r.min<20;}), sem=[];
  for(var w=0;w<4;w++){
    var arr=pool.slice();for(var i=arr.length-1;i>0;i--){var j=Math.floor(rand()*(i+1));var t=arr[i];arr[i]=arr[j];arr[j]=t;}
    var dias=[];for(var d=0;d<7;d++)dias.push(arr[d%arr.length].id);sem.push(dias);
  }
  return sem;
}
function cardapio(){var c=LS.get('cardapio',null);if(!c){c=gerarCardapio(acesso().email);LS.set('cardapio',c);}return c;}
var semana=LS.get('semana',0);
function weeksBar(){var h='<div class="weeks">';for(var w=0;w<4;w++)h+='<button data-w="'+w+'" class="'+(w===semana?'on':'')+'">Semana '+(w+1)+'</button>';return h+'</div>';}
function bindWeeks(fn){app.querySelectorAll('[data-w]').forEach(function(b){b.onclick=function(){semana=+b.dataset.w;LS.set('semana',semana);fn();};});}
function cardRec(r,extra){var f=favs().indexOf(r.id)>=0;
  return '<div class="card"><div class="row"><a class="rec" href="#r/'+r.id+'"><b>'+esc(r.nome)+'</b><br><span class="muted">⏱ '+r.min+' min · ≈ '+brl(r.custo)+'/porção (estimativa)</span>'+(extra||'')+'</a><button class="fav" data-f="'+r.id+'" aria-label="Favorito">'+(f?'❤️':'🤍')+'</button></div></div>';}
function bindFav(fn){app.querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(e){e.preventDefault();toggleFav(b.dataset.f);fn();};});}
function vCardapio(){
  var c=cardapio()[semana], total=0, h='<p class="banner">Receitas de exemplo, só para testar o app. O conteúdo final entra depois.</p>'+weeksBar();
  c.forEach(function(id,d){var r=byId[id];total+=r.custo*r.porcoes;h+='<p class="muted" style="margin:12px 0 -4px"><b>'+DIAS[d]+'</b> · jantar</p>'+cardRec(r);});
  h+='<div class="card"><b>Custo estimado da semana:</b> '+brl(total)+' <span class="muted">(estimativa para 2 porções por jantar, com preços médios de supermercado; o valor real muda conforme a região e a loja)</span></div>';
  h+='<button class="btn sec w" id="novo">🔄 Gerar outro cardápio</button>';
  app.innerHTML=h;bindWeeks(vCardapio);bindFav(vCardapio);
  document.getElementById('novo').onclick=function(){if(confirm('Gerar um cardápio novo para as 4 semanas?')){LS.set('cardapio',gerarCardapio(acesso().email+Date.now()));LS.set('lista_ok',{});vCardapio();}};
}

/* ---------- LISTA DE COMPRAS ---------- */
function itensSemana(w){var m={},ordem=[];cardapio()[w].forEach(function(id){byId[id].ing.forEach(function(g){var k=g[2];if(!m[k]){m[k]={nome:g[0],qtd:[]};ordem.push(k);}m[k].qtd.push(g[1]);});});
  return ordem.sort().map(function(k){return{k:k,nome:m[k].nome,qtd:m[k].qtd};});}
function vLista(){
  var ok=LS.get('lista_ok',{}),key='s'+semana,marc=ok[key]||{},itens=itensSemana(semana);
  var h='<h2 style="margin:4px 0">Lista de compras</h2>'+weeksBar()+'<div class="card"><ul class="lst">';
  itens.forEach(function(it){var q=it.qtd.length>1?it.qtd.join(' + '):it.qtd[0];h+='<li class="'+(marc[it.k]?'ok':'')+'"><input type="checkbox" data-k="'+esc(it.k)+'" '+(marc[it.k]?'checked':'')+' style="width:22px;height:22px"><span><b>'+esc(it.nome)+'</b><br><small class="muted">'+esc(q)+'</small></span></li>';});
  h+='</ul></div><a class="btn w" id="wa" style="text-align:center;background:#25d366">Compartilhar no WhatsApp</a><p></p><button class="btn sec w" id="limpa">Desmarcar tudo</button>';
  app.innerHTML=h;bindWeeks(vLista);
  app.querySelectorAll('[data-k]').forEach(function(cb){cb.onchange=function(){marc[cb.dataset.k]=cb.checked;ok[key]=marc;LS.set('lista_ok',ok);vLista();};});
  var txt='🛒 Lista de compras, semana '+(semana+1)+'\n'+itens.filter(function(it){return!marc[it.k];}).map(function(it){return'• '+it.nome+' ('+it.qtd.join(' + ')+')';}).join('\n');
  document.getElementById('wa').href='https://wa.me/?text='+encodeURIComponent(txt);document.getElementById('wa').target='_blank';
  document.getElementById('limpa').onclick=function(){ok[key]={};LS.set('lista_ok',ok);vLista();};
}

/* ---------- O QUE TENHO NA GELADEIRA ---------- */
var tenho=LS.get('tenho',[]);
function vGeladeira(){
  var todos={};R.forEach(function(r){r.ing.forEach(function(g){if(g[2]!=='sal')todos[g[2]]=1;});});
  var h='<h2 style="margin:4px 0">O que tenho na geladeira</h2><p class="muted">Toque no que você tem em casa ou digite.</p><input type="text" id="busca" placeholder="Ex.: frango, ovo, batata"><div class="chips">';
  Object.keys(todos).sort().forEach(function(k){h+='<button data-t="'+esc(k)+'" class="'+(tenho.indexOf(k)>=0?'on':'')+'">'+esc(k)+'</button>';});
  h+='</div><div id="res"></div>';app.innerHTML=h;
  function res(){var q=document.getElementById('busca').value.toLowerCase().split(/[,;]+/).map(function(s){return s.trim();}).filter(Boolean);
    var sel=tenho.concat(q); var out='';
    if(!sel.length){document.getElementById('res').innerHTML='';return;}
    var lst=R.map(function(r){var keys=r.ing.map(function(g){return g[2];}).filter(function(k){return k!=='sal';});
      var tem=keys.filter(function(k){return sel.some(function(s){return k.indexOf(s)>=0||s.indexOf(k)>=0;});});
      return{r:r,tem:tem.length,falta:keys.filter(function(k){return tem.indexOf(k)<0;})};}).filter(function(x){return x.tem>0;}).sort(function(a,b){return a.falta.length-b.falta.length||b.tem-a.tem;});
    if(!lst.length)out='<p class="muted">Nenhuma receita com esses ingredientes.</p>';
    lst.forEach(function(x){out+=cardRec(x.r,'<br><small>'+(x.falta.length?'Falta: '+esc(x.falta.join(', ')):'<b style="color:#2a8a3a">Você tem tudo!</b>')+'</small>');});
    document.getElementById('res').innerHTML=out;bindFav(res);}
  app.querySelectorAll('[data-t]').forEach(function(b){b.onclick=function(){var k=b.dataset.t,i=tenho.indexOf(k);if(i>=0)tenho.splice(i,1);else tenho.push(k);LS.set('tenho',tenho);b.classList.toggle('on');res();};});
  document.getElementById('busca').oninput=res;res();
}

/* ---------- FAVORITOS ---------- */
function favs(){return LS.get('favs',[]);}
function toggleFav(id){var f=favs(),i=f.indexOf(id);if(i>=0)f.splice(i,1);else f.push(id);LS.set('favs',f);}
function vFavoritos(){var f=favs(),h='<h2 style="margin:4px 0">Favoritos</h2>';
  if(!f.length)h+='<p class="muted">Toque no 🤍 de uma receita para salvar aqui.</p>';
  f.forEach(function(id){if(byId[id])h+=cardRec(byId[id]);});app.innerHTML=h;bindFav(vFavoritos);}

/* ---------- RECEITA ---------- */
function vReceita(id){var r=byId[id];if(!r)return go('cardapio');var f=favs().indexOf(id)>=0;
  var h='<p><a href="javascript:history.back()" class="muted">← Voltar</a></p><div class="card"><span class="tag ex">Receita de exemplo</span>'+r.tags.map(function(t){return'<span class="tag">'+esc(t)+'</span>';}).join('')+
   '<div class="row"><h2 style="margin:8px 0">'+esc(r.nome)+'</h2><button class="fav" data-f="'+r.id+'">'+(f?'❤️':'🤍')+'</button></div>'+
   '<p class="muted">⏱ '+r.min+' min · '+r.porcoes+' porções · ≈ '+brl(r.custo)+' por porção (estimativa com preços médios; o valor real muda conforme a região e a loja)</p>'+
   '<h3>Ingredientes</h3><ul>'+r.ing.map(function(g){return'<li>'+esc(g[1])+' de '+esc(g[0])+'</li>';}).join('')+'</ul>'+
   '<h3>Modo de preparo</h3><ol>'+r.passos.map(function(p){return'<li>'+esc(p[0])+(p[1]?' <span class="muted">('+Math.round(p[1]/60)+' min)</span>':'')+'</li>';}).join('')+'</ol>'+
   '<a class="btn w" style="text-align:center" href="#passo/'+r.id+'/0">▶ Modo passo a passo</a></div>';
  app.innerHTML=h;bindFav(function(){vReceita(id);});}

/* ---------- PASSO A PASSO COM TIMER ---------- */
var tm=null,wake=null;
function beep(){try{var a=new(window.AudioContext||window.webkitAudioContext)();[0,.35,.7].forEach(function(t){var o=a.createOscillator();o.connect(a.destination);o.frequency.value=880;o.start(a.currentTime+t);o.stop(a.currentTime+t+.2);});}catch(e){} if(navigator.vibrate)navigator.vibrate([300,150,300]);}
function fmt(s){return Math.floor(s/60)+':'+('0'+s%60).slice(-2);}
function vPasso(id,n){var r=byId[id];if(!r)return go('cardapio');n=Math.max(0,Math.min(+n||0,r.passos.length-1));var p=r.passos[n];
  if(tm){clearInterval(tm);tm=null;}
  if(navigator.wakeLock&&!wake)navigator.wakeLock.request('screen').then(function(w){wake=w;}).catch(function(){});
  var h='<p><a href="#r/'+id+'" class="muted">← Sair do passo a passo</a></p><div class="card"><p class="muted">'+esc(r.nome)+' · passo '+(n+1)+' de '+r.passos.length+'</p><p class="step">'+esc(p[0])+'</p>';
  if(p[1])h+='<div class="timer" id="tt">'+fmt(p[1])+'</div><button class="btn w" id="tb">▶ Iniciar timer</button><p></p>';
  h+='<div class="row">'+(n>0?'<a class="btn sec" href="#passo/'+id+'/'+(n-1)+'">← Anterior</a>':'<span></span>')+
     (n<r.passos.length-1?'<a class="btn" href="#passo/'+id+'/'+(n+1)+'">Próximo →</a>':'<a class="btn" href="#r/'+id+'">Pronto! ✅</a>')+'</div></div>';
  app.innerHTML=h;
  if(p[1]){var left=p[1],run=false,tb=document.getElementById('tb'),tt=document.getElementById('tt');
    tb.onclick=function(){if(left<=0){left=p[1];tt.textContent=fmt(left);}run=!run;tb.textContent=run?'⏸ Pausar':'▶ Continuar';
      if(run){tm=setInterval(function(){left--;tt.textContent=fmt(Math.max(left,0));if(left<=0){clearInterval(tm);tm=null;run=false;tb.textContent='↺ Recomeçar';beep();}},1000);}else{clearInterval(tm);tm=null;}};}
}

/* ---------- ROTAS ---------- */
function go(r){location.hash='#'+r;}
function route(){
  if(!acesso())return telaLogin();
  document.getElementById('hdr').textContent='';
  var h=(location.hash||'#cardapio').slice(1).split('/');
  if(h[0]!=='passo'&&wake){wake.release&&wake.release();wake=null;}
  nav.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.r===h[0]);});
  ({cardapio:vCardapio,lista:vLista,geladeira:vGeladeira,favoritos:vFavoritos}[h[0]]||function(){
    if(h[0]==='r')vReceita(h[1]);else if(h[0]==='passo')vPasso(h[1],h[2]);else vCardapio();})();
  window.scrollTo(0,0);
}
nav.querySelectorAll('button').forEach(function(b){b.onclick=function(){go(b.dataset.r);};});
window.addEventListener('hashchange',route);
// link mágico vindo do e-mail de entrega: ?t=TOKEN&e=EMAIL (validação real no servidor em produção)
var qs=new URLSearchParams(location.search);if(qs.get('e')&&!acesso()&&!ACESSO_URL){entrar(qs.get('e').toLowerCase());}
route();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
