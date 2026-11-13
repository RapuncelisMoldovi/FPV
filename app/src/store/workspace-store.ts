import { create } from "zustand";
import type { MistakeType } from "../../../features/free-assembly/mistakes.js";

export type Workspace = "free" | "quiz";

interface WorkspaceStore {
  workspace: Workspace;
  /** Topics the quiz is narrowed to; null shows every question. */
  quizTopics: MistakeType[] | null;
  showWorkspace: (workspace: Workspace) => void;
  /** Opens the quiz on the given topics, e.g. the mistakes of a finished build. */
  openQuiz: (topics: MistakeType[] | null) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>()((set, get) => ({
  workspace: "free",
  quizTopics: null,
  showWorkspace: (workspace) => { if (get().workspace !== workspace) set({ workspace }); },
  openQuiz: (topics) => set({ workspace: "quiz", quizTopics: topics && topics.length > 0 ? topics : null }),
}));
