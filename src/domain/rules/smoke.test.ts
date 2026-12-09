import { describe, expect, test } from 'vitest';

describe('Configuration Vitest', () => {
  test('exécute un test unitaire simple', () => {
    expect(1 + 1).toBe(2);
  });

  test('charge jsdom et les matchers jest-dom', () => {
    const el = document.createElement('div');
    el.textContent = 'Atout prêt';
    document.body.appendChild(el);
    expect(el).toBeInTheDocument();
  });
});
