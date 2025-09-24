import { Button, Container, Group, Paper, Table, Title } from "@mantine/core";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { db } from "~/lib/prisma.server";

export async function loader() {
  const airPlaneModals = await db.airPlaneModel.findMany({
    orderBy: { name: "asc" },
  });

  return json({ airPlaneModals });
}

export default function AirlinesIndex() {
  const { airPlaneModals } = useLoaderData<typeof loader>();

  return (
    <Container size="xl" py="xl">
      <Group justify="space-between" mb="lg">
        <Title order={2}>Airplane Models</Title>
        <Button component={Link} to="new" leftSection={<PlusIcon size={16} />} variant="filled">
          Add New Airplane Model
        </Button>
      </Group>

      <Paper withBorder>
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Airplane Model Name</Table.Th>
              <Table.Th>Economy Seats</Table.Th>
              <Table.Th>Business Seats</Table.Th>
              <Table.Th>First Class Seats</Table.Th>
              <Table.Th style={{ textAlign: "right" }}>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {airPlaneModals.map((airPlaneModal) => (
              <Table.Tr key={airPlaneModal.id}>
                <Table.Td fw={500}>{airPlaneModal.name}</Table.Td>
                <Table.Td>{airPlaneModal.economySeats}</Table.Td>
                <Table.Td>{airPlaneModal.businessSeats}</Table.Td>
                <Table.Td>{airPlaneModal.firstClassSeats}</Table.Td>
                <Table.Td>
                  <Group justify="flex-end" gap="xs">
                    <Button
                      component={Link}
                      to={`${airPlaneModal.id}/edit`}
                      variant="subtle"
                      size="sm"
                      p={0}
                      w={30}
                      h={30}
                    >
                      <PencilIcon size={16} />
                    </Button>
                    <Button
                      component={Link}
                      to={`${airPlaneModal.id}/delete`}
                      variant="subtle"
                      size="sm"
                      p={0}
                      w={30}
                      h={30}
                    >
                      <Trash2Icon size={16} />
                    </Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
            {airPlaneModals.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={3} ta="center" c="dimmed">
                  No airplane models found. Add your first airplane model!
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Paper>
    </Container>
  );
}
