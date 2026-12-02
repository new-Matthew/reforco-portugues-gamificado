import { useState } from "react";
import { GUIDE_ERROR } from "../content/guide";
import { TUTORIAL_STEPS } from "../content/tutorialSteps";
import { PixelButton } from "../ui/pixel/PixelButton";
import { PixelPanel } from "../ui/pixel/PixelPanel";
import { RoleSwitcher, type AppRole } from "../ui/pixel/RoleSwitcher";
import { ArcadeGameModal } from "../ui/arcade/ArcadeGameModal";
import { BonusGameModal } from "../ui/bonus/BonusGameModal";
import { LessonScreen } from "../ui/screens/LessonScreen";
import { MapScreen } from "../ui/screens/MapScreen";
import { ResultModal } from "../ui/screens/ResultModal";
import { TeacherDashboard } from "../ui/screens/TeacherDashboard";
import { playSoundEffect } from "../ui/sound/soundManager";
import { TutorialDialog } from "../ui/tutorial/TutorialDialog";
import { useGame } from "./useGame";

export function App() {
  const { snapshot, controller } = useGame();
  const [role, setRole] = useState<AppRole>("student");

  if (snapshot.status === "loading") {
    return (
      <main className="app">
        <div className="loading-screen">
          <p className="eyebrow">Carregando trilha…</p>
        </div>
      </main>
    );
  }

  if (snapshot.status === "error") {
    return (
      <main className="app">
        <PixelPanel className="error-panel">
          <h1>Oxente!</h1>
          <p>{snapshot.error ?? GUIDE_ERROR}</p>
          <PixelButton onClick={() => window.location.reload()}>Recarregar</PixelButton>
        </PixelPanel>
      </main>
    );
  }

  const session = snapshot.session;
  const currentNode = session
    ? snapshot.nodes.find((node) => node.id === session.nodeId)
    : undefined;
  const tutorialStep =
    TUTORIAL_STEPS[snapshot.tutorial.currentStepIndex] ?? TUTORIAL_STEPS[0];

  return (
    <main className="app">
      <RoleSwitcher role={role} onChange={(next) => setRole(next)} />

      {role === "teacher" ? (
        <TeacherDashboard
          courses={snapshot.courses}
          activeCourseId={snapshot.activeCourseId}
          nodes={snapshot.nodes}
          onSelectCourse={(courseId) => controller.selectCourse(courseId)}
          onCreateCourse={(draft) => controller.createCourse(draft)}
          onPublishLesson={(draft) => controller.publishLesson(draft)}
        />
      ) : snapshot.screen === "lesson" && snapshot.currentQuestion && session ? (
        <LessonScreen
          nodeTitle={currentNode?.title ?? "Lição"}
          question={snapshot.currentQuestion}
          questionNumber={session.currentIndex + 1}
          totalQuestions={session.questionIds.length}
          lives={snapshot.player.lives}
          maxLives={snapshot.maxLives}
          hintXpPenalty={snapshot.hintXpPenalty}
          feedback={snapshot.feedback}
          onAnswer={(answer) => controller.answer(answer)}
          onUseHint={() => controller.useHint()}
          onNext={() => controller.advance()}
          onExit={() => controller.backToMap()}
          onRestartLesson={() => controller.restartLesson()}
        />
      ) : (
        <MapScreen
          courses={snapshot.courses}
          activeCourseId={snapshot.activeCourseId}
          nodes={snapshot.nodes}
          player={snapshot.player}
          levelInfo={snapshot.levelInfo}
          maxLives={snapshot.maxLives}
          shopItems={snapshot.shopItems}
          equippedAvatarSpriteId={snapshot.equippedAvatar?.spriteId}
          equippedHatSpriteId={snapshot.equippedHat?.spriteId}
          equippedHeldSpriteId={snapshot.equippedHeld?.spriteId}
          unlockedNodeIds={snapshot.unlockedNodeIds}
          roomItemIds={snapshot.player.roomItemIds}
          onSelectCourse={(courseId) => controller.selectCourse(courseId)}
          onOpenNode={(nodeId) => controller.startNode(nodeId)}
          onPlayBonus={(courseId) => controller.openBonus(courseId)}
          onPlayArcade={(courseId) => controller.openArcade(courseId)}
          onPurchaseItem={(itemId) => controller.purchaseItem(itemId)}
          onEquipItem={(itemId) => controller.equipItem(itemId)}
          onUnequipItem={(category) => controller.unequipItem(category)}
          onToggleRoomItem={(itemId) => controller.toggleRoomItem(itemId)}
          onHelp={() => controller.reopenTutorial()}
          onReset={() => {
            if (window.confirm("Apagar todo o progresso?")) {
              controller.resetProgress();
            }
          }}
        />
      )}

      {role === "student" &&
      snapshot.screen === "map" &&
      snapshot.tutorial.isTutorialOpen &&
      tutorialStep ? (
        <TutorialDialog
          step={tutorialStep}
          stepIndex={snapshot.tutorial.currentStepIndex}
          totalSteps={TUTORIAL_STEPS.length}
          onAdvance={() => controller.advanceTutorial()}
          onSkip={() => controller.skipTutorial()}
        />
      ) : null}

      {role === "student" && snapshot.outcome ? (
        <ResultModal
          outcome={snapshot.outcome}
          nextPhaseTitle={snapshot.nextNode?.title ?? null}
          onNextPhase={() => controller.startNextPhase()}
          onBackToMap={() => controller.backToMap()}
          onRetry={() => controller.retry()}
        />
      ) : null}

      {role === "student" && snapshot.bonus ? (
        <BonusGameModal
          courseId={snapshot.bonus.courseId}
          question={snapshot.bonus.question}
          rewardEligible={snapshot.bonus.rewardEligible}
          onFinish={(summary) => controller.finishBonus(summary)}
        />
      ) : null}

      {role === "student" && snapshot.arcade ? (
        <ArcadeGameModal
          content={snapshot.arcade.content}
          rewardEligible={snapshot.arcade.rewardEligible}
          onFinish={(summary) => controller.finishArcade(summary)}
        />
      ) : null}

      {snapshot.error ? (
        <div className="error-toast" role="alert">
          <span>{snapshot.error}</span>
          <button
            type="button"
            onClick={() => {
              playSoundEffect("click");
              controller.dismissError();
            }}
          >
            ×
          </button>
        </div>
      ) : null}
    </main>
  );
}
