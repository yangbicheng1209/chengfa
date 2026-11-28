/** Two-digit arithmetic, independent of the flight scene and browser APIs. */
export const MODES = Object.freeze([
  Object.freeze({ id:'basic', title:'轻松巡航', description:'两位数加减 · 不进位、不退位' }),
  Object.freeze({ id:'advanced', title:'能量突破', description:'两位数加减 · 进位、退位' })
]);

const pools = new Map();

function poolFor(mode, op) {
  const id = mode + op;
  if (pools.has(id)) return pools.get(id);
  const pool = [];
  for (let a = 10; a <= 99; a++) {
    for (let b = 10; b <= 99; b++) {
      const answer = op === '+' ? a + b : a - b;
      if (answer < 0 || answer > 99) continue;
      const needsExchange = op === '+' ? a % 10 + b % 10 >= 10 : a % 10 < b % 10;
      if (needsExchange !== (mode === 'advanced')) continue;
      pool.push({ a, b, op, answer, key:`${a}${op}${b}` });
    }
  }
  pools.set(id, pool);
  return pool;
}

function randomIndex(length, rng) {
  const value = rng();
  const fraction = Number.isFinite(value) ? value : 0;
  return Math.min(length - 1, Math.max(0, Math.floor(fraction * length)));
}

function choicesFor(question, rng) {
  const { a, b, op, answer } = question;
  const carryOrBorrow = op === '+' ? answer - 10 : answer + 10;
  const candidates = [carryOrBorrow, answer + 10, answer - 10, answer + 1,
    answer - 1, op === '+' ? a % 10 + b % 10 : Math.abs(a % 10 - b % 10)];
  const choices = [answer];
  for (const candidate of candidates) {
    if (Number.isInteger(candidate) && candidate >= 0 && candidate <= 99 && !choices.includes(candidate)) {
      choices.push(candidate);
      if (choices.length === 3) break;
    }
  }
  // Keep the correct choice in a different, randomized position each question.
  for (let i = choices.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, rng);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export function generateQuestion(mode = 'basic', operation = 'mixed', previousKey = '', rng = Math.random) {
  const selectedMode = mode === 'advanced' ? 'advanced' : 'basic';
  const op = operation === 'add' ? '+' : operation === 'subtract' ? '-' : randomIndex(2, rng) === 0 ? '+' : '-';
  const pool = poolFor(selectedMode, op);
  const previousIndex = pool.findIndex(question => question.key === previousKey);
  // Sampling from n-1 entries avoids an immediate repeat even with a fixed RNG.
  let index = randomIndex(pool.length - (previousIndex >= 0 ? 1 : 0), rng);
  if (previousIndex >= 0 && index >= previousIndex) index++;
  const question = { ...pool[index] };
  return { ...question, choices:choicesFor(question, rng) };
}

export function explainQuestion(question) {
  const { a, b, op, answer } = question;
  const aTens = Math.floor(a / 10), bTens = Math.floor(b / 10);
  const aOnes = a % 10, bOnes = b % 10;
  if (op === '+') {
    const onesSum = aOnes + bOnes;
    const carry = onesSum >= 10 ? 1 : 0;
    const ones = onesSum % 10;
    const tens = aTens + bTens + carry;
    if (carry) return [
      `先算个位：${aOnes} + ${bOnes} = ${onesSum}。个位写 ${ones}，向十位进 1。`,
      `再算十位：${aTens} + ${bTens} + 1 = ${tens}，记得加上进来的 1。`,
      `${tens} 个十和 ${ones} 个一合起来是 ${answer}：${a} + ${b} = ${answer}。`
    ];
    return [
      `先算个位：${aOnes} + ${bOnes} = ${ones}，不用进位。`,
      `再算十位：${aTens} + ${bTens} = ${tens}。`,
      `${tens} 个十和 ${ones} 个一合起来是 ${answer}：${a} + ${b} = ${answer}。`
    ];
  }
  const borrow = aOnes < bOnes;
  const ones = aOnes + (borrow ? 10 : 0) - bOnes;
  const remainingTens = aTens - (borrow ? 1 : 0);
  const tens = remainingTens - bTens;
  if (borrow) return [
    `个位 ${aOnes} 不够减 ${bOnes}，向十位借 1 个十：个位变成 ${aOnes + 10}，十位还剩 ${remainingTens}。`,
    `先算个位：${aOnes + 10} − ${bOnes} = ${ones}。再算十位：${remainingTens} − ${bTens} = ${tens}。`,
    `${tens} 个十和 ${ones} 个一合起来是 ${answer}：${a} − ${b} = ${answer}。`
  ];
  return [
    `先算个位：${aOnes} − ${bOnes} = ${ones}，不用退位。`,
    `再算十位：${aTens} − ${bTens} = ${tens}。`,
    `${tens} 个十和 ${ones} 个一合起来是 ${answer}：${a} − ${b} = ${answer}。`
  ];
}
