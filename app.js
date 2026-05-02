const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");
const keysEl = document.getElementById("keys");
const calcEl = document.querySelector(".calc");

/** @type {{ expr: string; justEvaluated: boolean; }} */
const state = {
  expr: "",
  justEvaluated: false,
};

function render() {
  expressionEl.textContent = state.expr;
  resultEl.textContent = state.expr ? previewResult(state.expr) : "0";
}

function previewResult(expr) {
  try {
    const v = safeEval(expr);
    if (v === null) return "…";
    if (!Number.isFinite(v)) return "Error";
    return formatNumber(v);
  } catch {
    return "…";
  }
}

function formatNumber(n) {
  if (Object.is(n, -0)) n = 0;
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) return n.toExponential(10).replace(/0+e/, "e").replace(/\.e/, "e");
  const s = n.toString();
  if (s.length <= 14) return s;
  return n.toPrecision(12).replace(/\.?0+$/, "");
}

function safeEval(expr) {
  const sanitized = sanitizeExpression(expr);
  if (!sanitized) return null;
  // eslint-disable-next-line no-new-func
  const fn = new Function(`"use strict"; return (${sanitized});`);
  const v = fn();
  return typeof v === "number" ? v : Number(v);
}

function sanitizeExpression(expr) {
  let s = expr.trim();
  if (!s) return "";

  // Allow digits, dots, basic ops, parentheses, spaces, and unary minus.
  if (/[^0-9+\-*/%.() \t]/.test(s)) return "";

  // Replace percent token with `/100` (e.g. 50% => 50/100).
  s = s.replace(/%/g, "/100");

  // Prevent obvious operator repetition issues like "++", "**", "//", ".."
  if (/[+\-*/.]{2,}/.test(s)) return "";

  // Avoid trailing operators
  if (/[+\-*/.]$/.test(s)) return "";

  // Balanced parentheses
  let bal = 0;
  for (const ch of s) {
    if (ch === "(") bal++;
    else if (ch === ")") bal--;
    if (bal < 0) return "";
  }
  if (bal !== 0) return "";

  return s;
}

function appendValue(raw) {
  const v = raw;
  if (state.justEvaluated && /[0-9.]/.test(v)) {
    state.expr = "";
  }
  state.justEvaluated = false;

  if (v === ".") {
    // Avoid multiple dots in the current number segment.
    const lastToken = state.expr.split(/[^0-9.]/).pop() ?? "";
    if (lastToken.includes(".")) return;
    if (lastToken === "") state.expr += "0";
  }

  state.expr += v;
}

function appendOperator(op) {
  if (!state.expr) {
    if (op === "-") state.expr = "-";
    return;
  }

  state.justEvaluated = false;
  // Replace last operator if present.
  if (/[+\-*/]$/.test(state.expr)) {
    state.expr = state.expr.slice(0, -1) + op;
    return;
  }
  state.expr += op;
}

function backspace() {
  state.justEvaluated = false;
  state.expr = state.expr.slice(0, -1);
}

function clearAll() {
  state.expr = "";
  state.justEvaluated = false;
}

function toggleNegate() {
  state.justEvaluated = false;
  if (!state.expr) {
    state.expr = "-";
    return;
  }

  // Negate last number segment: "...+12.3" -> "...+-12.3" (simplified).
  const m = state.expr.match(/^(.*?)(-?\d*\.?\d+)\s*$/);
  if (!m) {
    if (/[+\-*/(]$/.test(state.expr)) state.expr += "-";
    return;
  }

  const prefix = m[1];
  const num = m[2];
  const neg = num.startsWith("-") ? num.slice(1) : `-${num}`;
  state.expr = prefix + neg;
}

function equals() {
  const v = safeEval(state.expr);
  if (v === null || !Number.isFinite(v)) {
    bumpError();
    return;
  }
  state.expr = formatNumber(v);
  state.justEvaluated = true;
}

function bumpError() {
  calcEl.classList.remove("shake");
  // force reflow
  void calcEl.offsetWidth;
  calcEl.classList.add("shake");
}

function handleInputValue(value) {
  if (/^\d$/.test(value) || value === ".") appendValue(value);
  else if (["+", "-", "*", "/"].includes(value)) appendOperator(value);
  else if (value === "(" || value === ")") appendValue(value);
  else if (value === "%") appendValue("%");
  render();
}

function handleAction(action) {
  if (action === "clear") clearAll();
  else if (action === "backspace") backspace();
  else if (action === "equals") equals();
  else if (action === "negate") toggleNegate();
  render();
}

keysEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const action = btn.getAttribute("data-action");
  const value = btn.getAttribute("data-value");
  if (action) handleAction(action);
  else if (value) handleInputValue(value);
});

window.addEventListener("keydown", (e) => {
  const k = e.key;
  if (/^\d$/.test(k)) {
    handleInputValue(k);
    return;
  }
  if (k === ".") {
    handleInputValue(".");
    return;
  }
  if (["+", "-", "*", "/", "(", ")", "%"].includes(k)) {
    handleInputValue(k);
    return;
  }
  if (k === "Enter" || k === "=") {
    e.preventDefault();
    handleAction("equals");
    return;
  }
  if (k === "Backspace") {
    handleAction("backspace");
    return;
  }
  if (k === "Escape") {
    handleAction("clear");
  }
});

render();
