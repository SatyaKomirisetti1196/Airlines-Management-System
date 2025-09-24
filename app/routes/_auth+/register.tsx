import { Button, Grid, PasswordInput, Select, Text, TextInput, Title } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import type { ActionFunctionArgs } from "@remix-run/node";
import { Link, useFetcher } from "@remix-run/react";
import { Plane } from "lucide-react";

import { db } from "~/lib/prisma.server";
import { createUserSession } from "~/lib/session.server";
import { createHash } from "~/utils/encryption";
import { UserRole } from "~/utils/enums";
import { badRequest, safeRedirect } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";
import { RegisterSchema } from "~/utils/zod.schema";

interface ActionData {
  fieldErrors?: inferErrors<typeof RegisterSchema>;
  success: boolean;
}

export type SearchParams = {
  redirectTo?: string;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(request, RegisterSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({
      fieldErrors,
      success: false,
    });
  }

  const existingUser = await db.user.findUnique({
    where: {
      email: fields.email,
    },
  });

  if (existingUser) {
    return badRequest<ActionData>({
      fieldErrors: {
        email: "Email already exists",
      },
      success: false,
    });
  }

  const createdParticipant = await db.user.create({
    data: {
      firstName: fields.firstName,
      lastName: fields.lastName,
      email: fields.email,
      password: await createHash(fields.password),
      street: fields.street,
      city: fields.city,
      state: fields.state,
      zip: fields.zip,
      dob: fields.dob,
      phoneNo: fields.phoneNo,
      role: UserRole.USER,
    },
  });

  return createUserSession({
    redirectTo: safeRedirect("/"),
    request,
    role: createdParticipant.role,
    userId: createdParticipant.id,
  });
};

export default function Register() {
  const fetcher = useFetcher<ActionData>();
  const isPending = fetcher.state === "submitting";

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
          Create Account
        </Title>
        <Text className="mt-1 text-sm text-slate-600">Join our Airlines Management System</Text>
      </div>

      <fetcher.Form method="post">
        <fieldset disabled={isPending} className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <Grid gutter="sm">
              <Grid.Col span={6}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.firstName}
                  label="First Name"
                  name="firstName"
                  required
                  size="sm"
                />
              </Grid.Col>
              <Grid.Col span={6}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.lastName}
                  label="Last Name"
                  name="lastName"
                  required
                  size="sm"
                />
              </Grid.Col>

              <Grid.Col span={12}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.email}
                  label="Email address"
                  name="email"
                  required
                  size="sm"
                  type="email"
                />
              </Grid.Col>

              <Grid.Col span={6}>
                <PasswordInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.password}
                  label="Password"
                  name="password"
                  required
                  size="sm"
                />
              </Grid.Col>
              <Grid.Col span={6}>
                <PasswordInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.confirmPassword}
                  label="Confirm Password"
                  name="confirmPassword"
                  required
                  size="sm"
                />
              </Grid.Col>

              <Grid.Col span={6}>
                <DatePickerInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.dob}
                  label="Date of Birth"
                  maxDate={new Date()}
                  name="dob"
                  required
                  size="sm"
                />
              </Grid.Col>

              <Grid.Col span={12}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.phoneNo}
                  label="Phone Number"
                  name="phoneNo"
                  required
                  size="sm"
                  maxLength={10}
                />
              </Grid.Col>

              <Grid.Col span={12}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.street}
                  label="Street Address"
                  name="street"
                  required
                  size="sm"
                />
              </Grid.Col>

              <Grid.Col span={4}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.city}
                  label="City"
                  name="city"
                  required
                  size="sm"
                />
              </Grid.Col>
              <Grid.Col span={4}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.state}
                  label="State"
                  name="state"
                  required
                  size="sm"
                />
              </Grid.Col>
              <Grid.Col span={4}>
                <TextInput
                  classNames={inputStyles}
                  error={fetcher.data?.fieldErrors?.zip}
                  label="ZIP Code"
                  name="zip"
                  required
                  size="sm"
                />
              </Grid.Col>
            </Grid>
          </div>

          <Button
            className="h-11 bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800"
            fullWidth
            loading={isPending}
            size="md"
            type="submit"
          >
            {isPending ? "Creating account..." : "Create Account"}
          </Button>
        </fieldset>
      </fetcher.Form>

      <Text className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          className="font-medium text-blue-600 transition-colors hover:text-blue-500"
          to="/login"
        >
          Sign in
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
