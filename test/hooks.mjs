// Hook global: confirma que a API está de pé antes de rodar os testes.
import { env } from './helpers/env.mjs';

export const mochaHooks = {
  async beforeAll() {
    try {
      await fetch(`${env.baseUrl}/health`);
    } catch {
      throw new Error(`A API não está acessível em ${env.baseUrl}. Suba-a com "npm start" antes de rodar os testes.`);
    }
  },
};
