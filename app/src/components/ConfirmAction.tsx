import type { ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";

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
    return <Button className={className} onClick={onConfirm}>{children}</Button>;
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger className={className}>{children}</AlertDialogTrigger>
      <AlertDialogBackdrop className="confirm-overlay" />
      <AlertDialogContent className="confirm-dialog">
        <AlertDialogTitle className="confirm-title">{title}</AlertDialogTitle>
        <AlertDialogDescription className="confirm-description">{description}</AlertDialogDescription>
        <div className="confirm-actions">
          <AlertDialogClose className="secondary-action">Отмена</AlertDialogClose>
          <AlertDialogClose className="secondary-action confirm-danger" value="confirm" action={onConfirm} data-agent-confirm={description} data-variant="destructive">{confirmLabel}</AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
