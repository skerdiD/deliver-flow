declare global {
  namespace Express {
    interface Locals {
      requestId: string;
      userId?: string;
      identity?: import("../services/identity.js").Identity;
      validatedInput?: unknown;
      upload?: FormData;
    }
  }
}
export {};
