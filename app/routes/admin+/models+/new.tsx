import { Button, Container, Group, Paper, TextInput, Title, NumberInput } from "@mantine/core";
import { json, redirect, type ActionFunctionArgs } from "@remix-run/node";
import { Form, useActionData, useFetcher, useNavigate } from "@remix-run/react";
import { ArrowLeft } from "lucide-react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";

const CreateAirplaneModelSchema = z.object({
  name: z
    .string()
    .min(2, "Model name must be at least 2 characters")
    .max(100, "Model name must be less than 100 characters"),
  economySeats: z
    .string()
    .transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    })
    .pipe(
      z
        .number()
        .min(0, "Economy seats cannot be negative")
        .max(500, "Economy seats cannot exceed 500"),
    ),
  businessSeats: z
    .string()
    .transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    })
    .pipe(
      z
        .number()
        .min(0, "Business seats cannot be negative")
        .max(100, "Business seats cannot exceed 100"),
    ),
  firstClassSeats: z
    .string()
    .transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    })
    .pipe(
      z
        .number()
        .min(0, "First class seats cannot be negative")
        .max(50, "First class seats cannot exceed 50"),
    ),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof CreateAirplaneModelSchema>;
  success: boolean;
}

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, CreateAirplaneModelSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const existingModelWithName = await db.airPlaneModel.findUnique({
    where: {
      name: fields.name,
    },
  });

  if (existingModelWithName) {
    return badRequest<ActionData>({
      fieldErrors: { name: "An airplane model with this name already exists" },
      success: false,
    });
  }

  try {
    await db.airPlaneModel.create({
      data: {
        name: fields.name,
        economySeats: fields.economySeats,
        businessSeats: fields.businessSeats,
        firstClassSeats: fields.firstClassSeats,
      },
    });

    return redirectWithSuccess("/admin/models", "Airplane model created successfully");
  } catch (_error) {
    console.error(_error);
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
    });
  }
}

export default function NewAirplaneModel() {
  const fetcher = useFetcher<ActionData>();
  const navigate = useNavigate();
  const isSubmitting = fetcher.state !== "idle";

  return (
    <Container size="sm" py="xl">
      <Group mb="lg">
        <Button variant="subtle" leftSection={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Group>

      <Paper withBorder p="md">
        <Title order={2} mb="lg">
          Add New Airplane Model
        </Title>

        <fetcher.Form method="post">
          <TextInput
            label="Model Name"
            name="name"
            placeholder="Enter model name"
            required
            mb="md"
            error={fetcher.data?.fieldErrors?.name}
          />

          <NumberInput
            label="Economy Seats"
            name="economySeats"
            placeholder="Enter number of economy seats"
            required
            mb="md"
            min={0}
            max={500}
            error={fetcher.data?.fieldErrors?.economySeats}
          />

          <NumberInput
            label="Business Seats"
            name="businessSeats"
            placeholder="Enter number of business seats"
            required
            mb="md"
            min={0}
            max={100}
            error={fetcher.data?.fieldErrors?.businessSeats}
          />

          <NumberInput
            label="First Class Seats"
            name="firstClassSeats"
            placeholder="Enter number of first class seats"
            required
            mb="md"
            min={0}
            max={50}
            error={fetcher.data?.fieldErrors?.firstClassSeats}
          />

          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save Model
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
