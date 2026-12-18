type Severity = 'INFO' | 'WARNING' | 'ERROR';

export function logJson(
  severity: Severity,
  event: string,
  meta?: Record<string, string | number | boolean | undefined>,
): void {
  const payload = {
    severity,
    event,
    timestamp: new Date().toISOString(),
    ...meta,
  };
  const line = JSON.stringify(payload);
  if (severity === 'ERROR') {
    console.error(line);
  } else {
    console.log(line);
  }
}
