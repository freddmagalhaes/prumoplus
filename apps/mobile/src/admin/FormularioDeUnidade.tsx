// Formulário de unidade, usado para criar e para editar (M1-02).
import { useState } from 'react';

import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Campo, Escolha, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

import type { Unidade } from './dados';
import {
  FUSOS_DO_BRASIL,
  LIMITE_ENDERECO,
  LIMITE_NOME_UNIDADE,
  validarUnidade,
  type DadosDaUnidade,
  type ErrosDaUnidade,
} from './regras';

const t = textos.admin;

function mensagens(erros: ErrosDaUnidade): string[] {
  const lista: string[] = [];
  if (erros.nome === 'obrigatorio') lista.push(t.erroNomeObrigatorio);
  if (erros.nome === 'longo') lista.push(t.erroNomeLongo);
  if (erros.endereco) lista.push(t.erroEnderecoLongo);
  if (erros.fusoHorario) lista.push(t.erroFuso);
  return lista;
}

export function FormularioDeUnidade({
  titulo,
  inicial,
  gravar,
  aoTerminar,
}: {
  titulo: string;
  inicial?: Unidade;
  gravar: (dados: DadosDaUnidade) => Promise<void>;
  aoTerminar: () => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [endereco, setEndereco] = useState(inicial?.endereco ?? '');
  const [fuso, setFuso] = useState<string>(inicial?.fusoHorario ?? 'America/Sao_Paulo');
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  async function salvar() {
    const resultado = validarUnidade({ nome, endereco, fusoHorario: fuso });
    if (!resultado.valido) return setErros(mensagens(resultado.erros));
    setErros([]);
    setOcupado(true);
    try {
      await gravar(resultado.dados);
      aoTerminar();
    } catch (e) {
      setErros([mensagemDeErro(e)]);
      setOcupado(false);
    }
  }

  return (
    <Tela titulo={titulo}>
      <Campo rotulo={t.nome} value={nome} onChangeText={setNome} maxLength={LIMITE_NOME_UNIDADE + 20} autoCapitalize="words" />
      <Campo
        rotulo={t.endereco}
        value={endereco}
        onChangeText={setEndereco}
        maxLength={LIMITE_ENDERECO + 20}
        autoComplete="street-address"
      />
      <Escolha rotulo={t.fuso} opcoes={FUSOS_DO_BRASIL} valor={fuso} onChange={setFuso} />
      {erros.length > 0 ? <Aviso tipo="erro">{erros.join('\n')}</Aviso> : null}
      <Botao titulo={t.salvar} onPress={salvar} ocupado={ocupado} />
      <Botao titulo={t.cancelar} variante="secundario" onPress={aoTerminar} />
    </Tela>
  );
}
