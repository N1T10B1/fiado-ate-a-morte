/**
 * Falas dos mortos no guichê e da primeira noite guiada, em pt-BR e inglês.
 * Ficam fora de strings.ts por serem muitas e por mudarem por cliente; a língua vem de getLang().
 * Interpolação: `{nome}` é trocado pelo valor em `vars`.
 */
import { getLang, type Lang } from './strings';

export const CUSTOMER_IDS = ['widow', 'gravedigger', 'drowned', 'noble', 'monk', 'gambler'] as const;
export type CustomerId = (typeof CUSTOMER_IDS)[number];

/** Situações em que o cliente fala. Cada uma tem 1+ variações; o índice é escolhido pela noite. */
export type LineKey =
  | 'greet'
  | 'greetLast'
  | 'watch'
  | 'paidBig'
  | 'paid'
  | 'paidTight'
  | 'unpaid'
  | 'curseUp'
  | 'curseDoom'
  | 'destroy'
  | 'omen'
  | 'reward'
  | 'won'
  | 'idle';

interface CustomerText {
  readonly name: string;
  readonly lines: Partial<Record<LineKey, readonly string[]>>;
}

/** Falas genéricas, usadas quando o cliente não tem uma própria para a situação. */
type Generic = Record<LineKey, readonly string[]>;

const GENERIC: Record<Lang, Generic> = {
  pt: {
    greet: ['Boa noite. Vim cobrar {n} óbolos quando o sino tocar.', 'São {n} óbolos hoje. Arrume a sua bancada, eu espero.'],
    greetLast: ['Última noite. São {n} óbolos, e o proprietário vai conferir tudo.'],
    watch: ['Vamos ver o que essa loja rende…', 'Toque, toque. Estou contando.'],
    paidBig: ['Sobrou bastante! O senhor sabe o que faz.', 'Que noite! Até um morto se anima.'],
    paid: ['Conta fechada. Carimbado.', 'Tudo certo. Até amanhã.'],
    paidTight: ['Por um fio de cabelo… mas pagou.', 'Ufa. Contei duas vezes.'],
    unpaid: ['Faltou. E fiado não pago, a loja cobra.', 'Isso não fecha. O proprietário vai saber.'],
    curseUp: ['Está sentindo esse frio? A maldição subiu.', 'As gavetas estão rangendo… cuidado com a maldição.'],
    curseDoom: ['A maldição chegou ao fim. A loja leva a sua alma.'],
    destroy: ['Ouviu isso? Alguma coisa se quebrou na bancada.'],
    omen: ['Psiu… antes de eu ir, tenho uma proposta.', 'Ouvi um boato no cemitério. Quer saber?'],
    reward: ['O proprietário mandou um presente. Escolha um.', 'Pague o fiado, ganhe um mimo. Escolha.'],
    won: ['Todas as dívidas pagas. Os mortos falarão bem desta loja.'],
    idle: ['Estou esperando…'],
  },
  en: {
    greet: ["Evening. I'm here for {n} obols when the bell rings.", "{n} obols tonight. Set your bench, I'll wait."],
    greetLast: ['Last night. {n} obols, and the owner will audit everything.'],
    watch: ["Let's see what this shop is worth…", "Ring away. I'm counting."],
    paidBig: ['Plenty left over! You know your trade.', 'What a night! Even a corpse cheers up.'],
    paid: ['Account settled. Stamped.', 'All square. Until tomorrow.'],
    paidTight: ['By a hair… but paid.', 'Phew. I counted twice.'],
    unpaid: ['Short. And unpaid credit, the shop collects.', "That doesn't add up. The owner will hear of it."],
    curseUp: ['Feel that chill? The curse went up.', 'The drawers are creaking… mind the curse.'],
    curseDoom: ['The curse is full. The shop takes your soul.'],
    destroy: ['Hear that? Something broke on the bench.'],
    omen: ['Psst… before I go, I have an offer.', 'I heard a rumour in the graveyard. Want it?'],
    reward: ['The owner sent a gift. Pick one.', 'Pay your credit, get a treat. Choose.'],
    won: ['Every debt paid. The dead will speak well of this shop.'],
    idle: ["I'm waiting…"],
  },
};

