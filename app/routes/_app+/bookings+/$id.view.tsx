import {
  Badge,
  Button,
  Card,
  Container,
  Divider,
  Grid,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { json, redirect, type LoaderFunctionArgs } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { ArrowLeft, CalendarIcon, ClockIcon, CreditCardIcon, Plane, UserIcon } from "lucide-react";
import { db } from "~/lib/prisma.server";
import { requireUserId } from "~/lib/session.server";
import { formatDateTime, formatPrice } from "~/utils/misc";

function calculatePassengerPrice(
  passenger: {
    ageCategory: string;
    seatClass: string;
  },
  flight: {
    economyPrice: number;
    businessPrice: number;
    firstClassPrice: number;
  },
) {
  let basePrice = 0;
  switch (passenger.seatClass) {
    case "ECONOMY":
      basePrice = flight.economyPrice;
      break;
    case "BUSINESS":
      basePrice = flight.businessPrice;
      break;
    case "FIRST_CLASS":
      basePrice = flight.firstClassPrice;
      break;
  }

  switch (passenger.ageCategory) {
    case "CHILD":
      return basePrice * 0.75; // 25% discount
    case "INFANT":
      return basePrice * 0.1; // 90% discount
    default:
      return basePrice;
  }
}

export async function loader({ params, request }: LoaderFunctionArgs) {
  const userId = await requireUserId(request);
  const bookingId = params.id;

  if (!bookingId) {
    return redirect("/bookings");
  }

  const booking = await db.booking.findUnique({
    where: {
      id: bookingId,
      userId,
    },
    include: {
      flight: {
        include: {
          airline: true,
          returnFlight: {
            include: {
              airline: true,
            },
          },
        },
      },
      passengers: true,
      payment: true,
    },
  });

  if (!booking) {
    throw new Response("Booking not found", { status: 404 });
  }

  return json({ booking });
}

export default function BookingViewPage() {
  const { booking } = useLoaderData<typeof loader>();
  const isRoundTrip = Boolean(booking.flight.returnFlight);

  return (
    <Container size="xl" py="xl">
      <Stack gap="lg">
        <Group justify="space-between">
          <Group>
            <Button
              component={Link}
              to="/bookings"
              variant="light"
              leftSection={<ArrowLeft size={16} />}
            >
              Back to Bookings
            </Button>
          </Group>
          {booking.status === "CANCELLED" && (
            <Badge color="red" size="lg">
              Cancelled
            </Badge>
          )}
        </Group>

        <Title order={2}>Booking Details</Title>

        <Grid>
          <Grid.Col span={8}>
            <Stack gap="md">
              {/* Flight Information */}
              <Card withBorder>
                <Title order={3} mb="lg">
                  Flight Information {isRoundTrip && "(Round Trip)"}
                </Title>
                <Stack gap="md">
                  {/* Outbound Flight */}
                  <Stack gap="md">
                    <Group>
                      <Badge variant="light" color="blue" size="lg">
                        {booking.flight.airline.name}
                      </Badge>
                      <Badge variant="light" size="lg">
                        Flight #{booking.flight.flightNo}
                      </Badge>
                    </Group>

                    <Paper withBorder p="md">
                      <Group mb="md">
                        <Plane size={24} />
                        <Text fw={500} size="xl">
                          {isRoundTrip ? "Outbound: " : ""}
                          {booking.flight.departureCity} → {booking.flight.arrivalCity}
                        </Text>
                      </Group>

                      <Group gap="xl">
                        <Group gap="xs">
                          <CalendarIcon size={16} />
                          <Text>Departure: {formatDateTime(booking.flight.departureTime)}</Text>
                        </Group>
                        <Group gap="xs">
                          <CalendarIcon size={16} />
                          <Text>Arrival: {formatDateTime(booking.flight.arrivalTime)}</Text>
                        </Group>
                      </Group>
                      <Group gap="xs" mt="xs">
                        <ClockIcon size={16} />
                        <Text>Duration: {booking.flight.duration} minutes</Text>
                      </Group>
                    </Paper>
                  </Stack>

                  {/* Return Flight */}
                  {isRoundTrip && booking.flight.returnFlight && (
                    <Stack gap="md">
                      <Group>
                        <Badge variant="light" color="blue" size="lg">
                          {booking.flight.returnFlight.airline.name}
                        </Badge>
                        <Badge variant="light" size="lg">
                          Flight #{booking.flight.returnFlight.flightNo}
                        </Badge>
                      </Group>

                      <Paper withBorder p="md">
                        <Group mb="md">
                          <Plane size={24} style={{ transform: "scaleX(-1)" }} />
                          <Text fw={500} size="xl">
                            Return: {booking.flight.arrivalCity} → {booking.flight.departureCity}
                          </Text>
                        </Group>

                        <Group gap="xl">
                          <Group gap="xs">
                            <CalendarIcon size={16} />
                            <Text>
                              Departure: {formatDateTime(booking.flight.returnFlight.departureTime)}
                            </Text>
                          </Group>
                          <Group gap="xs">
                            <CalendarIcon size={16} />
                            <Text>
                              Arrival: {formatDateTime(booking.flight.returnFlight.arrivalTime)}
                            </Text>
                          </Group>
                        </Group>
                        <Group gap="xs" mt="xs">
                          <ClockIcon size={16} />
                          <Text>Duration: {booking.flight.returnFlight.duration} minutes</Text>
                        </Group>
                      </Paper>
                    </Stack>
                  )}
                </Stack>
              </Card>

              {/* Passenger Information */}
              <Card withBorder>
                <Title order={3} mb="lg">
                  Passenger Information
                </Title>
                <Stack gap="md">
                  {booking.passengers.map((passenger) => (
                    <Paper key={passenger.id} withBorder p="md">
                      <Group justify="space-between" mb="sm">
                        <Group>
                          <UserIcon size={20} />
                          <Text fw={500} size="lg">
                            {passenger.firstName} {passenger.lastName}
                          </Text>
                        </Group>
                        <Group gap="md">
                          <Badge size="lg">{passenger.seatClass}</Badge>
                          <Text fw={700}>
                            {formatPrice(
                              calculatePassengerPrice(passenger, booking.flight) +
                                (isRoundTrip && booking.flight.returnFlight
                                  ? calculatePassengerPrice(passenger, booking.flight.returnFlight)
                                  : 0),
                            )}
                          </Text>
                        </Group>
                      </Group>
                      <Group gap="xl">
                        <Group gap="xs">
                          <Text c="dimmed" size="sm">
                            Age Category:
                          </Text>
                          <Text size="sm">{passenger.ageCategory}</Text>
                        </Group>
                        <Group gap="xs">
                          <Text c="dimmed" size="sm">
                            Date of Birth:
                          </Text>
                          <Text size="sm">{formatDateTime(passenger.dob)}</Text>
                        </Group>
                        {isRoundTrip && (
                          <>
                            <Group gap="xs">
                              <Text c="dimmed" size="sm">
                                Outbound Price:
                              </Text>
                              <Text size="sm">
                                {formatPrice(calculatePassengerPrice(passenger, booking.flight))}
                              </Text>
                            </Group>
                            <Group gap="xs">
                              <Text c="dimmed" size="sm">
                                Return Price:
                              </Text>
                              <Text size="sm">
                                {formatPrice(
                                  booking.flight.returnFlight
                                    ? calculatePassengerPrice(
                                        passenger,
                                        booking.flight.returnFlight,
                                      )
                                    : 0,
                                )}
                              </Text>
                            </Group>
                          </>
                        )}
                      </Group>
                    </Paper>
                  ))}
                </Stack>
              </Card>
            </Stack>
          </Grid.Col>

          <Grid.Col span={4}>
            <Stack gap="md">
              {/* Booking Summary */}
              <Card withBorder>
                <Title order={3} mb="lg">
                  Booking Summary
                </Title>
                <Stack gap="xs">
                  <Group justify="space-between">
                    <Text c="dimmed">Booking Status:</Text>
                    <Badge color={booking.status === "CANCELLED" ? "red" : "green"}>
                      {booking.status}
                    </Badge>
                  </Group>
                  <Group justify="space-between">
                    <Text c="dimmed">Booking Date:</Text>
                    <Text>{formatDateTime(booking.bookingDate)}</Text>
                  </Group>
                  <Group justify="space-between">
                    <Text c="dimmed">Booking ID:</Text>
                    <Text>{booking.id}</Text>
                  </Group>
                  <Group justify="space-between">
                    <Text c="dimmed">Number of Passengers:</Text>
                    <Text>{booking.passengers.length}</Text>
                  </Group>
                  {booking.status === "CANCELLED" && (
                    <>
                      <Divider my="xs" />
                      <Group justify="space-between">
                        <Text c="dimmed">Refund Amount:</Text>
                        <Text fw={500} c="red">
                          {formatPrice(booking.refundAmount || 0)}
                        </Text>
                      </Group>
                    </>
                  )}
                </Stack>
              </Card>

              {/* Payment Information */}
              <Card withBorder>
                <Title order={3} mb="lg">
                  Payment Information
                </Title>
                <Stack gap="md">
                  <Group gap="xs">
                    <CreditCardIcon size={16} />
                    <Text>Payment Method: {booking.payment?.method}</Text>
                  </Group>
                  <Group gap="xs">
                    <CalendarIcon size={16} />
                    <Text>
                      Payment Date: {formatDateTime(new Date(booking.payment?.paymentDate ?? ""))}
                    </Text>
                  </Group>
                  <Divider />
                  <Group justify="space-between">
                    <Text fw={500}>Total Amount:</Text>
                    <Text size="xl" fw={700}>
                      {formatPrice(booking.totalPrice)}
                    </Text>
                  </Group>
                </Stack>
              </Card>
            </Stack>
          </Grid.Col>
        </Grid>
      </Stack>
    </Container>
  );
}
