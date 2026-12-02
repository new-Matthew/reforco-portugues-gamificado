import { describe, expect, it } from "vitest";
import quintoAno from "../src/content/packs/portugues/5ano.json";
import { PUNCTUATION_ARCADE } from "../src/content/arcade/punctuationArcade";
import { selectLightningQuestion } from "../src/core/services/BonusGame";
import { validateContentPacks } from "../src/content/schema/validateContent";
import type { Course, Question } from "../src/core/entities/content";

function loadFiveAno(): Course {
  const result = validateContentPacks([quintoAno]);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.issues, null, 2));
  }
  const course = result.catalog.courses.find(
    (entry) => entry.id === "portugues-5ano",
  );
  if (!course) throw new Error("Curso do 5º ano não encontrado.");
  return course;
}

function allQuestions(course: Course): Question[] {
  return course.nodes.flatMap((node) => [...node.lesson.questions]);
}

describe("Alinhamento do 5º ano às perguntas reformuladas", () => {
  it("mantém a trilha com as perguntas reformuladas, sem textos antigos", () => {
    const course = loadFiveAno();
    const prompts = allQuestions(course).map((question) => question.prompt);
    const corpus = prompts.join("\n");

    expect(course.nodes).toHaveLength(10);
    expect(prompts).toHaveLength(50);

    expect(corpus).toContain("Os moradores da vila plantaram árvores");
    expect(corpus).toContain(
      "As bonitas flores do jardim perfumaram a casa",
    );

    expect(corpus).not.toContain("projetor");
    expect(corpus).not.toContain("Aquele jovem cientista cearense");
    expect(corpus).not.toContain("As doces melodias da flauta");
    expect(corpus.toLowerCase()).not.toContain("visse");
    expect(corpus.toLowerCase()).not.toContain("macho");
  });

  it("faz o arcade referenciar apenas perguntas reformuladas existentes", () => {
    const course = loadFiveAno();
    const questionIds = new Set(
      allQuestions(course).map((question) => question.id),
    );

    const referenced = PUNCTUATION_ARCADE.reformulatedQuestionIds ?? [];
    expect(referenced.length).toBeGreaterThan(0);

    for (const questionId of referenced) {
      expect(questionIds.has(questionId), questionId).toBe(true);
    }

    const usedByPhrases = new Set<string>();
    for (const phrase of PUNCTUATION_ARCADE.phrases) {
      expect(phrase.sourceQuestionId, phrase.id).toBeDefined();
      expect(
        questionIds.has(phrase.sourceQuestionId!),
        phrase.id,
      ).toBe(true);
      usedByPhrases.add(phrase.sourceQuestionId!);
    }

    expect(new Set(referenced)).toEqual(usedByPhrases);
  });

  it("reaproveita frases reformuladas diretamente na pista do arcade", () => {
    const syntaxPhrase = PUNCTUATION_ARCADE.phrases.find(
      (phrase) => phrase.sourceQuestionId === "p5-sint-f1-q1",
    );
    expect(syntaxPhrase?.sentence.replace("___", "")).toBe(
      "Os moradores da vila plantaram árvores",
    );

    const semicolonPhrase = PUNCTUATION_ARCADE.phrases.find(
      (phrase) => phrase.sourceQuestionId === "p5-ort-f1-q3",
    );
    expect(semicolonPhrase?.sentence).toBe(
      "A lanterna estava cheia___ o galho da árvore caiu no chão.",
    );
    expect(
      semicolonPhrase?.options.find(
        (option) => option.id === semicolonPhrase.correctOptionId,
      )?.label,
    ).toBe(";");
  });

  it("usa uma pergunta reformulada do 5º ano no minigame estilo Atari", () => {
    const course = loadFiveAno();
    const question = selectLightningQuestion(course);
    expect(question).not.toBeNull();

    const source = allQuestions(course).find(
      (entry) => entry.id === question?.id,
    );
    expect(source).toBeDefined();
    expect(question?.prompt).toBe(
      source?.prompt.replace(/^\[[^\]]+\]\s*/, ""),
    );
  });
});