const CUSTOMERS: Record<Lang, Record<CustomerId, CustomerText>> = {
  pt: {
    widow: {
      name: 'Dona Ofélia, a viúva',
      lines: {
        greet: ['Boa noite, querido. Meu falecido deixou um fiado de {n} óbolos. Vim buscar.'],
        paid: ['Que gentileza. Meu marido nunca pagou nada em dia.'],
        unpaid: ['Ah, querido… nem o meu marido era tão caloteiro.'],
      },
    },
    gravedigger: {
      name: 'Bento, o coveiro',
      lines: {
        greet: ['Cavei o dia inteiro. Quero os meus {n} óbolos.', 'Terra nas unhas e {n} óbolos na conta. Vamos?'],
        paidBig: ['Isso paga pá nova e ainda sobra!'],
        unpaid: ['Tenho uma cova vaga. Do seu tamanho.'],
      },
    },
    drowned: {
      name: 'Jonas, o afogado',
      lines: {
        greet: ['Desculpe a poça. São {n} óbolos, glub.', 'O mar levou tudo, menos o fiado: {n} óbolos.'],
        paid: ['Glub! Agradecido.'],
        unpaid: ['Vou afundar a sua loja junto comigo.'],
      },
    },
    noble: {
      name: 'Barão de Cinzas',
      lines: {
        greet: ['Um barão não espera. {n} óbolos, plebeu.', 'Mesmo morto, mantenho o padrão: {n} óbolos.'],
        paidTight: ['Contado moeda por moeda? Que coisa vulgar.'],
        unpaid: ['Inaceitável. Mandarei prender a sua alma.'],
      },
    },
    monk: {
      name: 'Frei Calado',
      lines: {
        greet: ['… (ele aponta para o recibo: {n} óbolos)', 'Paz. São {n} óbolos, irmão.'],
        curseUp: ['Reze, irmão. Essa maldição cheira mal.'],
        paid: ['Amém.'],
      },
    },
    gambler: {
      name: 'Zé das Fichas',
      lines: {
        greet: ['Aposto que você não junta {n} óbolos. Topa?', 'Dobro ou nada? Brincadeira. São {n} óbolos.'],
        paidBig: ['Ganhou a mão! Quem te ensinou a jogar?'],
        paidTight: ['Na última carta! Gostei de ver.'],
        unpaid: ['Perdeu, parceiro. A casa sempre ganha.'],
      },
    },
  },
  en: {
    widow: {
      name: 'Ophelia, the widow',
      lines: {
        greet: ['Good evening, dear. My late husband left a {n}-obol tab. I came for it.'],
        paid: ['How kind. My husband never paid anything on time.'],
        unpaid: ['Oh, dear… not even my husband was such a deadbeat.'],
      },
    },
    gravedigger: {
      name: 'Bento, the gravedigger',
      lines: {
        greet: ['Dug all day. I want my {n} obols.', 'Dirt under my nails and {n} obols on the tab. Shall we?'],
        paidBig: ['That buys a new shovel with change to spare!'],
        unpaid: ["I've got an open grave. Your size."],
      },
    },
    drowned: {
      name: 'Jonah, the drowned',
      lines: {
        greet: ['Sorry about the puddle. {n} obols, glub.', 'The sea took everything but the tab: {n} obols.'],
        paid: ['Glub! Much obliged.'],
        unpaid: ["I'll sink your shop along with me."],
      },
    },
    noble: {
      name: 'Baron of Ashes',
      lines: {
        greet: ['A baron does not wait. {n} obols, commoner.', 'Even dead I keep standards: {n} obols.'],
        paidTight: ['Counted coin by coin? How vulgar.'],
        unpaid: ['Unacceptable. I shall have your soul arrested.'],
      },
    },
    monk: {
      name: 'Brother Silence',
      lines: {
        greet: ['… (he points at the receipt: {n} obols)', 'Peace. {n} obols, brother.'],
        curseUp: ['Pray, brother. That curse smells foul.'],
        paid: ['Amen.'],
      },
    },
    gambler: {
      name: 'Joe Chips',
      lines: {
        greet: ["Bet you can't scrape {n} obols. Deal?", 'Double or nothing? Kidding. {n} obols.'],
        paidBig: ['You won the hand! Who taught you to play?'],
        paidTight: ['On the last card! Nice.'],
        unpaid: ['You lose, partner. The house always wins.'],
      },
    },
  },
};

