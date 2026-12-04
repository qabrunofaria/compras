// Leitura dos dados de teste (arquivos JSON em test/data) e geração de valores únicos.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './env.mjs';

/** Lê test/data/<nome>.json */
export const carregarDados = (nome) => JSON.parse(readFileSync(path.join(ROOT, 'test', 'data', `${nome}.json`), 'utf8'));

/** Valor único por execução, para que cadastros não conflitem entre execuções. */
export const sufixoUnico = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** 'ana@compras.com' -> 'ana.1733200000000123@compras.com' */
export const emailUnico = (email) => email.replace('@', `.${sufixoUnico()}@`);
