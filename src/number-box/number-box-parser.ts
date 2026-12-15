// Port of microsoft-ui-xaml controls/dev/NumberBox/NumberBoxParser.cpp.
// No eval: the source accepts only numbers, parentheses and + - * / ^.

type Token =
  { type: "number"; value: number } | { type: "operator" | "parenthesis"; value: string };

function tokens(input: string): Token[] {
  const result: Token[] = [];
  let expectNumber = true;
  let index = 0;
  while (index < input.length) {
    const char = input[index];
    if (char === " ") {
      index++;
      continue;
    }
    if (expectNumber) {
      if (char === "(") {
        result.push({ type: "parenthesis", value: char });
        index++;
        continue;
      }
      // GetNextNumber: an optional minus, then everything up to an operator/parenthesis/space.
      const match = input.slice(index).match(/^-?([^-+/*()^\s]+)/);
      if (!match) return [];
      const value = Number(match[0]);
      if (Number.isNaN(value) && match[0].toLowerCase() !== "nan") return [];
      result.push({ type: "number", value });
      index += match[0].length;
      expectNumber = false;
      continue;
    }
    if ("+-*/^".includes(char)) {
      result.push({ type: "operator", value: char });
      expectNumber = true;
    } else if (char === ")") {
      result.push({ type: "parenthesis", value: char });
    } else {
      return [];
    }
    index++;
  }
  return result;
}

const precedence = (operator: string) => (operator === "^" ? 2 : "*\/".includes(operator) ? 1 : 0);

function postfix(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const operators: Extract<Token, { type: "operator" | "parenthesis" }>[] = [];
  for (const token of tokens) {
    if (token.type === "number") output.push(token);
    else if (token.type === "operator") {
      while (operators.length) {
        const top = operators[operators.length - 1];
        if (top.type === "parenthesis" || precedence(top.value) < precedence(token.value)) break;
        output.push(operators.pop()!);
      }
      operators.push(token);
    } else if (token.value === "(") {
      operators.push(token);
    } else {
      while (operators.length && operators[operators.length - 1].value !== "(") {
        output.push(operators.pop()!);
      }
      if (!operators.length) return [];
      operators.pop();
    }
  }
  while (operators.length) {
    if (operators[operators.length - 1].type === "parenthesis") return [];
    output.push(operators.pop()!);
  }
  return output;
}

/** Return null for invalid syntax. NaN is a valid result, notably for division by zero. */
export function computeExpression(input: string): number | null {
  const infix = tokens(input);
  if (!infix.length) return null;
  const expression = postfix(infix);
  if (!expression.length) return null;
  const stack: number[] = [];
  for (const token of expression) {
    if (token.type === "number") {
      stack.push(token.value);
      continue;
    }
    if (token.type !== "operator" || stack.length < 2) return null;
    const right = stack.pop()!;
    const left = stack.pop()!;
    if (token.value === "/" && right === 0) stack.push(Number.NaN);
    else if (token.value === "+") stack.push(left + right);
    else if (token.value === "-") stack.push(left - right);
    else if (token.value === "*") stack.push(left * right);
    else if (token.value === "/") stack.push(left / right);
    else if (token.value === "^") stack.push(left ** right);
    else return null;
  }
  return stack.length === 1 ? stack[0] : null;
}
