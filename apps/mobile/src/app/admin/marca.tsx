import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { enderecoDoLogo, enviarLogo, lerMarca, removerLogo, salvarCor, type Marca } from '@/admin/dados';
import {
  caminhoDoLogo,
  contraste,
  contrasteParaExibir,
  COR_PADRAO_DO_LAUDO,
  BRANCO,
  lerCor,
  svgSeguro,
  validarCor,
  validarLogo,
} from '@/admin/marca';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Campo, Carregando, Paragrafo, Tela, usePaleta } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.admin;

type Previa = { tipo: 'png'; uri: string } | { tipo: 'svg'; xml: string } | null;

async function lerPrevia(caminho: string): Promise<Previa> {
  const uri = await enderecoDoLogo(caminho);
  if (caminho.endsWith('.png')) return { tipo: 'png', uri };
  const xml = await (await fetch(uri)).text();
  // Mesmo já conferido no envio, só desenha SVG sem código.
  return svgSeguro(xml) ? { tipo: 'svg', xml } : null;
}

async function lerBytes(arquivo: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  // No navegador vem o File; no celular, um endereço local.
  const buffer = arquivo.file ? await arquivo.file.arrayBuffer() : await (await fetch(arquivo.uri)).arrayBuffer();
  return new Uint8Array(buffer);
}

