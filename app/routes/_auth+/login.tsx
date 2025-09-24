import { Button, Checkbox, PasswordInput, Text, TextInput, Title } from "@mantine/core";
import type { ActionFunctionArgs } from "@remix-run/node";
import { Link, useFetcher } from "@remix-run/react";
import { Plane } from "lucide-react";

import { verifyLogin } from "~/lib/auth.server";
import { createUserSession } from "~/lib/session.server";
import { badRequest, safeRedirect } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";
import { LoginSchema } from "~/utils/zod.schema";

interface ActionData {
  fieldErrors?: inferErrors<typeof LoginSchema>;
  success: boolean;
}

export type SearchParams = {
  redirectTo?: string;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(request, LoginSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const { email, password, redirectTo, remember } = fields;

  const user = await verifyLogin(email, password);
  if (!user) {
    return badRequest<ActionData>({
      fieldErrors: {
        password: "Invalid username or password",
      },
      success: false,
    });
  }

  return createUserSession({
    redirectTo: safeRedirect(redirectTo),
    remember: remember === "on",
    request,
    role: user.role,
    userId: user.id,
  });
};

export default function Login() {
  const fetcher = useFetcher<ActionData>();
  const isPending = fetcher.state !== "idle";

  const inputStyles = {
    input: "h-11 bg-white border-slate-200 text-slate-900 placeholder:text-slate-400",
    label: "text-slate-700 font-medium mb-1.5",
    innerInput: "text-slate-900",
  };

  return (
    <div className="w-full py-6">
      <div className="mb-8">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-700">
            <Plane className="size-5 text-white" />
          </div>
          <div className="h-10 w-px bg-slate-200" />
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-blue-50">
            <div className="size-5 rounded-full bg-blue-600" />
          </div>
        </div>
        <Title className="font-industrial text-2xl font-bold text-slate-800" order={1}>
          Welcome back
        </Title>
        <Text className="mt-1 text-sm text-slate-600">
          Sign in to access your airlines management dashboard
        </Text>
      </div>

      <fetcher.Form method="post">
        <fieldset disabled={isPending} className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="space-y-4">
              <TextInput
                error={fetcher.data?.fieldErrors?.email}
                classNames={inputStyles}
                id="email"
                label="Email address"
                name="email"
                required
                size="sm"
                type="email"
              />

              <PasswordInput
                error={fetcher.data?.fieldErrors?.password}
                classNames={inputStyles}
                id="password"
                label="Password"
                name="password"
                required
                size="sm"
              />

              <div className="flex items-center justify-between pt-1">
                <Checkbox
                  id="remember"
                  label="Remember me"
                  name="remember"
                  size="sm"
                  classNames={{
                    label: "text-slate-600 text-sm",
                  }}
                />
              </div>
            </div>
          </div>

          <Button
            fullWidth
            loading={isPending}
            size="md"
            type="submit"
            className="h-11 bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800"
          >
            {isPending ? "Signing in..." : "Sign in"}
          </Button>
        </fieldset>
      </fetcher.Form>

      <Text className="mt-6 text-center text-sm text-slate-600">
        Don't have an account?{" "}
        <Link
          className="font-medium text-blue-600 transition-colors hover:text-blue-500"
          to="/register"
        >
          Create an account
        </Link>
      </Text>

      <div className="mt-4 flex items-center justify-center gap-4 text-xs text-slate-500">
        <Link to="/privacy" className="hover:text-slate-600">
          Privacy Policy
        </Link>
        <div className="h-1 w-1 rounded-full bg-slate-300" />
        <Link to="/terms" className="hover:text-slate-600">
          Terms of Service
        </Link>
      </div>
    </div>
  );
}
