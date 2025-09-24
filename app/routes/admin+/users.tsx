import { Container, Group, Paper, Table, Title } from "@mantine/core";
import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { Calendar } from "lucide-react";
import { db } from "~/lib/prisma.server";
import { formatDate } from "~/utils/misc";

export async function loader() {
  const users = await db.user.findMany({
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });

  return json({ users });
}

export default function UsersIndex() {
  const { users } = useLoaderData<typeof loader>();

  return (
    <Container size="xl" py="xl">
      <Group justify="space-between" mb="lg">
        <Title order={2}>Users</Title>
      </Group>

      <Paper withBorder>
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>DOB</Table.Th>
              <Table.Th>Phone</Table.Th>
              <Table.Th>Location</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {users.map((user) => (
              <Table.Tr key={user.id}>
                <Table.Td fw={500}>
                  {user.firstName} {user.lastName}
                </Table.Td>
                <Table.Td>{user.email}</Table.Td>
                <Table.Td>
                  <Group gap="xs">
                    <Calendar size={16} />
                    {formatDate(new Date(user.dob))}
                  </Group>
                </Table.Td>
                <Table.Td>{user.phoneNo}</Table.Td>
                <Table.Td>
                  {user.city}, {user.state}
                </Table.Td>
              </Table.Tr>
            ))}
            {users.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6} ta="center" c="dimmed">
                  No users found.
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Paper>
    </Container>
  );
}
