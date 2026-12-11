import { describe, expect, it } from 'vitest';

import {
  academiasDaEquipe,
  chaveDoErroDeLiberacao,
  eMenor,
  formatarDataDigitada,
  FORMULARIO_VAZIO,
  hojeLocal,
  idade,
  lerData,
  lerTelefone,
  mostrarData,
  nomeDeExibicao,
  situacaoDoAcesso,
  validarCadastro,
  type FormularioDoAluno,
} from './regras';

const HOJE = '2026-12-11';
const UNIDADE = '19500000-0000-0000-0000-00000000000a';
const PROF = '29500000-0000-0000-0000-000000000002';

const adulto: FormularioDoAluno = {
  ...FORMULARIO_VAZIO,
  nome: '  Maria   da Silva ',
  nascimento: '20/05/1990',
  sexo: 'F',
  email: ' Maria@Exemplo.test ',
  unidadeId: UNIDADE,
};

describe('datas', () => {
  it('põe as barras enquanto digita', () => {
    expect(formatarDataDigitada('2')).toBe('2');
    expect(formatarDataDigitada('2005')).toBe('20/05');
    expect(formatarDataDigitada('20051990')).toBe('20/05/1990');
    expect(formatarDataDigitada('20/05/19901')).toBe('20/05/1990');
  });

  it('lê só datas que existem', () => {
    expect(lerData('20/05/1990')).toBe('1990-05-20');
    expect(lerData('29/02/2008')).toBe('2008-02-29');
    expect(lerData('29/02/2009')).toBeNull();
    expect(lerData('31/04/1990')).toBeNull();
    expect(lerData('1990-05-20')).toBeNull();
    expect(lerData('2/5/1990')).toBeNull();
    expect(mostrarData('1990-05-20')).toBe('20/05/1990');
  });

  it('idade em anos completos', () => {
    expect(idade('2008-12-11', HOJE)).toBe(18);
    expect(idade('2008-12-12', HOJE)).toBe(17);
    expect(idade('2020-12-12', HOJE)).toBe(5);
    expect(eMenor('12/12/2008', HOJE)).toBe(true);
    expect(eMenor('11/12/2008', HOJE)).toBe(false);
    expect(eMenor('', HOJE)).toBe(false);
  });

  it('hoje no fuso do aparelho', () => {
    expect(hojeLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('telefone', () => {
  it('guarda só dígitos, com + quando houver código do país', () => {
    expect(lerTelefone('(31) 99999-0000')).toBe('31999990000');
    expect(lerTelefone('+55 31 99999-0000')).toBe('+5531999990000');
    expect(lerTelefone('3133330000')).toBe('3133330000');
  });
  it('recusa números curtos ou longos demais', () => {
    expect(lerTelefone('99999-0000')).toBeNull();
    expect(lerTelefone('12345678901234')).toBeNull();
    expect(lerTelefone('   ')).toBeNull();
  });
});

describe('validarCadastro', () => {
  it('normaliza um adulto válido', () => {
    expect(validarCadastro(adulto, HOJE, { escolheProfissional: false })).toEqual({
      valido: true,
      dados: {
        nome: 'Maria da Silva',
        nomeSocial: null,
        nascimento: '1990-05-20',
        sexo: 'F',
        identidadeGenero: null,
        telefone: null,
        email: 'maria@exemplo.test',
        unidadeId: UNIDADE,
        profissionalId: null,
        responsavelNome: null,
        responsavelParentesco: null,
      },
    });
  });

  it('guarda nome social e identidade de gênero separados', () => {
    const r = validarCadastro({ ...adulto, nomeSocial: ' Mari ', identidadeGenero: ' mulher trans ' }, HOJE, {
      escolheProfissional: false,
    });
    expect(r).toMatchObject({ dados: { nome: 'Maria da Silva', nomeSocial: 'Mari', identidadeGenero: 'mulher trans' } });
  });

  it('exige nome, data, sexo das equações, contato e unidade', () => {
    expect(validarCadastro(FORMULARIO_VAZIO, HOJE, { escolheProfissional: false })).toEqual({
      valido: false,
      erros: ['nomeObrigatorio', 'nascimentoInvalido', 'sexoObrigatorio', 'contatoObrigatorio', 'unidadeObrigatoria'],
    });
  });

  it('aceita só telefone como contato', () => {
    const r = validarCadastro({ ...adulto, email: '', telefone: '(31) 99999-0000' }, HOJE, { escolheProfissional: false });
    expect(r).toMatchObject({ valido: true, dados: { email: null, telefone: '31999990000' } });
  });

  it('recusa e-mail e telefone fora do formato', () => {
    expect(validarCadastro({ ...adulto, email: 'maria@', telefone: '123' }, HOJE, { escolheProfissional: false })).toEqual({
      valido: false,
      erros: ['emailInvalido', 'telefoneInvalido'],
    });
  });

  it('recusa data futura, anterior a 1900 e menor de 6 anos', () => {
    const erros = (nascimento: string) => validarCadastro({ ...adulto, nascimento }, HOJE, { escolheProfissional: false });
    expect(erros('12/12/2026')).toEqual({ valido: false, erros: ['nascimentoInvalido'] });
    expect(erros('01/01/1900')).toEqual({ valido: false, erros: ['nascimentoInvalido'] });
    expect(erros('12/12/2020')).toEqual({ valido: false, erros: ['menorDeSeis', 'responsavelObrigatorio'] });
    expect(erros('11/12/2020')).toMatchObject({ erros: ['responsavelObrigatorio'] });
  });

  it('menor de 18 anos precisa de responsável legal com parentesco', () => {
    const menor = { ...adulto, nascimento: '12/12/2008' };
    expect(validarCadastro({ ...menor, responsavelNome: 'João' }, HOJE, { escolheProfissional: false })).toEqual({
      valido: false,
      erros: ['responsavelObrigatorio'],
    });
    expect(
      validarCadastro({ ...menor, responsavelNome: ' João ', responsavelParentesco: ' pai ' }, HOJE, { escolheProfissional: false }),
    ).toMatchObject({ valido: true, dados: { responsavelNome: 'João', responsavelParentesco: 'pai' } });
  });

  it('adulto não leva responsável, mesmo se preenchido antes', () => {
    const r = validarCadastro({ ...adulto, responsavelNome: 'João', responsavelParentesco: 'pai' }, HOJE, {
      escolheProfissional: false,
    });
    expect(r).toMatchObject({ dados: { responsavelNome: null, responsavelParentesco: null } });
  });

  it('quem administra sem ser profissional escolhe o profissional', () => {
    expect(validarCadastro(adulto, HOJE, { escolheProfissional: true })).toEqual({
      valido: false,
      erros: ['profissionalObrigatorio'],
    });
    expect(validarCadastro({ ...adulto, profissionalId: PROF }, HOJE, { escolheProfissional: true })).toMatchObject({
      dados: { profissionalId: PROF },
    });
  });
});

describe('exibição e acesso', () => {
  it('usa o nome social quando houver', () => {
    expect(nomeDeExibicao({ nome: 'Maria da Silva', nomeSocial: 'Mari' })).toBe('Mari');
    expect(nomeDeExibicao({ nome: 'Maria da Silva', nomeSocial: null })).toBe('Maria da Silva');
  });

  it('situação do acesso ao app', () => {
    const base = { nascimento: '1990-05-20', email: 'a@b.test', acessoAberto: false, jaFoiLiberado: false };
    expect(situacaoDoAcesso(base, HOJE)).toBe('naoLiberado');
    expect(situacaoDoAcesso({ ...base, acessoAberto: true, jaFoiLiberado: true }, HOJE)).toBe('liberado');
    expect(situacaoDoAcesso({ ...base, jaFoiLiberado: true }, HOJE)).toBe('revogado');
    expect(situacaoDoAcesso({ ...base, email: null }, HOJE)).toBe('semEmail');
    expect(situacaoDoAcesso({ ...base, nascimento: '2010-01-01', email: null }, HOJE)).toBe('menor');
  });
});

describe('academiasDaEquipe', () => {
  it('junta os papéis por academia e ignora aluno e responsável', () => {
    expect(
      academiasDaEquipe([
        { organizacaoId: 'A', papel: 'profissional' },
        { organizacaoId: 'A', papel: 'administrador' },
        { organizacaoId: 'B', papel: 'profissional' },
        { organizacaoId: 'C', papel: 'aluno' },
        { organizacaoId: 'D', papel: 'autonomo' },
      ]),
    ).toEqual([
      { organizacaoId: 'A', administra: true },
      { organizacaoId: 'B', administra: false },
      { organizacaoId: 'D', administra: true },
    ]);
  });
});

describe('chaveDoErroDeLiberacao', () => {
  it('traduz cada resposta da função do servidor', () => {
    expect(chaveDoErroDeLiberacao('sem_email')).toBe('liberarSemEmail');
    expect(chaveDoErroDeLiberacao('menor_de_idade')).toBe('liberarMenor');
    expect(chaveDoErroDeLiberacao('conta_de_outro_aluno')).toBe('liberarContaDeOutro');
    expect(chaveDoErroDeLiberacao('sem_aluno')).toBe('liberarSemPermissao');
    expect(chaveDoErroDeLiberacao('segundo_fator')).toBe('liberarSegundoFator');
    expect(chaveDoErroDeLiberacao('ja_aceitou')).toBe('liberarJaAtivou');
    expect(chaveDoErroDeLiberacao('muitos_envios')).toBe('liberarMuitosEnvios');
    expect(chaveDoErroDeLiberacao(undefined)).toBe('liberarFalha');
  });
});
