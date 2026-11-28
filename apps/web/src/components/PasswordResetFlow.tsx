import React from "react";
import { PasswordResetConfirmScreen, PasswordResetRequestScreen } from "@blurt/ui";

export type PasswordResetFlowProps = {
  mode: "request" | "confirm";
  email: string;
  code: string;
  password: string;
  error: string | null;
  onEmailChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRequestSubmit: () => void;
  onConfirmSubmit: () => void;
  onBack: () => void;
};

export function PasswordResetFlow({
  mode,
  email,
  code,
  password,
  error,
  onEmailChange,
  onCodeChange,
  onPasswordChange,
  onRequestSubmit,
  onConfirmSubmit,
  onBack,
}: PasswordResetFlowProps) {
  if (mode === "request") {
    return (
      <PasswordResetRequestScreen
        email={email}
        onEmailChange={onEmailChange}
        onSubmit={onRequestSubmit}
        onBack={onBack}
        error={error ?? undefined}
      />
    );
  }
  return (
    <PasswordResetConfirmScreen
      code={code}
      onCodeChange={onCodeChange}
      password={password}
      onPasswordChange={onPasswordChange}
      onSubmit={onConfirmSubmit}
      onBack={onBack}
      error={error ?? undefined}
    />
  );
}
