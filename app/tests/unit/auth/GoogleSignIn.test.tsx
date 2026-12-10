// @vitest-environment jsdom
import React from "react";
import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import GoogleSignIn from "../../../app/components/GoogleSignIn";
afterEach(cleanup);
it("renders Google sign-in POST form", () => {
  render(<GoogleSignIn />);
  const button = screen.getByRole("button", { name: "Sign in with Google" });
  expect(button).toHaveAttribute("type", "submit");
  expect(button.closest("form")).toHaveAttribute("action", "/auth/google");
  expect(button.closest("form")).toHaveAttribute("method", "post");
});
