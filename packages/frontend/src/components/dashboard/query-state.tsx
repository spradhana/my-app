interface QueryStateProps {
  isLoading: boolean;
  error?: Error;
  queryError?: string;
  loadingLabel?: string;
  className?: string;
  children: React.ReactNode;
}

export function QueryState({
  isLoading,
  error,
  queryError,
  loadingLabel = 'Wird geladen…',
  className,
  children,
}: QueryStateProps) {
  if (isLoading) {
    return (
      <div
        className={`flex min-h-40 items-center justify-center rounded-lg bg-muted/60 text-300 text-muted-foreground ${className ?? ''}`}
        role="status"
        aria-live="polite"
      >
        {loadingLabel}
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`rounded-lg border border-destructive/40 bg-destructive/5 p-400 text-300 text-destructive ${className ?? ''}`}
        role="alert"
      >
        {error.message}
      </div>
    );
  }

  if (queryError) {
    return (
      <div
        className={`rounded-lg border border-destructive/40 bg-destructive/5 p-400 text-300 text-destructive ${className ?? ''}`}
        role="alert"
      >
        {queryError}
      </div>
    );
  }

  return <>{children}</>;
}
