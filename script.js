const screen = document.getElementById('screen');
let current = '0';
let previous = null;
let operator = null;
let resetNext = false;
function update() { screen.textContent = current; }
function inputDigit(d) {
  if (resetNext || current === '0' || current === 'Erreur') { current = d; resetNext = false; }
  else { current += d; }
}
function inputDot() {
  if (resetNext || current === 'Erreur') { current = '0.'; resetNext = false; }
  else if (!current.includes('.')) { current += '.'; }
}
function calculate(a, b, op) {
  switch (op) {
    case '+': return a + b;
    case '−': return a - b;
    case '×': return a * b;
    case '÷': return b === 0 ? NaN : a / b;
  }
}
function compute() {
  if (operator === null) return;
  const result = calculate(previous, parseFloat(current), operator);
  current = isNaN(result) ? 'Erreur' : String(parseFloat(result.toFixed(10)));
  operator = null; previous = null; resetNext = true;
}
function chooseOperator(op) {
  if (current === 'Erreur') return;
  if (operator !== null && !resetNext) compute();
  if (current === 'Erreur') return;
  previous = parseFloat(current); operator = op; resetNext = true;
}
function percent() { if (current === 'Erreur') return; current = String(parseFloat(current) / 100); }
function backspace() {
  if (resetNext || current === 'Erreur') return;
  current = current.slice(0, -1);
  if (current === '' || current === '-') current = '0';
}
function clearAll() { current = '0'; previous = null; operator = null; resetNext = false; }
document.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    const action = button.dataset.action;
    const value = button.dataset.value;
    if (action === 'digit') inputDigit(value);
    else if (action === 'dot') inputDot();
    else if (action === 'operator') chooseOperator(value);
    else if (action === 'equals') compute();
    else if (action === 'percent') percent();
    else if (action === 'back') backspace();
    else if (action === 'clear') clearAll();
    update();
  });
});
update();