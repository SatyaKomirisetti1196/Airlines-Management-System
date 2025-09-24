import {
  Badge,
  Button,
  Card,
  Container,
  Grid,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { CalendarIcon, ClockIcon, CreditCardIcon, PencilIcon, Plane, Users } from "lucide-react";
import { db } from "~/lib/prisma.server";
import { formatDateTime, formatPrice } from "~/utils/misc";

export async function loader() {
  const flights = await db.flight.findMany({
    include: {
      airline: true,
      returnFlight: {
        include: {
          airline: true,
        },
      },
      outboundFlights: {
        include: {
          airline: true,
        },
      },
    },
    orderBy: {
      departureTime: "desc",
    },
  });

  // Organize flights to properly group round trips
  const organizedFlights = flights.reduce(
    (acc, flight) => {
      // Check if this flight is part of a round trip pair
      const isPartOfRoundTrip = flights.some(
        (f) =>
          (f.flightNo === flight.flightNo && f.returnFlightId) ||
          f.returnFlight?.flightNo === flight.flightNo,
      );

      if (isPartOfRoundTrip) {
        // Find the matching outbound flight if this is a return flight
        const outboundFlight = flights.find((f) => f.returnFlight?.flightNo === flight.flightNo);

        // Only add the flight if it's the outbound one or if we haven't found its pair
        if (!outboundFlight) {
          // This is an outbound flight
          const returnFlight = flights.find((f) => f.flightNo === flight.returnFlight?.flightNo);
          if (returnFlight) {
            acc.push({
              ...flight,
              isRoundTrip: true,
              returnFlight,
            });
          }
        }
      } else {
        // Not a round trip flight, add it normally
        acc.push(flight);
      }

      return acc;
    },
    [] as typeof flights,
  );

  return json({ flights: organizedFlights });
}

export default function FlightsIndex() {
  const { flights } = useLoaderData<typeof loader>();

  return (
    <Container size="xl" py="xl">
      <Group justify="space-between" mb="lg">
        <Title order={2}>Flights</Title>
        <Button component={Link} to="new" leftSection={<Plane size={16} />} variant="filled">
          Add New Flight
        </Button>
      </Group>

      <Stack gap="md">
        {flights.length === 0 ? (
          <Paper withBorder p="xl" ta="center">
            <Text c="dimmed">No flights found. Add your first flight!</Text>
          </Paper>
        ) : (
          flights.map((flight) => (
            <Card key={flight.id} withBorder shadow="sm" p="md">
              <Group justify="space-between" mb="xs">
                <Group>
                  <Badge variant="light" color="blue">
                    {flight.airline.name}
                    {flight.isRoundTrip && " (Round Trip)"}
                  </Badge>
                  <Badge variant="light">FLIGHT #{flight.flightNo}</Badge>
                  {flight.isRoundTrip && flight.returnFlight && (
                    <Badge variant="light">RETURN #{flight.returnFlight.flightNo}</Badge>
                  )}
                </Group>
                <Button.Group>
                  <Button
                    component={Link}
                    to={`${flight.id}/view`}
                    variant="light"
                    size="sm"
                    leftSection={<Users size={16} />}
                  >
                    View Details
                  </Button>
                  <Button
                    component={Link}
                    to={`${flight.id}/edit`}
                    variant="light"
                    size="sm"
                    leftSection={<PencilIcon size={16} />}
                  >
                    Edit
                  </Button>
                </Button.Group>
              </Group>

              <Stack gap="lg">
                {/* Outbound Flight Section */}
                <div>
                  <Group mb="md">
                    <Plane size={20} />
                    <Text fw={600} size="lg">
                      {flight.isRoundTrip ? "Outbound Flight: " : ""}
                      {flight.departureCity} → {flight.arrivalCity}
                    </Text>
                  </Group>

                  <Group gap="xl" mb="md">
                    <Group gap="xs">
                      <CalendarIcon size={16} />
                      <Text size="sm">{formatDateTime(flight.departureTime)}</Text>
                    </Group>
                    <Group gap="xs">
                      <ClockIcon size={16} />
                      <Text size="sm">Duration: {flight.duration} minutes</Text>
                    </Group>
                  </Group>

                  <Grid>
                    {/* Pricing grid for outbound flight */}
                    <Grid.Col span={4}>
                      <Group gap="xs">
                        <CreditCardIcon size={16} />
                        <Text size="sm">Economy: {formatPrice(flight.economyPrice)}</Text>
                      </Group>
                      <Group gap="xs" mt="xs">
                        <Users size={16} />
                        <Text size="sm">
                          Economy: {flight.availableEconomySeats}/{flight.economySeats}
                        </Text>
                      </Group>
                    </Grid.Col>
                    <Grid.Col span={4}>
                      <Group gap="xs">
                        <CreditCardIcon size={16} />
                        <Text size="sm">Business: {formatPrice(flight.businessPrice)}</Text>
                      </Group>
                      <Group gap="xs" mt="xs">
                        <Users size={16} />
                        <Text size="sm">
                          Business: {flight.availableBusinessSeats}/{flight.businessSeats}
                        </Text>
                      </Group>
                    </Grid.Col>
                    <Grid.Col span={4}>
                      <Group gap="xs">
                        <CreditCardIcon size={16} />
                        <Text size="sm">First Class: {formatPrice(flight.firstClassPrice)}</Text>
                      </Group>
                      <Group gap="xs" mt="xs">
                        <Users size={16} />
                        <Text size="sm">
                          First Class: {flight.availableFirstClassSeats}/{flight.firstClassSeats}
                        </Text>
                      </Group>
                    </Grid.Col>
                  </Grid>
                </div>

                {/* Return Flight Section - Only show for round trips */}
                {flight.isRoundTrip && flight.returnFlight && (
                  <div>
                    <Group mb="md">
                      <Plane size={20} style={{ transform: "scaleX(-1)" }} />
                      <Text fw={600} size="lg">
                        Return Flight: {flight.arrivalCity} → {flight.departureCity}
                      </Text>
                    </Group>

                    <Group gap="xl" mb="md">
                      <Group gap="xs">
                        <CalendarIcon size={16} />
                        <Text size="sm">{formatDateTime(flight.returnFlight.departureTime)}</Text>
                      </Group>
                      <Group gap="xs">
                        <ClockIcon size={16} />
                        <Text size="sm">Duration: {flight.returnFlight.duration} minutes</Text>
                      </Group>
                    </Group>

                    <Grid>
                      <Grid.Col span={4}>
                        <Group gap="xs">
                          <CreditCardIcon size={16} />
                          <Text size="sm">
                            Economy: {formatPrice(flight.returnFlight.economyPrice)}
                          </Text>
                        </Group>
                        <Group gap="xs" mt="xs">
                          <Users size={16} />
                          <Text size="sm">
                            Economy: {flight.returnFlight.availableEconomySeats}/
                            {flight.returnFlight.economySeats}
                          </Text>
                        </Group>
                      </Grid.Col>
                      <Grid.Col span={4}>
                        <Group gap="xs">
                          <CreditCardIcon size={16} />
                          <Text size="sm">
                            Business: {formatPrice(flight.returnFlight.businessPrice)}
                          </Text>
                        </Group>
                        <Group gap="xs" mt="xs">
                          <Users size={16} />
                          <Text size="sm">
                            Business: {flight.returnFlight.availableBusinessSeats}/
                            {flight.returnFlight.businessSeats}
                          </Text>
                        </Group>
                      </Grid.Col>
                      <Grid.Col span={4}>
                        <Group gap="xs">
                          <CreditCardIcon size={16} />
                          <Text size="sm">
                            First Class: {formatPrice(flight.returnFlight.firstClassPrice)}
                          </Text>
                        </Group>
                        <Group gap="xs" mt="xs">
                          <Users size={16} />
                          <Text size="sm">
                            First Class: {flight.returnFlight.availableFirstClassSeats}/
                            {flight.returnFlight.firstClassSeats}
                          </Text>
                        </Group>
                      </Grid.Col>
                    </Grid>
                  </div>
                )}
              </Stack>
            </Card>
          ))
        )}
      </Stack>
    </Container>
  );
}
