import type { WiringFeedback } from "../store/free-assembly-store";

export function InlineFeedback({ feedback, className = "wiring-feedback" }: { feedback: WiringFeedback | null; className?: string }) {
  const error = feedback?.type === "error" ? feedback.text : "";
  const success = feedback?.type === "success" ? feedback.text : "";
  return (
    <>
      <p className={error ? `${className} error` : className} role="alert" aria-atomic="true">{error}</p>
      <p className={success ? `${className} success` : className} role="status" aria-live="polite" aria-atomic="true">{success}</p>
    </>
  );
}
