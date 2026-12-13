// Navegador: "Chrome no Windows", a partir do user agent.
import { nomeDoNavegador } from './aparelho';

export function nomeDoAparelho(): string {
  return nomeDoNavegador(typeof navigator === 'undefined' ? '' : navigator.userAgent);
}

export function plataforma(): 'ios' | 'android' | 'web' {
  return 'web';
}
