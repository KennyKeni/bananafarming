import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useLiveCounter } from "./useLiveCounter";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test("passes loading and missing counters through", () => {
  expect(renderHook(() => useLiveCounter(undefined)).result.current).toBe(
    undefined,
  );
  expect(renderHook(() => useLiveCounter(null)).result.current).toBe(null);
});

test("adds cps every tick without a server update", () => {
  const counter = { count: 10, cachedCps: 2, tickedAt: Date.now() };
  const { result } = renderHook(() => useLiveCounter(counter));
  expect(result.current?.count).toBe(10);
  act(() => void vi.advanceTimersByTime(2010));
  expect(result.current?.count).toBe(12);
  act(() => void vi.advanceTimersByTime(4000));
  expect(result.current?.count).toBe(16);
});

test("does not count income twice when the server settles", () => {
  const start = Date.now();
  const { result, rerender } = renderHook((c) => useLiveCounter(c), {
    initialProps: { count: 10, cachedCps: 2, tickedAt: start },
  });
  act(() => void vi.advanceTimersByTime(4010));
  expect(result.current?.count).toBe(14);
  rerender({ count: 15, cachedCps: 2, tickedAt: start + 4000 });
  expect(result.current?.count).toBe(15);
});
