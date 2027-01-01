import {describe,it,expect} from "vitest";
import {evaluateExpression} from "./calculator.js";
describe("safe calculator",()=>{it("respects precedence and parentheses",()=>expect(evaluateExpression("2 + 3 * (4 - 1)")).toBe(11));it("supports percentages",()=>expect(evaluateExpression("250 * 10%")).toBe(25));it("rejects division by zero",()=>expect(()=>evaluateExpression("4 / 0")).toThrow(/divide by zero/i));it("rejects code and malformed expressions",()=>{expect(()=>evaluateExpression("globalThis.process.exit()")).toThrow();expect(()=>evaluateExpression("1 +")).toThrow()})});
