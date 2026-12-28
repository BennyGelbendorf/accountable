import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { auth } from "../../test-session";
import { show } from "../../test-tools";
import { SignIn } from "./SignIn";

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const button = () => screen.getByRole("button");

beforeEach(() => void show(<SignIn />));

async function send() {
  await userEvent.type(email(), " jane.smith@example.com ");
  await userEvent.type(password(), "a guess{Enter}");
}

test("starts in the email, and says who to ask for help", () => {
  expect(email()).toHaveFocus();
  expect(password()).toHaveAttribute("type", "password");
  expect(screen.getByText("Can't sign in? Ask the person who runs Accountable.")).toBeInTheDocument();
});

test("both fields are needed", async () => {
  await userEvent.click(button());
  expect(email()).toHaveAccessibleDescription("Enter your email");
  expect(password()).toHaveAccessibleDescription("Enter your password");
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
});

test("a wrong password keeps the email and moves the cursor to the password", async () => {
  auth.signInWithPassword.mockResolvedValue({ error: new AuthApiError("Wrong", 400, "invalid_credentials") });
  await send();
  expect(await screen.findByText("That email and password don't match")).toBeInTheDocument();
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "jane.smith@example.com", password: "a guess" });
  expect(email()).toHaveValue("jane.smith@example.com");
  expect(password()).toHaveFocus();
});

test.each([
  ["Supabase can't be reached", new AuthRetryableFetchError("Failed to fetch", 0), /isn't answering/],
  ["there were too many tries", new AuthApiError("Slow down", 429, "over_request_rate_limit"), /too many tries/],
  ["anything else is wrong", new AuthApiError("No", 403, "user_banned"), /You couldn't be signed in/],
])("says so when %s", async (_, error, message) => {
  auth.signInWithPassword.mockResolvedValue({ error });
  await send();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(button()).toBeEnabled();
});

test("the button can't be used twice while signing in", async () => {
  auth.signInWithPassword.mockReturnValue(new Promise(() => {}));
  await send();
  expect(button()).toBeDisabled();
  expect(button()).toHaveTextContent("Signing in");
});
