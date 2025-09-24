import { Button, Container, Group, Paper, TextInput, Title } from "@mantine/core";
import { type ActionFunctionArgs, type LoaderFunctionArgs, json, redirect } from "@remix-run/node";
import { useFetcher, useLoaderData, useNavigate } from "@remix-run/react";
import { ArrowLeft } from "lucide-react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";

const EditAirlineSchema = z.object({
  id: z.string(),
  name: z
    .string()
    .min(2, "Airline name must be at least 2 characters")
    .max(100, "Airline name must be less than 100 characters"),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof EditAirlineSchema>;
  success: boolean;
}

export const loader = async ({ params }: LoaderFunctionArgs) => {
  const id = params.id;

  if (!id) {
    return redirect("/admin/airlines");
  }

  const airline = await db.airline.findUnique({
    where: { id },
  });

  if (!airline) {
    return redirect("/admin/airlines");
  }

  return json({ airline });
};

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, EditAirlineSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const existingAirlineWithName = await db.airline.findUnique({
    where: {
      name: fields.name,
      NOT: {
        id: fields.id,
      },
    },
  });

  if (existingAirlineWithName) {
    return badRequest<ActionData>({
      fieldErrors: { name: "A airline with this name already exists" },
      success: false,
    });
  }

  try {
    await db.airline.update({
      where: {
        id: fields.id,
      },
      data: {
        name: fields.name,
      },
    });

    return redirectWithSuccess("/admin/airlines", "Airline updated successfully");
  } catch (_error) {
    console.error(_error);
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
    });
  }
}

export default function EditAirline() {
  const fetcher = useFetcher<ActionData>();
  const navigate = useNavigate();
  const { airline } = useLoaderData<typeof loader>();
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
          Edit Airline
        </Title>

        <fetcher.Form method="post">
          <input type="hidden" name="id" value={airline.id} />

          <TextInput
            label="Airline Name"
            name="name"
            placeholder="Enter airline name"
            required
            mb="md"
            error={fetcher.data?.fieldErrors?.name}
            defaultValue={airline.name}
          />

          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Update Airline
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
