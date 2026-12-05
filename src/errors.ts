const MAX_ERROR_LENGTH = 500;

export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.trim() : "";
  const text = message || "The request to the sandbox failed.";
  if (text.length <= MAX_ERROR_LENGTH) return text;
  return `${text.slice(0, MAX_ERROR_LENGTH)}...`;
}
