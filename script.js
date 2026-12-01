let deg = true;

function fail(msg){ throw new Error(msg); }

function normalize(s){
  return s.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-')
          .replace(/π/g,'pi').replace(/√/g,'sqrt');
}

function tokenize(s){
  const out = []; let i = 0;
  while(i < s.length){
    const rest = s.slice(i), ch = s[i]; let m;
    if(/\s/.test(ch)){ i++; continue; }
    if((m = /^(\d+\.?\d*|\.\d+)/.exec(rest))){ out.push({t:'n', v:parseFloat(m[1])}); i += m[1].length; continue; }
    if((m = /^[a-z]+/.exec(rest))){ out.push({t:'i', v:m[0]}); i += m[0].length; continue; }
    if('+-*/^()!%'.includes(ch)){ out.push({t:ch}); i++; continue; }
    fail('Caractère inattendu');
  }
  return out;
}

function fact(n){
  if(!Number.isInteger(n) || n < 0 || n > 170) fail('n! : entier de 0 à 170');
  let r = 1; for(let i = 2; i <= n; i++) r *= i; return r;
}

const rad = x => deg ? x * Math.PI / 180 : x;
const back = x => deg ? x * 180 / Math.PI : x;
const FN = {
  sin: x => Math.sin(rad(x)),
  cos: x => Math.cos(rad(x)),
  tan: x => { if(deg && (x - 90) % 180 === 0) fail('tan indéfinie'); return Math.tan(rad(x)); },
  asin: x => { if(Math.abs(x) > 1) fail('asin : x entre -1 et 1'); return back(Math.asin(x)); },
  acos: x => { if(Math.abs(x) > 1) fail('acos : x entre -1 et 1'); return back(Math.acos(x)); },
  atan: x => back(Math.atan(x)),
  ln:   x => { if(x <= 0) fail('ln : x doit être > 0'); return Math.log(x); },
  log:  x => { if(x <= 0) fail('log : x doit être > 0'); return Math.log10(x); },
  sqrt: x => { if(x < 0) fail('√ : x doit être ≥ 0'); return Math.sqrt(x); }
};

// Grammaire : expr → term (+|- term)* ; term → unary (*|/ unary)* ;
// unary → -unary | power ; power → postfix (^ unary)? ; postfix → primary (!|%)*
function evaluate(src){
  const toks = tokenize(normalize(src)); let p = 0;
  const peek = () => toks[p];

  function expr(){
    let v = term();
    while(peek() && (peek().t === '+' || peek().t === '-')){
      const o = toks[p++].t, r = term();
      v = o === '+' ? v + r : v - r;
    }
    return v;
  }
  function term(){
    let v = unary();
    for(;;){
      const k = peek(); if(!k) break;
      if(k.t === '*' || k.t === '/'){
        p++; const r = unary();
        if(k.t === '/'){ if(r === 0) fail('Division par zéro'); v /= r; } else v *= r;
      } else if(k.t === 'n' || k.t === 'i' || k.t === '('){
        v *= unary();               // multiplication implicite : 2π, 3(4+1)
      } else break;
    }
    return v;
  }
  function unary(){
    const k = peek();
    if(k && k.t === '-'){ p++; return -unary(); }
    if(k && k.t === '+'){ p++; return unary(); }
    return power();
  }
  function power(){
    const b = postfix();
    if(peek() && peek().t === '^'){ p++; return Math.pow(b, unary()); }
    return b;
  }
  function postfix(){
    let v = primary();
    while(peek() && (peek().t === '!' || peek().t === '%')){
      v = toks[p++].t === '!' ? fact(v) : v / 100;
    }
    return v;
  }
  function closeParen(){
    if(peek() && peek().t === ')') p++;
    else if(p < toks.length) fail('Parenthèse manquante');   // fin de saisie : fermeture automatique
  }
  function primary(){
    const k = toks[p++];
    if(!k) fail('Expression incomplète');
    if(k.t === 'n') return k.v;
    if(k.t === '('){ const v = expr(); closeParen(); return v; }
    if(k.t === 'i'){
      if(k.v === 'pi') return Math.PI;
      if(k.v === 'e') return Math.E;
      const f = FN[k.v]; if(!f) fail('Fonction inconnue : ' + k.v);
      if(!peek() || peek().t !== '(') fail('Parenthèse attendue après ' + k.v);
      p++; const a = expr(); closeParen(); return f(a);
    }
    fail('Syntaxe invalide');
  }

  const v = expr();
  if(p < toks.length) fail('Syntaxe invalide');
  return v;
}

function clean(v){
  if(!isFinite(v)) fail('Résultat non défini');
  if(Math.abs(v) < 1e-12) return 0;      // sin(180°) → 0 au lieu de 1.2e-16
  return parseFloat(v.toPrecision(12));
}

// ---------- 2. État et affichage ----------
let expr = '', lastExpr = '', ans = 0, justEvaluated = false, second = false, error = '';
const history = [];
const $ = id => document.getElementById(id);

function render(){
  const main = $('main'), small = $('small');
  main.textContent = error ? 'Erreur' : (expr || '0');
  if(error) small.textContent = error;
  else if(justEvaluated) small.textContent = lastExpr + ' =';
  else {
    small.textContent = '';
    if(/[^0-9.]/.test(expr)){
      try { small.textContent = '= ' + clean(evaluate(expr)); } catch(e){}
    }
  }
  main.scrollLeft = main.scrollWidth;
  $('flags').textContent = (deg ? 'DEG' : 'RAD') + (second ? '  2nd' : '');
}

