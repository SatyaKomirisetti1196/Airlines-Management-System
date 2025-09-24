import { Button, Container, Group, Paper, Table, Title } from "@mantine/core";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { EyeIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { db } from "~/lib/prisma.server";

export async function loader() {
  const airlines = await db.airline.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { flights: true },
      },
    },
  });

  return json({ airlines });
}

export default function AirlinesIndex() {
  const { airlines } = useLoaderData<typeof loader>();

  return (
    <Container size="xl" py="xl">
      <Group justify="space-between" mb="lg">
        <Title order={2}>Airlines</Title>
        <Button component={Link} to="new" leftSection={<PlusIcon size={16} />} variant="filled">
          Add New Airline
        </Button>
      </Group>

      <Paper withBorder>
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Airline Name</Table.Th>
              <Table.Th>Total Flights</Table.Th>
              <Table.Th style={{ textAlign: "right" }}>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {airlines.map((airline) => (
              <Table.Tr key={airline.id}>
                <Table.Td fw={500}>{airline.name}</Table.Td>
                <Table.Td>{airline._count.flights}</Table.Td>
                <Table.Td>
                  <Group justify="flex-end" gap="xs">
                    <Button
                      component={Link}
                      to={`${airline.id}/view`}
                      variant="subtle"
                      size="sm"
                      p={0}
                      w={30}
                      h={30}
                    >
                      <EyeIcon size={16} />
                    </Button>
                    <Button
                      component={Link}
                      to={`${airline.id}/edit`}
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
                      to={`${airline.id}/delete`}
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
            {airlines.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={3} ta="center" c="dimmed">
                  No airlines found. Add your first airline!
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Paper>
    </Container>
  );
}
