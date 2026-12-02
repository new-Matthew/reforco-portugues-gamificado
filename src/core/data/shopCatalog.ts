import type { ShopItem } from "../entities/shop";

export const DEFAULT_SHOP_CATALOG: readonly ShopItem[] = [
  {
    id: "hat-wizard",
    name: "Chapéu de Mago",
    description: "Um chapéu estrelado para quem domina as palavras.",
    price: 30,
    category: "hat",
    spriteId: "hat-wizard",
  },
  {
    id: "hat-crown",
    name: "Coroa Real",
    description: "Para o monarca da gramática.",
    price: 60,
    category: "hat",
    spriteId: "hat-crown",
  },
  {
    id: "hat-knight",
    name: "Capacete de Cavaleiro",
    description: "Proteção de aço contra erros de sintaxe.",
    price: 45,
    category: "hat",
    spriteId: "hat-knight",
  },
  {
    id: "hat-glasses",
    name: "Óculos Arcanos",
    description: "Enxerga concordâncias invisíveis.",
    price: 20,
    category: "hat",
    spriteId: "hat-glasses",
  },
  {
    id: "avatar-mage",
    name: "Avatar Mago",
    description: "Um estudioso das runas e dos verbos.",
    price: 80,
    category: "avatar",
    spriteId: "avatar-mage",
  },
  {
    id: "avatar-knight",
    name: "Avatar Cavaleiro",
    description: "Armadura reluzente para grandes batalhas.",
    price: 100,
    category: "avatar",
    spriteId: "avatar-knight",
  },
  {
    id: "avatar-ranger",
    name: "Avatar Arqueira",
    description: "Rápida como uma oração bem construída.",
    price: 70,
    category: "avatar",
    spriteId: "avatar-ranger",
  },
  {
    id: "borocoxinha",
    name: "Borocoxinha",
    description:
      "O grimório do Borocoxinha vai te acompanhar nas fases. Anota com calma e não fica borocoxô, que a gente desenrola junto!",
    price: 300,
    category: "grimorio",
    spriteId: "borocoxinha",
  },
  {
    id: "avatar-borocoxinha",
    name: "Avatar Borocoxinha",
    description:
      "A coxinha borocoxô do grimório, com aquela boca vermelha triste, pronta pra estudar contigo e animar a trilha.",
    price: 0,
    category: "avatar",
    spriteId: "avatar-borocoxinha",
  },
  {
    id: "cadeira-balanco",
    name: "Cadeira de Balanço de Vime",
    description:
      "Um cantinho de descanso pra ler com calma depois da lição, sem aperreio.",
    price: 350,
    category: "quarto",
    spriteId: "cadeira-balanco",
  },
  {
    id: "ventilador",
    name: "Ventilador Pixelado",
    description:
      "Com adesivos coloridos e uma brisa boa pra espantar o calor do estudo.",
    price: 400,
    category: "quarto",
    spriteId: "ventilador",
  },
  {
    id: "garrafinha",
    name: "Garrafinha de Super-heroína",
    description:
      "Água na mão pra não perder o pique entre uma fase e outra da trilha.",
    price: 450,
    category: "quarto",
    spriteId: "garrafinha",
  },
  {
    id: "arvore",
    name: "Árvore de Natal Decorada",
    description:
      "Uma árvore de Natal toda enfeitada pra deixar teu quartinho no clima de festa, com estrela no topo e tudo.",
    price: 600,
    category: "quarto",
    spriteId: "arvore",
  },
  {
    id: "banco",
    name: "Banco Dobrável Amarelo",
    description:
      "Um banco amarelo dobrável pra tu sentar e descansar a perna entre uma lição e outra, sem ocupar espaço.",
    price: 250,
    category: "quarto",
    spriteId: "banco",
  },
];
