import {
  Badge,
  Button,
  Card,
  Container,
  Grid,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { type LoaderFunctionArgs, json } from "@remix-run/node";
import { Link, useLoaderData, useNavigate } from "@remix-run/react";
import {
  ArrowLeft,
  Building,
  Calendar,
  CalendarRange,
  Clock,
  CreditCard,
  Users,
  Plane,
} from "lucide-react";
import { db } from "~/lib/prisma.server";
import { formatDate, formatDateTime, formatPrice } from "~/utils/misc";
import { notFound } from "~/utils/misc.server";

export async function loader({ params }: LoaderFunctionArgs) {
  const flight = await db.flight.findUnique({
    where: { id: params.id },
    include: {
      airline: true,
      returnFlight: {
        include: {
          airline: true,
          bookings: {
            include: {
              user: true,
              passengers: true,
              payment: true,
            },
          },
        },
      },
      bookings: {
        include: {
          user: true,
          passengers: true,
          payment: true,
        },
      },
    },
  });

  if (!flight) {
    throw notFound("Flight not found");
  }

  return json({ flight });
}

export default function ViewFlight() {
  const { flight } = useLoaderData<typeof loader>();
  const navigate = useNavigate();

  return (
    <Container size="xl" py="xl">
      <Group mb="lg">
        <Button variant="subtle" leftSection={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Group>

      {/* Flight Details Card */}
      <Paper withBorder p="md" mb="xl">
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
          <Button component={Link} to={`/admin/flights/${flight.id}/edit`} variant="light">
            Edit Flight
          </Button>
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
                <Calendar size={16} />
                <Text>Departure: {formatDateTime(flight.departureTime)}</Text>
              </Group>
              <Group gap="xs">
                <Calendar size={16} />
                <Text>Arrival: {formatDateTime(flight.arrivalTime)}</Text>
              </Group>
              <Group gap="xs">
                <Clock size={16} />
                <Text>Duration: {flight.duration} minutes</Text>
              </Group>
            </Group>

            <Grid>
              <Grid.Col span={4}>
                <Group gap="xs">
                  <CreditCard size={16} />
                  <Text>Economy: {formatPrice(flight.economyPrice)}</Text>
                </Group>
                <Group gap="xs" mt="xs">
                  <Users size={16} />
                  <Text>
                    Economy: {flight.availableEconomySeats}/{flight.economySeats}
                  </Text>
                </Group>
              </Grid.Col>
              <Grid.Col span={4}>
                <Group gap="xs">
                  <CreditCard size={16} />
                  <Text>Business: {formatPrice(flight.businessPrice)}</Text>
                </Group>
                <Group gap="xs" mt="xs">
                  <Users size={16} />
                  <Text>
                    Business: {flight.availableBusinessSeats}/{flight.businessSeats}
                  </Text>
                </Group>
              </Grid.Col>
              <Grid.Col span={4}>
                <Group gap="xs">
                  <CreditCard size={16} />
                  <Text>First Class: {formatPrice(flight.firstClassPrice)}</Text>
                </Group>
                <Group gap="xs" mt="xs">
                  <Users size={16} />
                  <Text>
                    First Class: {flight.availableFirstClassSeats}/{flight.firstClassSeats}
                  </Text>
                </Group>
              </Grid.Col>
            </Grid>
          </div>

          {/* Return Flight Section */}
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
                  <Calendar size={16} />
                  <Text>Departure: {formatDateTime(flight.returnFlight.departureTime)}</Text>
                </Group>
                <Group gap="xs">
                  <Calendar size={16} />
                  <Text>Arrival: {formatDateTime(flight.returnFlight.arrivalTime)}</Text>
                </Group>
                <Group gap="xs">
                  <Clock size={16} />
                  <Text>Duration: {flight.returnFlight.duration} minutes</Text>
                </Group>
              </Group>

              <Grid>
                <Grid.Col span={4}>
                  <Group gap="xs">
                    <CreditCard size={16} />
                    <Text>Economy: {formatPrice(flight.returnFlight.economyPrice)}</Text>
                  </Group>
                  <Group gap="xs" mt="xs">
                    <Users size={16} />
                    <Text>
                      Economy: {flight.returnFlight.availableEconomySeats}/
                      {flight.returnFlight.economySeats}
                    </Text>
                  </Group>
                </Grid.Col>
                <Grid.Col span={4}>
                  <Group gap="xs">
                    <CreditCard size={16} />
                    <Text>Business: {formatPrice(flight.returnFlight.businessPrice)}</Text>
                  </Group>
                  <Group gap="xs" mt="xs">
                    <Users size={16} />
                    <Text>
                      Business: {flight.returnFlight.availableBusinessSeats}/
                      {flight.returnFlight.businessSeats}
                    </Text>
                  </Group>
                </Grid.Col>
                <Grid.Col span={4}>
                  <Group gap="xs">
                    <CreditCard size={16} />
                    <Text>First Class: {formatPrice(flight.returnFlight.firstClassPrice)}</Text>
                  </Group>
                  <Group gap="xs" mt="xs">
                    <Users size={16} />
                    <Text>
                      First Class: {flight.returnFlight.availableFirstClassSeats}/
                      {flight.returnFlight.firstClassSeats}
                    </Text>
                  </Group>
                </Grid.Col>
              </Grid>
            </div>
          )}
        </Stack>
      </Paper>

      {/* Bookings Section */}
      <Title order={3} mb="md">
        Reservations ({flight.bookings.length})
      </Title>

      <Stack gap="md">
        {flight.bookings.length === 0 ? (
          <Paper withBorder p="xl" ta="center">
            <Text c="dimmed">No reservations found for this flight.</Text>
          </Paper>
        ) : (
          flight.bookings.map((booking) => (
            <Card key={booking.id} withBorder shadow="sm">
              <Grid>
                <Grid.Col span={8}>
                  <Group mb="sm">
                    <Building size={16} />
                    <Text fw={500}>
                      Booked by: {booking.user.firstName} {booking.user.lastName}
                    </Text>
                    <Group gap="xs">
                      <Badge variant="light">{booking.payment ? "Paid" : "Payment Pending"}</Badge>
                      {booking.status === "CANCELLED" && (
                        <Badge variant="light" color="red">
                          Cancelled
                        </Badge>
                      )}
                    </Group>
                  </Group>

                  <Group gap="xl" mb="sm">
                    <Group gap="xs">
                      <CalendarRange size={16} />
                      <Text size="sm">Booked on: {formatDate(new Date(booking.bookingDate))}</Text>
                    </Group>
                    <Group gap="xs">
                      <Users size={16} />
                      <Text size="sm">Passengers: {booking.passengers.length}</Text>
                    </Group>
                    <Group gap="xs">
                      <CreditCard size={16} />
                      <Text size="sm">Total Price: {formatPrice(booking.totalPrice)}</Text>
                    </Group>
                    {booking.status === "CANCELLED" && (
                      <Group gap="xs">
                        <CreditCard size={16} />
                        <Text size="sm" c="red">
                          Refund Amount: {formatPrice(booking.refundAmount || 0)}
                        </Text>
                      </Group>
                    )}
                  </Group>

                  <Table>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Passenger Name</Table.Th>
                        <Table.Th>Age Category</Table.Th>
                        <Table.Th>Seat Class</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {booking.passengers.map((passenger) => (
                        <Table.Tr key={passenger.id}>
                          <Table.Td>
                            {passenger.firstName} {passenger.lastName}
                          </Table.Td>
                          <Table.Td>{passenger.ageCategory}</Table.Td>
                          <Table.Td>{passenger.seatClass}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Grid.Col>

                <Grid.Col span={4}>
                  {booking.payment && (
                    <Stack gap="xs">
                      <Text size="sm" fw={500}>
                        Payment Details
                      </Text>
                      <Text size="sm">Amount: {formatPrice(booking.payment.amount)}</Text>
                      <Text size="sm">
                        Date: {formatDate(new Date(booking.payment.paymentDate))}
                      </Text>
                      <Text size="sm">Method: {booking.payment.method}</Text>
                      {booking.status === "CANCELLED" && (
                        <Text size="sm" c="red">
                          Refunded: {formatPrice(booking.refundAmount || 0)}
                        </Text>
                      )}
                    </Stack>
                  )}
                </Grid.Col>
              </Grid>
            </Card>
          ))
        )}
      </Stack>
    </Container>
  );
}