// Marca da academia nos laudos (M1-02): logo e cor, valendo para os próximos laudos.
export default function MarcaDaAcademia() {
  const router = useRouter();
  const paleta = usePaleta();
  const academiaId = useAcademiaAdministrada();
  const [marca, setMarca] = useState<Marca | null>(null);
  const [previa, setPrevia] = useState<Previa>(null);
  const [cor, setCor] = useState('');
  const [retornoLogo, setRetornoLogo] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);
  const [retornoCor, setRetornoCor] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<'logo' | 'remover' | 'cor' | 'padrao' | null>(null);

  const buscar = useCallback(async (): Promise<{ lida: Marca; previa: Previa } | null> => {
    if (!academiaId) return null;
    const lida = await lerMarca(academiaId);
    return { lida, previa: lida.logoPath ? await lerPrevia(lida.logoPath).catch(() => null) : null };
  }, [academiaId]);

  const aplicar = useCallback((r: { lida: Marca; previa: Previa } | null) => {
    if (!r) return;
    setMarca(r.lida);
    setCor((atual) => atual || r.lida.cor || '');
    setPrevia(r.previa);
  }, []);

  const carregar = useCallback(async () => aplicar(await buscar()), [buscar, aplicar]);

  useEffect(() => {
    let ativo = true;
    buscar()
      .then((r) => ativo && aplicar(r))
      .catch((e) => ativo && setRetornoLogo({ tipo: 'erro', texto: mensagemDeErro(e) }));
    return () => {
      ativo = false;
    };
  }, [buscar, aplicar]);

  async function escolherLogo() {
    if (!academiaId) return;
    setRetornoLogo(null);
    const escolha = await DocumentPicker.getDocumentAsync({
      type: ['image/png', 'image/svg+xml'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (escolha.canceled || !escolha.assets?.[0]) return;
    const arquivo = escolha.assets[0];
    setOcupado('logo');
    try {
      const bytes = await lerBytes(arquivo);
      const conferido = validarLogo({ nome: arquivo.name, mime: arquivo.mimeType, bytes });
      if (!conferido.valido) {
        setRetornoLogo({ tipo: 'erro', texto: t.logoErros[conferido.erro] });
        return;
      }
      await enviarLogo(academiaId, caminhoDoLogo(academiaId, conferido.tipo, Date.now()), bytes, conferido.mime);
      await carregar();
      setRetornoLogo({ tipo: 'sucesso', texto: t.logoEnviado });
    } catch (e) {
      setRetornoLogo({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function tirarLogo() {
    if (!academiaId) return;
    setRetornoLogo(null);
    setOcupado('remover');
    try {
      await removerLogo(academiaId);
      await carregar();
      setRetornoLogo({ tipo: 'sucesso', texto: t.logoRemovido });
    } catch (e) {
      setRetornoLogo({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function gravarCor(padrao: boolean) {
    if (!academiaId) return;
    setRetornoCor(null);
    const conferida = padrao ? null : validarCor(cor);
    if (conferida && !conferida.valida) return;
    setOcupado(padrao ? 'padrao' : 'cor');
    try {
      await salvarCor(academiaId, conferida ? conferida.cor : null);
      if (padrao) setCor('');
      await carregar();
      setRetornoCor({ tipo: 'sucesso', texto: padrao ? t.corPadraoSalva : t.corSalva });
    } catch (e) {
      setRetornoCor({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  if (!marca && !retornoLogo) return <Carregando texto={textos.app.carregando} />;

  // Retorno ao vivo do contraste enquanto a cor é digitada.
  const lida = lerCor(cor);
  const conferida = cor.trim() ? validarCor(cor) : null;
  const corDoExemplo = (conferida?.valida ? conferida.cor : null) ?? marca?.cor ?? COR_PADRAO_DO_LAUDO;
  const razao = lida ? contrasteParaExibir(contraste(lida, BRANCO)) : '';

  return (
    <Tela titulo={t.marca}>
      <Paragrafo secundario>{t.marcaExplicacao}</Paragrafo>

      {/* Prévia: o laudo é sempre em fundo branco, mesmo no modo escuro. */}
      <View style={[estilos.previa, { borderColor: paleta.borda }]}>
        {previa?.tipo === 'png' ? (
          <Image source={{ uri: previa.uri }} style={estilos.logo} resizeMode="contain" accessibilityLabel={t.logo} />
        ) : previa?.tipo === 'svg' ? (
          <View style={estilos.logo} accessible accessibilityLabel={t.logo}>
            <SvgXml xml={previa.xml} width="100%" height="100%" />
          </View>
        ) : (
          <Text style={estilos.semLogo}>{t.semLogo}</Text>
        )}
        <Text style={[estilos.titulo, { color: corDoExemplo }]}>{t.exemploTitulo}</Text>
        <View style={[estilos.faixa, { backgroundColor: corDoExemplo }]} />
      </View>

      <Paragrafo>{t.logo}</Paragrafo>
      <Botao titulo={marca?.logoPath ? t.trocarLogo : t.escolherLogo} ocupado={ocupado === 'logo'} onPress={escolherLogo} />
      {marca?.logoPath ? (
        <Botao variante="secundario" titulo={t.removerLogo} ocupado={ocupado === 'remover'} onPress={tirarLogo} />
      ) : null}
      {retornoLogo ? <Aviso tipo={retornoLogo.tipo}>{retornoLogo.texto}</Aviso> : null}

      <Campo
        rotulo={t.cor}
        value={cor}
        onChangeText={setCor}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        placeholder={COR_PADRAO_DO_LAUDO}
      />
      <Paragrafo secundario>{t.corExplicacao}</Paragrafo>
      {conferida ? (
        conferida.valida ? (
          <Aviso tipo="sucesso">{t.contrasteOk.replace('{razao}', razao)}</Aviso>
        ) : conferida.erro === 'contrasteBaixo' ? (
          <Aviso tipo="erro">{t.contrasteBaixo.replace('{razao}', razao)}</Aviso>
        ) : (
          <Aviso tipo="erro">{t.corInvalida}</Aviso>
        )
      ) : null}
      <Botao titulo={t.salvarCor} desativado={!conferida?.valida} ocupado={ocupado === 'cor'} onPress={() => gravarCor(false)} />
      {marca?.cor ? (
        <Botao variante="secundario" titulo={t.usarCorPadrao} ocupado={ocupado === 'padrao'} onPress={() => gravarCor(true)} />
      ) : null}
      {retornoCor ? <Aviso tipo={retornoCor.tipo}>{retornoCor.texto}</Aviso> : null}

      <Botao titulo={t.voltarPainel} variante="secundario" onPress={() => router.replace('/admin')} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  previa: { backgroundColor: '#FFFFFF', borderWidth: 1, borderRadius: 10, padding: 16, gap: 12 },
  logo: { width: 180, height: 72 },
  semLogo: { color: '#555555', fontSize: 14 },
  titulo: { fontSize: 18, fontWeight: '700' },
  faixa: { height: 6, borderRadius: 3 },
});
