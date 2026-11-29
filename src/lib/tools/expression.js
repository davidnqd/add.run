// A calculator expression evaluator. It parses the text itself and never uses eval.
const FUNCTIONS = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'exp'];
const SYMBOLS = { '×': '*', '÷': '/', '−': '-', 'π': 'pi', '√': 'sqrt' };

function tokenize(text) {
  const source = text.replace(/[×÷−π√]/g, (symbol) => ` ${SYMBOLS[symbol]} `);
  const pattern = /\s*(?:(\d+(?:\.\d*)?(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?)|(Ans|[a-z]+)|(\S))/y;
  const tokens = [];
  let match;
  while ((match = pattern.exec(source))) {
    const [, number, name, symbol] = match;
    if (number !== undefined) tokens.push({ type: 'number', value: Number(number) });
    else if (name !== undefined) tokens.push({ type: 'name', value: name });
    else if ('+-*/^()%!'.includes(symbol)) tokens.push({ type: symbol });
    else throw new Error(`Unexpected "${symbol}"`);
  }
  return tokens;
}

// Rounding noise such as sin(pi) = 1.2e-16 is shown as zero.
const tidy = (value) => (Math.abs(value) < 1e-12 ? 0 : value);

function factorial(n) {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Factorial needs a whole number from 0 to 170');
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

export function evaluate(text, { degrees = false, ans = 0 } = {}) {
  const tokens = tokenize(String(text));
  if (!tokens.length) throw new Error('Enter a calculation');
  if (tokens.length > 500) throw new Error('That calculation is too long');
  let at = 0;
  const peek = () => tokens[at]?.type;
  const take = () => tokens[at++];
  const toRadians = (x) => (degrees ? x * Math.PI / 180 : x);
  const fromRadians = (x) => (degrees ? x * 180 / Math.PI : x);
  const functions = {
    sin: (x) => tidy(Math.sin(toRadians(x))),
    cos: (x) => tidy(Math.cos(toRadians(x))),
    tan: (x) => tidy(Math.tan(toRadians(x))),
    asin: (x) => fromRadians(Math.asin(x)),
    acos: (x) => fromRadians(Math.acos(x)),
    atan: (x) => fromRadians(Math.atan(x)),
    ln: Math.log, log: Math.log10, sqrt: Math.sqrt, exp: Math.exp,
  };

  function sum() {
    let value = product();
    while (peek() === '+' || peek() === '-') value = take().type === '+' ? value + product() : value - product();
    return value;
  }
  function product() {
    let value = signed();
    for (;;) {
      if (peek() === '*') { take(); value *= signed(); }
      else if (peek() === '/') {
        take();
        const divisor = signed();
        if (divisor === 0) throw new Error('Cannot divide by zero');
        value /= divisor;
      } else if (['number', 'name', '('].includes(peek())) value *= signed(); // as in 2π or 2(3)
      else return value;
    }
  }
  // A leading minus applies after powers, so -2^2 is -4.
  function signed() {
    if (peek() === '-') { take(); return -signed(); }
    if (peek() === '+') { take(); return signed(); }
    const base = postfix();
    if (peek() !== '^') return base;
    take();
    return base ** signed();
  }
  function postfix() {
    let value = primary();
    while (peek() === '%' || peek() === '!') value = take().type === '%' ? value / 100 : factorial(value);
    return value;
  }
  // A missing closing bracket at the very end is forgiven.
  function group() {
    const value = sum();
    if (peek() === ')') take();
    else if (at < tokens.length) throw new Error('Missing ")"');
    return value;
  }
  function primary() {
    const token = take();
    if (!token) throw new Error('The calculation ends too soon');
    if (token.type === 'number') return token.value;
    if (token.type === '(') return group();
    if (token.type === 'name') {
      if (token.value === 'pi') return Math.PI;
      if (token.value === 'e') return Math.E;
      if (token.value === 'Ans') return ans;
      if (FUNCTIONS.includes(token.value)) {
        if (token.value === 'sqrt' && peek() !== '(') return Math.sqrt(postfix());
        if (take()?.type !== '(') throw new Error(`Write ${token.value}( )`);
        return functions[token.value](group());
      }
      throw new Error(`Unknown name "${token.value}"`);
    }
    throw new Error(`Unexpected "${token.type}"`);
  }

  const result = sum();
  if (at < tokens.length) throw new Error(`Unexpected "${tokens[at].value ?? tokens[at].type}"`);
  if (!Number.isFinite(result)) throw new Error('The result is not a finite number');
  return result;
}

export const formatNumber = (value) => String(Number(value.toPrecision(12)));
