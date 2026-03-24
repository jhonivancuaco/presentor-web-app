const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*';

function randomIndex(length: number) {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % length;
  }

  return Math.floor(Math.random() * length);
}

function pick(charset: string) {
  return charset[randomIndex(charset.length)];
}

function shuffle(values: string[]) {
  const items = [...values];
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1);
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

export function generateSecretPassword(length = 14) {
  const pool = `${UPPERCASE}${LOWERCASE}${DIGITS}${SYMBOLS}`;
  const required = [pick(UPPERCASE), pick(LOWERCASE), pick(DIGITS), pick(SYMBOLS)];
  const remaining = Math.max(length, required.length) - required.length;

  for (let index = 0; index < remaining; index += 1) {
    required.push(pick(pool));
  }

  return shuffle(required).join('');
}
