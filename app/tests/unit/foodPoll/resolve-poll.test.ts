// test cases for food poll feature:
// most votes win, ties go to roulette, and if too few people vote
// (or nobody votes) the roulette picks from all the restaurants

import { describe, it, expect } from "vitest";
import { pickWinner, type PollOptionVotes } from "~/lib/resolve-poll";

// Fake "random" functions so the roulette always lands in the same place.
// () => 0    picks the FIRST candidate
// () => 0.99 picks the LAST candidate
const first = () => 0;
const last = () => 0.99;

// Small helper so each test reads like "restaurant X got votes from these people".
const option = (
  restaurant_id: string,
  voters: string[] = [],
): PollOptionVotes => ({
  restaurant_id,
  voters,
});

describe("pickWinner", () => {
  describe("clear winner", () => {
    // 1
    it("picks the restaurant with the most votes", () => {
      const options = [
        option("pizza", ["amy", "ben"]),
        option("sushi", ["cal"]),
        option("tacos"),
      ];

      expect(pickWinner(options, 4)).toEqual({
        restaurant_id: "pizza",
        resolved_by: "vote",
      });
    });

    // 2
    it("ignores the random number when there is a clear winner", () => {
      const options = [
        option("pizza", ["amy"]),
        option("sushi", ["ben", "cal"]),
      ];

      expect(pickWinner(options, 3, first).restaurant_id).toBe("sushi");
      expect(pickWinner(options, 3, last).restaurant_id).toBe("sushi");
    });
  });

  describe("tie", () => {
    const options = [
      option("pizza", ["amy", "ben"]),
      option("sushi", ["cal", "dan"]),
      option("tacos", ["eve"]),
    ];

    // 3
    it("spins the roulette between the tied restaurants", () => {
      expect(pickWinner(options, 5, first)).toEqual({
        restaurant_id: "pizza",
        resolved_by: "tie_roulette",
      });
      expect(pickWinner(options, 5, last)).toEqual({
        restaurant_id: "sushi",
        resolved_by: "tie_roulette",
      });
    });

    // 4
    it("never picks a restaurant that wasn't part of the tie", () => {
      // Try many spots on the wheel; tacos (1 vote) should never win.
      for (let r = 0; r < 1; r += 0.05) {
        expect(pickWinner(options, 5, () => r).restaurant_id).not.toBe("tacos");
      }
    });
  });

  describe("not enough votes", () => {
    // 5
    it("spins the roulette among all restaurants when nobody voted", () => {
      const options = [option("pizza"), option("sushi"), option("tacos")];

      expect(pickWinner(options, 3, first)).toEqual({
        restaurant_id: "pizza",
        resolved_by: "fail_roulette",
      });
      expect(pickWinner(options, 3, last)).toEqual({
        restaurant_id: "tacos",
        resolved_by: "fail_roulette",
      });
    });

    // 6
    it("spins the roulette when fewer than half the members voted", () => {
      // only 1 of 4 members voted, so pizza being ahead doesn't count
      const options = [option("pizza", ["amy"]), option("sushi")];

      expect(pickWinner(options, 4, last)).toEqual({
        restaurant_id: "sushi",
        resolved_by: "fail_roulette",
      });
    });

    // 7
    it("treats exactly half the members voting as enough", () => {
      // 2 of 4 members voted, which is exactly half, so the vote counts
      const options = [option("pizza", ["amy", "ben"]), option("sushi")];

      expect(pickWinner(options, 4)).toEqual({
        restaurant_id: "pizza",
        resolved_by: "vote",
      });
    });
  });

  describe("edge cases", () => {
    // 8
    it("throws when there are no restaurants to choose from", () => {
      expect(() => pickWinner([], 3)).toThrow("NO_OPTIONS");
    });

    // 9
    it("picks the only restaurant when there is just one", () => {
      expect(pickWinner([option("pizza", ["amy"])], 1)).toEqual({
        restaurant_id: "pizza",
        resolved_by: "vote",
      });
    });
  });
});