function fill(s: string, vars?: Readonly<Record<string, string | number>>): string {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

export function customerName(id: CustomerId): string {
  return CUSTOMERS[getLang()][id].name;
}

/** Fala do cliente para a situação; `pick` escolhe a variação de forma determinística. */
export function customerLine(id: CustomerId, key: LineKey, pick = 0, vars?: Readonly<Record<string, string | number>>): string {
  const own = CUSTOMERS[getLang()][id].lines[key];
  const pool = own && own.length ? own : GENERIC[getLang()][key];
  return fill(pool[Math.abs(pick) % pool.length] ?? '', vars);
}

/** Hash FNV-1a de texto: só cosmético (qual morto aparece), nunca toca o PRNG do jogo. */
export function hashText(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Qual morto vem cobrar nesta noite. A primeira noite é sempre da viúva (ela guia o tutorial);
 * as outras saem da seed, sem repetir o cliente da noite anterior.
 */
export function customerFor(seedText: string, night: number): CustomerId {
  if (night <= 1) return 'widow';
  const n = CUSTOMER_IDS.length;
  const pickAt = (k: number) => (k <= 1 ? 0 : hashText(`${seedText}#${k}`) % n);
  let cur = pickAt(night);
  if (cur === pickAt(night - 1)) cur = (cur + 1) % n;
  return CUSTOMER_IDS[cur] as CustomerId;
}

// ---------------------------------------------------------------------------
// Primeira noite guiada
// ---------------------------------------------------------------------------
export type TutKey =
  | 'hello'
  | 'candle'
  | 'candleMoved'
  | 'bell'
  | 'watchGood'
  | 'watchBad'
  | 'paid'
  | 'unpaid'
  | 'gift'
  | 'shop'
  | 'reach'
  | 'bye'
  | 'next'
  | 'skip'
  | 'firstOmen'
  | 'firstCurse'
  | 'firstDestroy'
  | 'firstLast'
  | 'gotIt';

const TUT: Record<Lang, Record<TutKey, string>> = {
  pt: {
    hello: 'Boa noite, lojista. Os mortos penhoram relíquias aqui e pagam o fiado. Hoje eu vim cobrar {n} óbolos, está anotado no recibo.',
    candle: 'Quando o sino toca, a vela acende sozinha e acorda quem estiver encostado nela. Arraste a vela para junto do crânio.',
    candleMoved: 'Isso, encostadinha.',
    bell: 'Agora toque o sino e veja a loja trabalhar.',
    watchGood: 'Olhe: a vela acorda o crânio, e o crânio paga.',
    watchBad: 'Hm, a vela não encostou em ninguém. Veja o que acontece…',
    paid: 'Fiado pago! É assim toda noite: a dívida cresce, e a sua bancada precisa crescer junto.',
    unpaid: 'Não deu desta vez. Na próxima, encoste as relíquias certas antes do sino.',
    gift: 'O proprietário deixa um presente quando você paga. Escolha um.',
    shop: 'Daqui em diante é com você. Os penhores ficam à direita: compre com os seus óbolos e arraste para a bancada.',
    reach: 'Dica: toque numa relíquia para ver quem ela acorda. Boa noite, e não se endivide.',
    bye: 'Boa noite, e não se endivide.',
    next: 'Continuar',
    skip: 'Pular',
    firstOmen: 'Presságio: às vezes um morto oferece um acordo entre as noites. Leia com calma: aceitar ou recusar é escolha sua.',
    firstCurse: 'A maldição subiu. Algumas relíquias pagam bem mas amaldiçoam; se chegar a 100, você perde a partida.',
    firstDestroy: 'Algumas relíquias destroem ou devoram as vizinhas. Isso pode valer a pena, mas some da bancada.',
    firstLast: 'Última noite! Pague esta e o contrato está cumprido.',
    gotIt: 'Entendi',
  },
  en: {
    hello: "Good evening, shopkeeper. The dead pawn relics here and pay their tab. Tonight I'm collecting {n} obols, it's on the receipt.",
    candle: 'When the bell rings, the candle lights by itself and wakes whatever touches it. Drag the candle next to the skull.',
    candleMoved: 'That\'s it, right up against it.',
    bell: 'Now ring the bell and watch the shop work.',
    watchGood: 'Look: the candle wakes the skull, and the skull pays.',
    watchBad: "Hm, the candle isn't touching anything. Let's see…",
    paid: 'Tab paid! It goes like this every night: the debt grows, and your bench must grow with it.',
    unpaid: 'Not this time. Next time, put the right relics together before the bell.',
    gift: 'The owner leaves a gift when you pay. Pick one.',
    shop: "From here on it's up to you. Pawned goods are on the right: buy with your obols and drag them to the bench.",
    reach: "Tip: tap a relic to see what it wakes. Good night, and don't fall into debt.",
    bye: "Good night, and don't fall into debt.",
    next: 'Continue',
    skip: 'Skip',
    firstOmen: 'Omen: sometimes a corpse offers a deal between nights. Read it carefully: accepting or refusing is your call.',
    firstCurse: 'The curse went up. Some relics pay well but curse you; if it reaches 100, you lose the run.',
    firstDestroy: 'Some relics destroy or devour their neighbours. It may pay off, but they leave the bench.',
    firstLast: 'Last night! Pay this one and the contract is done.',
    gotIt: 'Got it',
  },
};

export function tutLine(key: TutKey, vars?: Readonly<Record<string, string | number>>): string {
  return fill(TUT[getLang()][key], vars);
}
