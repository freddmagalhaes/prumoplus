// Pacote único de cálculos e protocolos, usado pelo app, pela web e pelo servidor.
//
// Regras (README do projeto):
// - Nenhuma fórmula, coeficiente ou tabela entra aqui sem estar aprovada no catálogo
//   de protocolos (entregável 3), com a referência bibliográfica registrada.
// - Cada cálculo tem testes com casos de referência conferidos pelo profissional.
// - Sem dependências externas: o mesmo código roda offline no aparelho e no servidor.

import { IMC_OMS } from './imc-oms';
import { MEDIDAS_REPETIDAS_ISAK } from './medidas-repetidas-isak';
import { PA_SBC_2025 } from './pa-sbc-2025';
import type { Protocolo } from './protocolo';

export * from './arredondamento';
export * from './imc-oms';
export * from './medidas-repetidas-isak';
export * from './pa-sbc-2025';
export * from './protocolo';

/** Versão do catálogo de protocolos implementado. */
export const VERSAO_CATALOGO = '0.1.0';

/** Protocolos implementados. */
export const PROTOCOLOS: readonly Protocolo[] = [IMC_OMS, PA_SBC_2025, MEDIDAS_REPETIDAS_ISAK];
