import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { signIn, type Problem } from "../../api/session";
import { Button } from "../../shared/Button";
import { TextField } from "../../shared/fields";
import { GreenPanel } from "../../shared/Navigation";
import { Panel } from "../../shared/Panel";

const SAYS: Record<Problem, string> = {
  "no match": "That email and password don't match",
  "too many tries": "There were too many tries. Wait a few minutes, then try again.",
  "no connection": "Supabase, which checks passwords, isn't answering. Check your internet connection, then try again.",
  other: "You couldn't be signed in. Try again, or ask the person who runs Accountable.",
};

/** All that anyone sees until they sign in. The address stays as it is, so the page asked for opens afterwards. */
export function SignIn() {
  const form = useForm({ defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;
  const fields = useRef<HTMLFormElement>(null);
  useEffect(() => fields.current?.querySelector("input")?.focus(), []);

  const send = form.handleSubmit(async ({ email, password }) => {
    const problem = await signIn(email.trim(), password);
    if (problem === "no match") form.setError("password", { message: SAYS[problem] }, { shouldFocus: true });
    else if (problem) form.setError("root", { message: SAYS[problem] });
  });

  return (
    <div className="grid grid-cols-[196px_minmax(0,1fr)]">
      <GreenPanel />
      <main className="grid place-items-center px-6">
        <div className="w-[400px]">
          <Panel title="Sign in">
            <form ref={fields} onSubmit={(event) => void send(event)} noValidate className="grid gap-4">
              <TextField
                label="Email"
                type="email"
                autoComplete="username"
                error={errors.email?.message}
                {...form.register("email", { validate: (email) => !!email.trim() || "Enter your email" })}
              />
              <TextField
                label="Password"
                type="password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...form.register("password", { required: "Enter your password" })}
              />
              {errors.root && (
                <p role="alert" className="font-semibold text-alert">
                  {errors.root.message}
                </p>
              )}
              <Button look="primary" type="submit" disabled={isSubmitting} className="mt-1">
                {isSubmitting ? "Signing in" : "Sign in"}
              </Button>
            </form>
            <p className="mt-4 text-[13.5px] text-soft">Can't sign in? Ask the person who runs Accountable.</p>
          </Panel>
        </div>
      </main>
    </div>
  );
}
