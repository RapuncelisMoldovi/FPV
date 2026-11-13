import type { ReactNode } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";

interface ConfirmActionProps {
  /** Without it the action runs straight away; with it the user confirms first. */
  needsConfirmation: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  className: string;
  children: ReactNode;
}

export function ConfirmAction({ needsConfirmation, title, description, confirmLabel, onConfirm, className, children }: ConfirmActionProps) {
  if (!needsConfirmation) {
    return <button type="button" className={className} onClick={onConfirm}>{children}</button>;
  }

  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>
        <button type="button" className={className}>{children}</button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="confirm-overlay" />
        <AlertDialog.Content className="confirm-dialog">
          <AlertDialog.Title className="confirm-title">{title}</AlertDialog.Title>
          <AlertDialog.Description className="confirm-description">{description}</AlertDialog.Description>
          <div className="confirm-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="secondary-action">Отмена</button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button type="button" className="secondary-action confirm-danger" onClick={onConfirm}>{confirmLabel}</button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
