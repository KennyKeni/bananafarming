import { useEffect, useState } from "react";

export const SERVER_CODE_STORAGE_KEY = "banana-farm:activeServerCode";
export const DEFAULT_SERVER_CODE = "public";

function readStored(): string | null {
  try {
    return window.localStorage.getItem(SERVER_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(code: string): void {
  try {
    window.localStorage.setItem(SERVER_CODE_STORAGE_KEY, code);
  } catch {
    // Private browsing or quota — keep the in-memory code only.
  }
}

export function useActiveServerCode(): {
  code: string;
  setCode: (next: string) => void;
} {
  const [code, setCodeState] = useState<string>(() => {
    const stored = readStored();
    if (stored) return stored;
    writeStored(DEFAULT_SERVER_CODE);
    return DEFAULT_SERVER_CODE;
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SERVER_CODE_STORAGE_KEY && typeof e.newValue === "string") {
        setCodeState(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setCode = (next: string) => {
    writeStored(next);
    setCodeState(next);
  };

  return { code, setCode };
}
