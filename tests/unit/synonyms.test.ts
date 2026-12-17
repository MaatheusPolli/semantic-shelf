import { describe, expect, it } from 'vitest';
import { SpellChecker, canonical, editDistance, expandSynonyms } from '../../packages/core/src/index.js';

describe('sinônimos', () => {
  it('"tenis", "tênis" e "tennis" convergem para o mesmo canônico', () => {
    expect(new Set(['tenis', 'tênis', 'tennis', 'Tênis'].map(canonical))).toEqual(new Set(['tenis']));
  });

  it('notebook ↔ laptop', () => {
    expect(expandSynonyms('laptop barato')).toEqual(expect.arrayContaining(['notebook', 'economico']));
    expect(expandSynonyms('notebook')).toContain('laptop');
  });

  it('casa n-gramas de várias palavras e não repete termos da consulta', () => {
    expect(expandSynonyms('fritadeira sem oleo')).toContain('air fryer');
    expect(expandSynonyms('tenis')).not.toContain('tenis');
    expect(expandSynonyms('geladeira')).toEqual([]);
  });

  it('termo desconhecido é só normalizado', () => {
    expect(canonical('Geladeira')).toBe('geladeira');
  });
});

describe('spellcheck', () => {
  const spell = new SpellChecker(['Tênis de Corrida Nike', 'Notebook Lenovo', 'Cadeira ergonômica', 'Liquidificador Mondial']);

  it('editDistance com transposição', () => {
    expect(editDistance('notbeook', 'notebook')).toBe(1);
    expect(editDistance('abc', 'abc')).toBe(0);
    expect(editDistance('a', 'abcdef', 2)).toBe(3);
  });

  it('corrige erros comuns', () => {
    expect(spell.correct('notbook lenvo').text).toBe('notebook lenovo');
    expect(spell.correctWord('liquidificadr')).toBe('liquidificador');
    expect(spell.correctWord('cadeiar')).toBe('cadeira');
  });

  it('não mexe em palavras curtas, números, stopwords ou já conhecidas', () => {
    const r = spell.correct('tenis para corrida 42');
    expect(r.text).toBe('tenis para corrida 42');
    expect(r.corrections).toEqual([]);
  });

  it('reporta correções feitas', () => {
    expect(spell.correct('notbook').corrections).toEqual([{ from: 'notbook', to: 'notebook' }]);
  });

  it('mantém palavra sem candidato próximo', () => {
    expect(spell.correctWord('xyzwvut')).toBe('xyzwvut');
  });
});
