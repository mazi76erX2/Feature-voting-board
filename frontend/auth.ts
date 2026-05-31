// Tiny reactive auth store — no external library needed at this scope.
// Components read from localStorage directly; we dispatch a custom event
// on change so any listener (e.g. router guards) can react.

import { clearAuth, TOKEN_KEY, USERNAME_KEY } from "./api";

export function getUsername(): string | null {
  return localStorage.getItem(USERNAME_KEY);
}

export function setUsername(username: string): void {
  localStorage.setItem(USERNAME_KEY, username);
}

export function isAuthenticated(): boolean {
  return Boolean(localStorage.getItem(TOKEN_KEY));
}

export function logout(): void {
  clearAuth();
  window.dispatchEvent(new Event("fvb:auth-change"));
}
