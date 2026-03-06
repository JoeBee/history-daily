export interface ErrorLog {
  id?: string;
  timestamp: string;
  context: string;
  error: {
    message?: string;
    stack?: string;
    name?: string;
  };
  environment: string;
  userAgent: string;
  [key: string]: unknown;
}
