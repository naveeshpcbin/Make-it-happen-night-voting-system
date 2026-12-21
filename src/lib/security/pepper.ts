const DEV_FALLBACK_PEPPER = "my2027-dev-pepper";

/**
 * Resolves the server-side pepper used for HMAC hashing and IP salting.
 * Fails closed at call time in production when ACCESS_CODE_PEPPER is missing or blank.
 */
export function resolveAccessCodePepper(customPepper?: string): string {
  if (customPepper !== undefined) {
    if (!customPepper.trim()) {
      throw new Error("Custom access code pepper must not be empty.");
    }
    return customPepper;
  }

  const configured = process.env.ACCESS_CODE_PEPPER;
  if (configured && configured.trim().length > 0) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ACCESS_CODE_PEPPER environment variable must be configured in production.",
    );
  }

  return DEV_FALLBACK_PEPPER;
}
