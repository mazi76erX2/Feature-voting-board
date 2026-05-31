// Types

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface Idea {
  id: number;
  title: string;
  description: string;
  vote_count: number;
  has_voted: boolean;
  created_by: User;
  created_at: string;
}

export type SortOrder = "newest" | "popular";

export interface LoginResponse {
  access: string;
  refresh: string;
}

export interface ApiError {
  detail?: string;
  [key: string]: unknown;
}

// Token helpers

export const TOKEN_KEY = "fvb_token";
export const USERNAME_KEY = "fvb_username";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
}

// Core fetch wrapper

const BASE = "/api";

async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return null as T;
  }

  const data: unknown = await res.json();

  if (!res.ok) {
    const err = data as ApiError;
    const message =
      err.detail ??
      (Array.isArray(err.non_field_errors) ? err.non_field_errors[0] : null) ??
      `HTTP ${res.status}`;
    throw new Error(String(message));
  }

  return data as T;
}

// Auth

export async function login(username: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>("/auth/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

// Ideas

export async function fetchIdeas(sort: SortOrder = "newest"): Promise<Idea[]> {
  return request<Idea[]>(`/ideas/?sort=${sort}`);
}

export async function createIdea(
  title: string,
  description: string
): Promise<Idea> {
  return request<Idea>("/ideas/", {
    method: "POST",
    body: JSON.stringify({ title, description }),
  });
}

// Votes

export async function castVote(ideaId: number): Promise<Idea> {
  return request<Idea>(`/ideas/${ideaId}/vote/`, { method: "POST" });
}

export async function removeVote(ideaId: number): Promise<Idea> {
  return request<Idea>(`/ideas/${ideaId}/vote/`, { method: "DELETE" });
}
