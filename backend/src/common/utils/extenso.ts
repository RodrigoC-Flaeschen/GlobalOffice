/*
 * Valor em reais por extenso, como vai em petições, recibos e termos de acordo
 * ("mil duzentos e trinta e quatro reais e cinquenta centavos"). Até trilhões.
 */
const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];
const DEZENAS = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
];
const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];
const ESCALAS: [string, string][] = [
  ['', ''],
  ['mil', 'mil'],
  ['milhão', 'milhões'],
  ['bilhão', 'bilhões'],
  ['trilhão', 'trilhões'],
];

/** 0 a 999 por extenso ("cem", "cento e um", "duzentos e trinta"). */
function ate999(n: number): string {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]);
  if (r < 20) {
    if (r) partes.push(UNIDADES[r]);
  } else {
    partes.push(
      DEZENAS[Math.floor(r / 10)] + (r % 10 ? ` e ${UNIDADES[r % 10]}` : ''),
    );
  }
  return partes.join(' e ');
}

/** Número inteiro por extenso. */
export function inteiroPorExtenso(n: number): string {
  if (n === 0) return 'zero';
  const grupos: number[] = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
  const partes: string[] = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i];
    if (!g) continue;
    const nome =
      i === 1 && g === 1
        ? 'mil'
        : `${ate999(g)}${i ? ` ${ESCALAS[i][g === 1 ? 0 : 1]}` : ''}`;
    partes.push(nome);
  }
  // "e" antes do último grupo quando ele é menor que cem ou é centena redonda.
  if (partes.length > 1) {
    const ultimo = grupos[0];
    const juntar = ultimo && (ultimo < 100 || ultimo % 100 === 0);
    const fim = partes.pop() as string;
    return juntar
      ? `${partes.join(' ')} e ${fim}`
      : `${partes.join(' ')} ${fim}`;
  }
  return partes[0];
}

/** Valor em reais por extenso. */
export function valorPorExtenso(valor: number): string {
  const centavosTotal = Math.round(Math.abs(valor) * 100);
  const reais = Math.floor(centavosTotal / 100);
  const centavos = centavosTotal % 100;
  const partes: string[] = [];
  if (reais) {
    const grandes = reais % 1_000_000 === 0; // "um milhão de reais"
    partes.push(
      `${inteiroPorExtenso(reais)}${grandes ? ' de' : ''} ${reais === 1 ? 'real' : 'reais'}`,
    );
  }
  if (centavos)
    partes.push(
      `${inteiroPorExtenso(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`,
    );
  return partes.length ? partes.join(' e ') : 'zero real';
}
