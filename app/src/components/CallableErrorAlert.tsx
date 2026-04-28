import React from "react";
import { getCallableErrorParts, showCallableTechnicalDetails } from "../callableErrors";

/** Zobrazení chyby z API nebo lokálního řetězce; v DEV / při VITE_SHOW_ERROR_DETAILS přidá Firebase kód. */
export const CallableErrorAlert = ({ error }: { error: unknown }) => {
  if (error == null || error === "") {
    return null;
  }
  const { message, firebaseCode } = getCallableErrorParts(error);
  if (!message) {
    return null;
  }
  const showCode = showCallableTechnicalDetails() && !!firebaseCode;

  return (
    <div className="call-error-alert">
      <p className="error">{message}</p>
      {showCode ? (
        <p className="hint" role="status">
          Technický kód: <code>{firebaseCode}</code>
        </p>
      ) : null}
    </div>
  );
};
