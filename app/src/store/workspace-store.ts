import { create } from "zustand";
import type { MistakeType } from "../../../features/free-assembly/mistakes.js";
import type { StackId } from "../config/flight-stacks";

export type Workspace = "free" | "quiz";

interface WorkspaceStore {
  workspace: Workspace;
  /** Topics the quiz is narrowed to; null shows every question. */
  quizTopics: MistakeType[] | null;
  /** Independent from the assembly stack so studying another board cannot reset the build. */
  quizStackId: StackId | null;
  setQuizStackId: (stackId: StackId) => void;
  showWorkspace: (workspace: Workspace) => void;
  /** Opens the quiz on the given topics, e.g. the mistakes of a finished build. */
  openQuiz: (topics: MistakeType[] | null) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>()((set, get) => ({
  workspace: "free",
  quizTopics: null,
  quizStackId: null,
  setQuizStackId: (quizStackId) => set({ quizStackId }),
  showWorkspace: (workspace) => { if (get().workspace !== workspace) set({ workspace }); },
  openQuiz: (topics) => set({ workspace: "quiz", quizTopics: topics && topics.length > 0 ? topics : null, quizStackId: null }),
}));
