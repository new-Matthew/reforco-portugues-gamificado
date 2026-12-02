import quintoAno from "../packs/portugues/5ano.json";
import type { ArcadeContent } from "../../core/entities/arcade";

export const PUNCTUATION_ARCADE_COURSE_ID = "portugues-5ano";

interface FiveAnoQuestion {
  readonly id: string;
}

interface FiveAnoNode {
  readonly lesson: { readonly questions: readonly FiveAnoQuestion[] };
}

interface FiveAnoPack {
  readonly nodes: readonly FiveAnoNode[];
}

const reformulatedQuestionIds = new Set(
  (quintoAno as FiveAnoPack).nodes.flatMap((node) =>
    node.lesson.questions.map((question) => question.id),
  ),
);

/**
 * Garante que as frases do arcade apontam para perguntas que existem no pack
 * reformulado do 5º ano, em vez de repetir textos antigos da trilha.
 */
function fromReformulatedQuestion(questionId: string): string {
  if (!reformulatedQuestionIds.has(questionId)) {
    throw new Error(
      `O arcade referencia a pergunta reformulada "${questionId}", que não existe no pack do 5º ano.`,
    );
  }
  return questionId;
}

export const PUNCTUATION_ARCADE: ArcadeContent = {
  courseId: PUNCTUATION_ARCADE_COURSE_ID,
  title: "Arcade de Pontuação e Conjunções",
  subtitle: "5º ano · sinais e conectivos em ação",
  reformulatedQuestionIds: [
    fromReformulatedQuestion("p5-ort-f1-q3"),
    fromReformulatedQuestion("p5-ort-f1-q4"),
    fromReformulatedQuestion("p5-sint-f1-q1"),
    fromReformulatedQuestion("p5-sint-f1-q5"),
    fromReformulatedQuestion("p5-gen-f1-q3"),
    fromReformulatedQuestion("p5-gen-f2-q1"),
    fromReformulatedQuestion("p5-gen-f2-q3"),
    fromReformulatedQuestion("p5-gen-f2-q4"),
    fromReformulatedQuestion("p5-verb-f1-q1"),
    fromReformulatedQuestion("p5-verb-f1-q2"),
  ],
  phrases: [
    {
      id: "arc-pont-f1-q1",
      sentence: "Que susto o trovão deu___",
      options: [
        { id: "a", label: "!" },
        { id: "b", label: "?" },
        { id: "c", label: "." },
        { id: "d", label: "," },
      ],
      correctOptionId: "a",
      explanation:
        "A exclamação marca surpresa, susto ou emoção forte. Aqui o trovão assustou de verdade.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q1"),
    },
    {
      id: "arc-pont-f1-q2",
      sentence: "Você já leu o capítulo de hoje___",
      options: [
        { id: "a", label: "?" },
        { id: "b", label: "!" },
        { id: "c", label: "." },
        { id: "d", label: ":" },
      ],
      correctOptionId: "a",
      explanation:
        "A interrogação fecha uma pergunta direta: o leitor fica esperando uma resposta.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q3"),
    },
    {
      id: "arc-pont-f2-q1",
      sentence: "Preciso de três materiais___ lápis, borracha e régua.",
      options: [
        { id: "a", label: ":" },
        { id: "b", label: "," },
        { id: "c", label: ";" },
        { id: "d", label: "—" },
      ],
      correctOptionId: "a",
      explanation:
        "Os dois-pontos anunciam a lista que vem logo depois: lápis, borracha e régua.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-ort-f1-q4"),
    },
    {
      id: "arc-pont-f2-q2",
      sentence: "Mariana___ traga os cadernos de desenho agora!",
      options: [
        { id: "a", label: "," },
        { id: "b", label: ":" },
        { id: "c", label: "—" },
        { id: "d", label: ";" },
      ],
      correctOptionId: "a",
      explanation:
        "A vírgula isola o vocativo, o nome de quem está sendo chamado na frase.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f1-q3"),
    },
    {
      id: "arc-pont-f2-q3",
      sentence:
        "O ancião olhou para o horizonte e avisou___ — A tempestade chegará antes do anoitecer.",
      options: [
        { id: "a", label: ":" },
        { id: "b", label: "," },
        { id: "c", label: ";" },
        { id: "d", label: "?" },
      ],
      correctOptionId: "a",
      explanation:
        "Os dois-pontos anunciam a fala da personagem; o travessão inicia a fala na linha seguinte.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f1-q3"),
    },
    {
      id: "arc-pont-f2-q4",
      sentence: "A lanterna estava cheia___ o galho da árvore caiu no chão.",
      options: [
        { id: "a", label: ";" },
        { id: "b", label: "," },
        { id: "c", label: ":" },
        { id: "d", label: "!" },
      ],
      correctOptionId: "a",
      explanation:
        "O ponto e vírgula separa duas orações que já têm relação entre si, mantendo o ritmo da leitura.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-ort-f1-q3"),
    },
    {
      id: "arc-pont-f3-q1",
      sentence: "Não acredito que você conseguiu___",
      options: [
        { id: "a", label: "!" },
        { id: "b", label: "?" },
        { id: "c", label: "." },
        { id: "d", label: "," },
      ],
      correctOptionId: "a",
      explanation:
        "A exclamação expressa espanto e entusiasmo diante de uma conquista.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q3"),
    },
    {
      id: "arc-pont-f3-q2",
      sentence: "— Você vem comigo___ — perguntou a mãe.",
      options: [
        { id: "a", label: "?" },
        { id: "b", label: "!" },
        { id: "c", label: "." },
        { id: "d", label: ":" },
      ],
      correctOptionId: "a",
      explanation:
        "A fala é uma pergunta direta, por isso termina com ponto de interrogação.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q3"),
    },
    {
      id: "arc-pont-sint-q1",
      sentence: "Os moradores da vila plantaram árvores___",
      options: [
        { id: "a", label: "." },
        { id: "b", label: "?" },
        { id: "c", label: "!" },
        { id: "d", label: ":" },
      ],
      correctOptionId: "a",
      explanation:
        "O ponto final encerra a oração declarativa que apresenta o sujeito e o predicado.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-sint-f1-q1"),
    },
    {
      id: "arc-pont-sint-q2",
      sentence: "As bonitas flores do jardim perfumaram a casa___",
      options: [
        { id: "a", label: "." },
        { id: "b", label: "!" },
        { id: "c", label: "?" },
        { id: "d", label: ";" },
      ],
      correctOptionId: "a",
      explanation:
        "A oração termina com ponto final, fechando a declaração sobre o núcleo do sujeito.",
      relation: "pontuacao",
      sourceQuestionId: fromReformulatedQuestion("p5-sint-f1-q5"),
    },
    {
      id: "arc-conj-adicao-q1",
      sentence: "Estudei bastante___ não perdi o foco.",
      options: [
        { id: "a", label: "e" },
        { id: "b", label: "mas" },
        { id: "c", label: "porque" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "A conjunção 'e' soma duas ideias: estudar bastante e manter o foco.",
      relation: "adicao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q4"),
    },
    {
      id: "arc-conj-adicao-q2",
      sentence: "Gosto de ler___ também gosto de escrever histórias.",
      options: [
        { id: "a", label: "e" },
        { id: "b", label: "mas" },
        { id: "c", label: "porque" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "A conjunção 'e' adiciona uma ideia à outra, somando os dois gostos.",
      relation: "adicao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q4"),
    },
    {
      id: "arc-conj-oposicao-q1",
      sentence: "Queria brincar lá fora___ começou a chover.",
      options: [
        { id: "a", label: "mas" },
        { id: "b", label: "e" },
        { id: "c", label: "porque" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "'Mas' marca oposição entre a vontade de brincar e a chuva que atrapalhou.",
      relation: "oposicao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q4"),
    },
    {
      id: "arc-conj-oposicao-q2",
      sentence: "O dia estava ensolarado___ levei meu guarda-chuva.",
      options: [
        { id: "a", label: "mas" },
        { id: "b", label: "e" },
        { id: "c", label: "porque" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "'Mas' opõe o dia ensolarado à atitude inesperada de levar o guarda-chuva.",
      relation: "oposicao",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q4"),
    },
    {
      id: "arc-conj-causa-q1",
      sentence: "Fiquei em casa___ estava doente.",
      options: [
        { id: "a", label: "porque" },
        { id: "b", label: "mas" },
        { id: "c", label: "e" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "'Porque' introduz a causa: ficar em casa aconteceu por causa da doença.",
      relation: "causa",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q1"),
    },
    {
      id: "arc-conj-causa-q2",
      sentence: "Não fui à aula___ estava com febre.",
      options: [
        { id: "a", label: "porque" },
        { id: "b", label: "mas" },
        { id: "c", label: "e" },
        { id: "d", label: "quando" },
      ],
      correctOptionId: "a",
      explanation:
        "'Porque' explica a causa de não ter ido à aula: a febre.",
      relation: "causa",
      sourceQuestionId: fromReformulatedQuestion("p5-gen-f2-q1"),
    },
    {
      id: "arc-conj-tempo-q1",
      sentence: "___ o sinal tocou, todos saíram correndo.",
      options: [
        { id: "a", label: "Quando" },
        { id: "b", label: "Porque" },
        { id: "c", label: "Mas" },
        { id: "d", label: "E" },
      ],
      correctOptionId: "a",
      explanation:
        "'Quando' indica o momento em que a ação aconteceu: assim que o sinal tocou.",
      relation: "tempo",
      sourceQuestionId: fromReformulatedQuestion("p5-verb-f1-q1"),
    },
    {
      id: "arc-conj-tempo-q2",
      sentence: "___ terminou a prova, ela respirou aliviada.",
      options: [
        { id: "a", label: "Quando" },
        { id: "b", label: "Porque" },
        { id: "c", label: "Mas" },
        { id: "d", label: "E" },
      ],
      correctOptionId: "a",
      explanation:
        "'Quando' situa a ação no tempo: no momento em que a prova terminou.",
      relation: "tempo",
      sourceQuestionId: fromReformulatedQuestion("p5-verb-f1-q2"),
    },
  ],
};

const ARCADE_BY_COURSE = new Map<string, ArcadeContent>([
  [PUNCTUATION_ARCADE.courseId, PUNCTUATION_ARCADE],
]);

export function getArcadeContent(courseId: string): ArcadeContent | null {
  return ARCADE_BY_COURSE.get(courseId) ?? null;
}
