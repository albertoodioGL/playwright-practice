// LESSON 05: test data lives OUTSIDE the spec, typed, with the expected result next to the input.
// Business rules (see calculatePremium in server/quote-desk.mjs):
//   base: Lone Star 900 · Gulf Coast 1000 · Hill Country 1100
//   driver < 25 → ×1.5 · driver ≥ 65 → ×1.2 · vehicle < 2010 → ×0.9 · full coverage → ×1.4
import type { Coverage } from "../pages/QuoteDeskPage";

export interface QuoteScenario {
  name: string; // shows up in the test title, so make it readable in a report
  carrierId: number;
  carrier: string;
  driverAge: number;
  vehicleYear: number;
  coverage: Coverage;
  expectedPremium: number;
  tags?: string[];
}

export const premiumScenarios: QuoteScenario[] = [
  { name: "baseline adult, basic", carrierId: 1, carrier: "Lone Star Mutual", driverAge: 40, vehicleYear: 2020, coverage: "basic", expectedPremium: 900, tags: ["@smoke"] },
  { name: "young driver surcharge", carrierId: 1, carrier: "Lone Star Mutual", driverAge: 22, vehicleYear: 2020, coverage: "basic", expectedPremium: 1350 },
  { name: "boundary: age 24 is young", carrierId: 2, carrier: "Gulf Coast Casualty", driverAge: 24, vehicleYear: 2020, coverage: "basic", expectedPremium: 1500 },
  { name: "boundary: age 25 is adult", carrierId: 2, carrier: "Gulf Coast Casualty", driverAge: 25, vehicleYear: 2020, coverage: "basic", expectedPremium: 1000 },
  { name: "boundary: age 65 is senior", carrierId: 2, carrier: "Gulf Coast Casualty", driverAge: 65, vehicleYear: 2020, coverage: "basic", expectedPremium: 1200 },
  { name: "older vehicle discount", carrierId: 3, carrier: "Hill Country Insurance", driverAge: 40, vehicleYear: 2009, coverage: "basic", expectedPremium: 990 },
  { name: "boundary: 2010 gets no discount", carrierId: 3, carrier: "Hill Country Insurance", driverAge: 40, vehicleYear: 2010, coverage: "basic", expectedPremium: 1100 },
  { name: "full coverage", carrierId: 3, carrier: "Hill Country Insurance", driverAge: 40, vehicleYear: 2020, coverage: "full", expectedPremium: 1540, tags: ["@smoke"] },
  { name: "every factor stacked", carrierId: 1, carrier: "Lone Star Mutual", driverAge: 18, vehicleYear: 2005, coverage: "full", expectedPremium: 1701 },
];

export interface InvalidScenario {
  name: string;
  body: Record<string, unknown>;
  expectedError: string;
}

export const invalidScenarios: InvalidScenario[] = [
  { name: "driver too young", body: { carrierId: 1, driverAge: 15, vehicleYear: 2020, coverage: "basic" }, expectedError: "driverAge must be an integer between 16 and 99" },
  { name: "driver age not integer", body: { carrierId: 1, driverAge: 30.5, vehicleYear: 2020, coverage: "basic" }, expectedError: "driverAge must be an integer between 16 and 99" },
  { name: "vehicle from the future", body: { carrierId: 1, driverAge: 30, vehicleYear: 2030, coverage: "basic" }, expectedError: "vehicleYear must be an integer between 1990 and 2027" },
  { name: "unknown carrier", body: { carrierId: 7, driverAge: 30, vehicleYear: 2020, coverage: "basic" }, expectedError: "carrierId is not a known carrier" },
  { name: "unknown coverage", body: { carrierId: 1, driverAge: 30, vehicleYear: 2020, coverage: "platinum" }, expectedError: "coverage must be 'basic' or 'full'" },
];
