export function uid(): string {
  const a = Date.now().toString(36).slice(-6);
  const b = Math.random().toString(36).slice(2, 8);
  return a + b;
}
