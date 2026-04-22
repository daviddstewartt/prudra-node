import { describe, it, expect } from 'vitest';
import {
  PrudraError,
  PrudraAuthError,
  PrudraNotFoundError,
  PrudraValidationError,
  PrudraPaymentRequiredError,
  PrudraConflictError,
  PrudraGoneError,
  PrudraRateLimitError,
  PrudraNetworkError,
  PrudraParseError,
  PrudraNotInitialisedError,
  PrudraNotImplementedError,
} from '../src/errors.js';

const ERROR_CLASSES = [
  PrudraAuthError,
  PrudraNotFoundError,
  PrudraValidationError,
  PrudraPaymentRequiredError,
  PrudraConflictError,
  PrudraGoneError,
  PrudraRateLimitError,
  PrudraNetworkError,
  PrudraParseError,
  PrudraNotInitialisedError,
  PrudraNotImplementedError,
] as const;

describe('PrudraError hierarchy', () => {
  it('all error classes extend PrudraError', () => {
    for (const ErrorClass of ERROR_CLASSES) {
      const instance = createInstance(ErrorClass);
      expect(instance).toBeInstanceOf(PrudraError);
    }
  });

  it('all error classes extend Error', () => {
    for (const ErrorClass of ERROR_CLASSES) {
      const instance = createInstance(ErrorClass);
      expect(instance).toBeInstanceOf(Error);
    }
  });

  it('PrudraError.name matches class name', () => {
    for (const ErrorClass of ERROR_CLASSES) {
      const instance = createInstance(ErrorClass);
      expect(instance.name).toBe(ErrorClass.name);
    }
  });

  it('error instanceof checks work correctly', () => {
    const authError = new PrudraAuthError('about:blank', 'test');
    expect(authError).toBeInstanceOf(PrudraAuthError);
    expect(authError).toBeInstanceOf(PrudraError);
    expect(authError).toBeInstanceOf(Error);
    expect(authError).not.toBeInstanceOf(PrudraNotFoundError);
  });

  it('PrudraValidationError exposes fields property', () => {
    const fields = { email: 'required' };
    const error = new PrudraValidationError('about:blank', 'bad', fields);
    expect(error.fields).toEqual(fields);
    expect(error.status).toBe(400);
  });

  it('PrudraRateLimitError exposes retryAfter property', () => {
    const error = new PrudraRateLimitError('about:blank', 'slow', 30);
    expect(error.retryAfter).toBe(30);
    expect(error.status).toBe(429);
  });

  it('PrudraNotInitialisedError has a helpful message', () => {
    const error = new PrudraNotInitialisedError();
    expect(error.message).toContain('initialise()');
  });
});

/**
 * Creates a valid instance of the given error class.
 * Handles varying constructor signatures.
 */
function createInstance(
  ErrorClass: (typeof ERROR_CLASSES)[number],
): PrudraError {
  if (
    ErrorClass === PrudraNetworkError ||
    ErrorClass === PrudraParseError ||
    ErrorClass === PrudraNotImplementedError
  ) {
    return new ErrorClass('test');
  }
  if (ErrorClass === PrudraNotInitialisedError) {
    return new ErrorClass();
  }
  if (ErrorClass === PrudraRateLimitError) {
    return new ErrorClass('about:blank', 'test', 60);
  }
  // Auth, NotFound, Conflict, Gone, PaymentRequired, Validation
  return new (ErrorClass as new (
    type: string,
    detail?: string,
  ) => PrudraError)('about:blank', 'test');
}
