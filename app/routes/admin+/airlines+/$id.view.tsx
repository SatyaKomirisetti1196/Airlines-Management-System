import {
  Button,
  Container,
  Group,
  Paper,
  Stack,
  Text,
  Title,
  Card,
  Badge,
  Grid,
} from "@mantine/core";
import { json, type LoaderFunctionArgs } from "@remix-run/node";
import { Link, useLoaderData, useNavigate } from "@remix-run/react";
import { ArrowLeft, Plane, Calendar, Clock, UsersIcon, CreditCardIcon } from "lucide-react";
import { db } from "~/lib/prisma.server";
import { notFound } from "~/utils/misc.server";
import { formatDateTime, formatPrice } from "~/utils/misc";

export async function loader({ params }: LoaderFunctionArgs) {
  const airline = await db.airline.findUnique({
    where: { id: params.id },
    include: {
      flights: {
        orderBy: {
          departureTime: "desc",
        },
        include: {
          airplaneModel: true,
        },
      },
    },
  });

  if (!airline) {
    throw notFound("Airline not found");
  }

  return json({ airline });
}

type LoaderData = typeof loader;

function calculateTotalSeats(flight: {
  availableEconomySeats: number;
  availableBusinessSeats: number;
  availableFirstClassSeats: number;
  economySeats: number;
  businessSeats: number;
  firstClassSeats: number;
}) {
  const availableSeats =
    flight.availableEconomySeats + flight.availableBusinessSeats + flight.availableFirstClassSeats;
  const totalSeats = flight.economySeats + flight.businessSeats + flight.firstClassSeats;
  return { availableSeats, totalSeats };
}

export default function ViewAirline() {
  const { airline } = useLoaderData<LoaderData>();
  const navigate = useNavigate();

  return (
    <Container size="xl" py="xl">
      <Group mb="lg">
        <Button variant="subtle" leftSection={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Group>

      <Paper withBorder p="md" mb="xl">
        <Group justify="space-between" mb="lg">
          <div>
            <Title order={2}>{airline.name}</Title>
            <Text c="dimmed" size="sm">
              Total Flights: {airline.flights.length}
            </Text>
          </div>
          <Button component={Link} to={`/admin/airlines/${airline.id}/edit`} variant="light">
            Edit Airline
          </Button>
        </Group>
      </Paper>

      <Title order={3} mb="md">
        Flight Schedule
      </Title>

      <Stack gap="md">
        {airline.flights.length === 0 ? (
          <Paper withBorder p="xl" ta="center">
            <Text c="dimmed">No flights scheduled for this airline.</Text>
          </Paper>
        ) : (
          airline.flights.map((flight) => (
            <Card key={flight.id} withBorder shadow="sm">
              <Grid>
                <Grid.Col span={8}>
                  <Group mb="xs">
                    <Badge variant="light">Flight #{flight.flightNo}</Badge>
                  </Group>

                  <Group mb="sm">
                    <Plane size={20} />
                    <Text fw={500} size="lg">
                      {flight.departureCity} → {flight.arrivalCity}
                    </Text>
                  </Group>

                  <Group gap="xl">
                    <Group gap="xs">
                      <Calendar size={16} />
                      <Text size="sm">{formatDateTime(flight.departureTime)}</Text>
                    </Group>
                    <Group gap="xs">
                      <Clock size={16} />
                      <Text size="sm">Duration: {flight.duration} minutes</Text>
                    </Group>
                    <Group gap="xs">
                      <UsersIcon size={16} />
                      <Text size="sm">
                        Available Seats: {calculateTotalSeats(flight).availableSeats}/
                        {calculateTotalSeats(flight).totalSeats}
                      </Text>
                    </Group>
                  </Group>

                  <Group gap="xl" mt="sm">
                    <Group gap="xs">
                      <CreditCardIcon size={16} />
                      <Text size="sm">Economy: {formatPrice(flight.economyPrice)}</Text>
                    </Group>
                    <Group gap="xs">
                      <CreditCardIcon size={16} />
                      <Text size="sm">Business: {formatPrice(flight.businessPrice)}</Text>
                    </Group>
                    <Group gap="xs">
                      <CreditCardIcon size={16} />
                      <Text size="sm">First Class: {formatPrice(flight.firstClassPrice)}</Text>
                    </Group>
                  </Group>
                </Grid.Col>
              </Grid>
            </Card>
          ))
        )}
      </Stack>
    </Container>
  );
}
