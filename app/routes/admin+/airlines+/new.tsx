import { Button, Container, Group, Paper, TextInput, Title } from "@mantine/core";
import { json, redirect, type ActionFunctionArgs } from "@remix-run/node";
import { Form, useActionData, useFetcher, useNavigate } from "@remix-run/react";
import { ArrowLeft } from "lucide-react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";

const CreateAirlineSchema = z.object({
  name: z
    .string()
    .min(2, "Airline name must be at least 2 characters")
    .max(100, "Airline name must be less than 100 characters"),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof CreateAirlineSchema>;
  success: boolean;
}

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, CreateAirlineSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const existingAirlineWithName = await db.airline.findUnique({
    where: {
      name: fields.name,
    },
  });

  if (existingAirlineWithName) {
    return badRequest<ActionData>({
      fieldErrors: { name: "A airline with this name already exists" },
      success: false,
    });
  }

  try {
    await db.airline.create({
      data: {
        name: fields.name,
      },
    });

    return redirectWithSuccess("/admin/airlines", "Airline created successfully");
  } catch (_error) {
    console.error(_error);
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
    });
  }
}

export default function NewAirline() {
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
          Add New Airline
        </Title>

        <fetcher.Form method="post">
          <TextInput
            label="Airline Name"
            name="name"
            placeholder="Enter airline name"
            required
            mb="md"
            error={fetcher.data?.fieldErrors?.name}
          />

          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save Airline
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
