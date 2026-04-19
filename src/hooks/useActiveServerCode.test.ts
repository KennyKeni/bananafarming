import { describe, expect, test, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  useActiveServerCode,
  SERVER_CODE_STORAGE_KEY,
  DEFAULT_SERVER_CODE,
} from "./useActiveServerCode";

describe("useActiveServerCode", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("defaults to 'public' on first load", () => {
    const { result } = renderHook(() => useActiveServerCode());
    expect(result.current.code).toBe(DEFAULT_SERVER_CODE);
  });

  test("persists default to localStorage on first load", () => {
    renderHook(() => useActiveServerCode());
    expect(window.localStorage.getItem(SERVER_CODE_STORAGE_KEY)).toBe(
      DEFAULT_SERVER_CODE,
    );
  });

  test("returns stored value when present", () => {
    window.localStorage.setItem(SERVER_CODE_STORAGE_KEY, "alpha");
    const { result } = renderHook(() => useActiveServerCode());
    expect(result.current.code).toBe("alpha");
  });

  test("setCode updates state and localStorage", () => {
    const { result } = renderHook(() => useActiveServerCode());
    act(() => {
      result.current.setCode("alpha");
    });
    expect(result.current.code).toBe("alpha");
    expect(window.localStorage.getItem(SERVER_CODE_STORAGE_KEY)).toBe("alpha");
  });
});
