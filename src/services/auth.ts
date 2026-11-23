/**
 * Demo-only admin session stored in localStorage.
 * Replace `signIn`/`signOut`/`getSession` with a real auth provider later — callers stay the same.
 */
import { storageService } from "@/lib/storage/storage-service";
import { STORAGE_KEYS } from "@/lib/storage/keys";

export const DEMO_CREDENTIALS = { email: "admin@incarnation.com", password: "admin123" } as const;

export interface AdminSession {
  email: string;
  name: string;
  signedInAt: string;
}

export const AuthService = {
  getSession(): AdminSession | null {
    return storageService.read<AdminSession | null>(STORAGE_KEYS.session, null);
  },
  isAuthenticated(): boolean {
    return AuthService.getSession() !== null;
  },
  signIn(email: string, password: string): AdminSession {
    if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password) {
      throw new Error("Invalid email or password.");
    }
    const session: AdminSession = { email: DEMO_CREDENTIALS.email, name: "Aarav Mehta", signedInAt: new Date().toISOString() };
    storageService.write(STORAGE_KEYS.session, session);
    return session;
  },
  signOut() {
    storageService.remove(STORAGE_KEYS.session);
  },
};