function insert(tok, kind){
  error = '';
  if(justEvaluated){
    if(kind !== 'op') expr = '';
    justEvaluated = false;
  }
  const last = expr.slice(-1), isBin = '+−×÷^'.includes(tok);
  if(tok === '.'){
    if((/(\d*\.?\d*)$/.exec(expr)[1]).includes('.')) return;
  } else if(isBin){
    if(!expr && tok !== '−') return;
    if('+−×÷^'.includes(last) && !(tok === '−' && '×÷^'.includes(last))) expr = expr.slice(0, -1);
  }
  expr += tok;
  render();
}

function backspace(){
  error = ''; justEvaluated = false;
  expr = /(asin|acos|atan|sin|cos|tan|ln|log|√)\($/.test(expr)
    ? expr.replace(/(asin|acos|atan|sin|cos|tan|ln|log|√)\($/, '')
    : expr.slice(0, -1);
  render();
}

function clearAll(){ expr = ''; lastExpr = ''; error = ''; justEvaluated = false; render(); }

function equals(){
  if(!expr) return;
  try {
    const r = clean(evaluate(expr));
    history.unshift({e: expr, r}); history.length = Math.min(history.length, 8);
    lastExpr = expr; ans = r; expr = String(r); justEvaluated = true; error = '';
    renderHistory();
  } catch(e){ error = e.message; }
  render();
}

function renderHistory(){
  const ol = $('hist'); ol.innerHTML = '';
  history.forEach(h => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.textContent = h.e + ' = ' + h.r;
    b.onclick = () => { expr = h.e; justEvaluated = false; error = ''; render(); };
    li.appendChild(b); ol.appendChild(li);
  });
}

// ---------- 3. Clavier à l'écran ----------
const N = d => ({t:d, c:'num', ins:d, kind:'val'});
const KEYS = [
  {t:'DEG', c:'fn', act:'deg', label:'Basculer degrés / radians'},
  {t:'2nd', c:'fn', act:'second', label:'Fonctions inverses'},
  {t:'(', c:'fn', ins:'(', kind:'val'}, {t:')', c:'fn', ins:')', kind:'op'},
  {t:'AC', c:'clear', act:'ac', label:'Tout effacer'},
  {t:'sin', alt:'sin⁻¹', c:'fn', ins:'sin(', altIns:'asin(', kind:'val'},
  {t:'cos', alt:'cos⁻¹', c:'fn', ins:'cos(', altIns:'acos(', kind:'val'},
  {t:'tan', alt:'tan⁻¹', c:'fn', ins:'tan(', altIns:'atan(', kind:'val'},
  {t:'ln', alt:'eˣ', c:'fn', ins:'ln(', altIns:'e^(', kind:'val'},
  {t:'log', alt:'10ˣ', c:'fn', ins:'log(', altIns:'10^(', kind:'val'},
  {t:'x²', c:'fn', ins:'^2', kind:'op', label:'Carré'},
  {t:'√', c:'fn', ins:'√(', kind:'val', label:'Racine carrée'},
  {t:'xʸ', c:'fn', ins:'^', kind:'op', label:'Puissance'},
  {t:'n!', c:'fn', ins:'!', kind:'op', label:'Factorielle'},
  {t:'⌫', c:'fn', act:'back', label:'Effacer le dernier caractère'},
  N('7'), N('8'), N('9'), {t:'÷', c:'op', ins:'÷', kind:'op', label:'Diviser'}, {t:'π', c:'fn', ins:'π', kind:'val'},
  N('4'), N('5'), N('6'), {t:'×', c:'op', ins:'×', kind:'op', label:'Multiplier'}, {t:'e', c:'fn', ins:'e', kind:'val'},
  N('1'), N('2'), N('3'), {t:'−', c:'op', ins:'−', kind:'op', label:'Soustraire'}, {t:'Ans', c:'fn', act:'ans', label:'Dernier résultat'},
  N('0'), {t:'.', c:'num', ins:'.', kind:'val', label:'Virgule'}, {t:'%', c:'fn', ins:'%', kind:'op', label:'Pourcentage'},
  {t:'+', c:'op', ins:'+', kind:'op', label:'Additionner'}, {t:'=', c:'eq', act:'eq', label:'Calculer'}
];

const buttons = [];
KEYS.forEach(k => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = k.c; b.textContent = k.t;
  if(k.label) b.setAttribute('aria-label', k.label);
  b.addEventListener('click', () => press(k));
  $('keys').appendChild(b); buttons.push([k, b]);
});

function press(k){
  if(k.act === 'deg'){ deg = !deg; buttons[0][1].textContent = deg ? 'DEG' : 'RAD'; render(); }
  else if(k.act === 'second'){
    second = !second;
    buttons.forEach(([kk, b]) => { if(kk.alt) b.textContent = second ? kk.alt : kk.t; });
    buttons[1][1].classList.toggle('on', second);
    buttons[1][1].setAttribute('aria-pressed', second);
    render();
  }
  else if(k.act === 'ac') clearAll();
  else if(k.act === 'back') backspace();
  else if(k.act === 'eq') equals();
  else if(k.act === 'ans') insert(String(ans), 'val');
  else insert(second && k.altIns ? k.altIns : k.ins, k.kind);
}

// ---------- 4. Clavier physique ----------
const MAP = {'*':'×','/':'÷','-':'−',',':'.'};
document.addEventListener('keydown', e => {
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key;
  if(key === 'Enter' || key === '='){ e.preventDefault(); equals(); }
  else if(key === 'Backspace'){ e.preventDefault(); backspace(); }
  else if(key === 'Escape'){ clearAll(); }
  else if(/^[0-9]$/.test(key) || key === '(' || key === '.' || key === ','){ insert(MAP[key] || key, 'val'); }
  else if('+-*/^!%)'.includes(key)){ e.preventDefault(); insert(MAP[key] || key, 'op'); }
});

render();