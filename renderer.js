document.getElementById('version').textContent = window.calculator.version();

const display = document.getElementById('display');

let current = '0';
let previous = null;
let operator = null;
let waitingForOperand = false;

let remoteDestructEnabled = false;
let localDestructEnabled = localStorage.getItem('destructEnabled') === 'true';
let secretBuffer = '';

function isDestructEnabled() {
  return remoteDestructEnabled || localDestructEnabled;
}

function applyDestructMode() {
  const button = document.getElementById('destruct');
  if (isDestructEnabled()) {
    button.textContent = 'Self-destruct';
    button.classList.remove('inactive');
  } else {
    button.textContent = '00';
    button.classList.add('inactive');
  }
}

remoteDestructEnabled = window.calculator.getDestructEnabled();
applyDestructMode();

setInterval(() => {
  const next = window.calculator.getDestructEnabled();
  if (next !== remoteDestructEnabled) {
    remoteDestructEnabled = next;
    applyDestructMode();
  }
}, 60000);

function updateDisplay() {
  display.textContent = current;
}

function inputNumber(num) {
  if (waitingForOperand) {
    current = num;
    waitingForOperand = false;
  } else {
    current = current === '0' ? num : current + num;
  }
  updateDisplay();
}

function inputDot() {
  if (waitingForOperand) {
    current = '0.';
    waitingForOperand = false;
  } else if (!current.includes('.')) {
    current += '.';
  }
  updateDisplay();
}

function clearAll() {
  current = '0';
  previous = null;
  operator = null;
  waitingForOperand = false;
  updateDisplay();
}

function backspace() {
  if (waitingForOperand) return;
  current = current.length > 1 ? current.slice(0, -1) : '0';
  updateDisplay();
}

function toggleSign() {
  if (current === '0') return;
  current = current.startsWith('-') ? current.slice(1) : '-' + current;
  updateDisplay();
}

function percent() {
  current = String(parseFloat(current) / 100);
  updateDisplay();
}

function compute(a, b, op) {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
    default: return b;
  }
}

function chooseOperator(op) {
  if (operator !== null && !waitingForOperand) {
    const result = compute(previous, parseFloat(current), operator);
    current = formatResult(result);
    previous = result;
  } else {
    previous = parseFloat(current);
  }
  operator = op;
  waitingForOperand = true;
  updateDisplay();
}

function equals() {
  if (operator === null) return;
  const result = compute(previous, parseFloat(current), operator);
  current = formatResult(result);
  previous = null;
  operator = null;
  waitingForOperand = true;
  updateDisplay();
}

function inputDoubleZero() {
  if (waitingForOperand) {
    current = '0';
    waitingForOperand = false;
  } else if (current !== '0') {
    current += '00';
  }
  updateDisplay();
}

function formatResult(value) {
  if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
  return String(parseFloat(value.toPrecision(12)));
}

document.querySelectorAll('.key').forEach((button) => {
  button.addEventListener('click', () => {
    if (current === 'Error' && button.dataset.action !== 'clear') return;

    if (button.dataset.num !== undefined) {
      inputNumber(button.dataset.num);
    } else if (button.dataset.op !== undefined) {
      chooseOperator(button.dataset.op);
    } else {
      switch (button.dataset.action) {
        case 'clear': clearAll(); break;
        case 'back': backspace(); break;
        case 'sign': toggleSign(); break;
        case 'percent': percent(); break;
        case 'dot': inputDot(); break;
        case 'equals': equals(); break;
      }
    }
  });
});

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (/^[0-9]$/.test(key)) {
    secretBuffer = (secretBuffer + key).slice(-8);
  }
  if (key === 'Enter' || key === '=') {
    if (secretBuffer.endsWith('9999')) {
      localDestructEnabled = true;
      localStorage.setItem('destructEnabled', 'true');
      applyDestructMode();
      current = '0';
      updateDisplay();
      alert('Destruct mode enabled. The 00 button is now Self-destruct.');
      secretBuffer = '';
      return;
    }
    if (secretBuffer.endsWith('0000')) {
      localDestructEnabled = false;
      localStorage.setItem('destructEnabled', 'false');
      applyDestructMode();
      current = '0';
      updateDisplay();
      alert('Destruct mode disabled. The button is now 00.');
      secretBuffer = '';
      return;
    }
  }
  if (/^[0-9]$/.test(key)) inputNumber(key);
  else if (key === '.') inputDot();
  else if (key === '+' || key === '-' || key === '*' || key === '/') chooseOperator(key);
  else if (key === 'Enter' || key === '=') equals();
  else if (key === 'Backspace') backspace();
  else if (key === 'Escape') clearAll();
  else if (key === '%') percent();
});

document.getElementById('destruct').addEventListener('click', () => {
  if (isDestructEnabled()) {
    const ok = confirm('Delete this app and all files in its folder?');
    if (ok) window.calculator.selfDestruct();
  } else {
    inputDoubleZero();
  }
});
