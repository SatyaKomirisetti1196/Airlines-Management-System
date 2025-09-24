import { Button, Container, Group, Paper, Title } from "@mantine/core";
import { type ActionFunctionArgs, type LoaderFunctionArgs, json, redirect } from "@remix-run/node";
import { useFetcher, useLoaderData, useNavigate } from "@remix-run/react";
import { ArrowLeft } from "lucide-react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";

const DeleteAirPlaneModelSchema = z.object({
  id: z.string(),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof DeleteAirPlaneModelSchema>;
  success: boolean;
}

export const loader = async ({ params }: LoaderFunctionArgs) => {
  const { id } = params;

  if (!id) {
    return redirect("/admin/models");
  }

  const model = await db.airPlaneModel.findUnique({
    where: { id },
  });

  if (!model) {
    return redirect("/admin/models");
  }

  return json({ model });
};

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, DeleteAirPlaneModelSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }
  try {
    await db.airPlaneModel.delete({
      where: { id: fields.id },
    });

    return redirectWithSuccess("/admin/models", "Airplane model deleted successfully");
  } catch (_error) {
    console.error(_error);
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
    });
  }
}

export default function DeleteAirPlaneModel() {
  const fetcher = useFetcher<ActionData>();
  const navigate = useNavigate();
  const isSubmitting = fetcher.state !== "idle";
  const { model } = useLoaderData<typeof loader>();

  return (
    <Container size="sm" py="xl">
      <Group mb="lg">
        <Button variant="subtle" leftSection={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Group>

      <Paper withBorder p="md">
        <Title order={2} mb="lg">
          Delete Airplane Model
        </Title>

        <fetcher.Form method="post">
          <input type="hidden" name="id" value={model.id} />

          <div style={{ marginBottom: "1rem" }}>
            <p style={{ marginBottom: "0.5rem" }}>
              Are you sure you want to delete the airline <strong>{model.name}</strong>?
            </p>
            <p style={{ color: "#e53e3e", fontSize: "0.875rem", marginBottom: "1rem" }}>
              ⚠️ This action cannot be undone. All associated data will be permanently deleted.
            </p>
          </div>

          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} color="red">
              Delete Model
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
