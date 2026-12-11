export function randomCaptchaPair(): [number, number] {
  return [
    1 + Math.floor(Math.random() * 9),
    1 + Math.floor(Math.random() * 9),
  ];
}

// Детерминированная начальная пара из React.useId(): на сервере и при гидратации
// useId совпадает, поэтому текст вопроса капчи не вызывает React hydration mismatch #418.
export function seededCaptchaPair(seed: string): [number, number] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const a = (Math.abs(hash) % 9) + 1;
  const b = (Math.abs(hash >>> 8) % 9) + 1;
  return [a, b];
}
