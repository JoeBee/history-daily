export interface ErrorLogDetails {
  message?: string;
  stack?: string;
  name?: string;
}

export interface ErrorLog {
  id?: string;
  timestamp: string;
  context: string;
  error: ErrorLogDetails | string;
  environment: string;
  userAgent: string;
  [key: string]: unknown;
}
