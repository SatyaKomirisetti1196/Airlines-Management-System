import {
  Badge,
  Button,
  Card,
  Container,
  Grid,
  Group,
  Modal,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { type LoaderFunctionArgs, json, type ActionFunctionArgs, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { CalendarIcon, CreditCardIcon, Eye, Plane, UserIcon, XCircle } from "lucide-react";
import { useDisclosure } from "@mantine/hooks";
import { db } from "~/lib/prisma.server";
import { requireUserId } from "~/lib/session.server";
import { formatDateTime, formatPrice } from "~/utils/misc";
import * as React from "react";

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await requireUserId(request);

  const bookings = await db.booking.findMany({
    where: {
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
    orderBy: {
      bookingDate: "desc",
    },
  });

  return json({ bookings });
}

function calculateRefundAmount(bookingDate: Date, flightDate: Date, totalPrice: number) {
  const daysUntilFlight = Math.ceil(
    (flightDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
  );

  const hoursFromBooking = Math.ceil(
    (new Date().getTime() - bookingDate.getTime()) / (1000 * 60 * 60),
  );

  // Full refund if cancelling within 24 hours of booking
  if (hoursFromBooking <= 24) {
    return totalPrice;
  }

  // No refund if less than 24 hours before flight
  if (daysUntilFlight <= 1) {
    return 0;
  }

  // Full refund if more than 30 days before flight
  if (daysUntilFlight > 30) {
    return totalPrice;
  }

  // 75% refund if 15-30 days before flight
  if (daysUntilFlight > 15) {
    return totalPrice * 0.75;
  }

  // 25% refund if 7-15 days before flight
  if (daysUntilFlight > 7) {
    return totalPrice * 0.25;
  }

  // No refund if within 7 days (but more than 24 hours)
  return 0;
}

function getRefundCase(bookingDate: Date, flightDate: Date) {
  const daysUntilFlight = Math.ceil(
    (flightDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
  );

  const hoursFromBooking = Math.ceil(
    (new Date().getTime() - bookingDate.getTime()) / (1000 * 60 * 60),
  );

  if (hoursFromBooking <= 24) {
    return "within24HoursOfBooking";
  }
  if (daysUntilFlight <= 1) {
    return "lessThan24Hours";
  }
  if (daysUntilFlight > 30) {
    return "moreThan30Days";
  }
  if (daysUntilFlight > 15) {
    return "between15And30Days";
  }
  if (daysUntilFlight > 7) {
    return "between7And15Days";
  }
  return "lessThan7Days";
}

export async function action({ request }: ActionFunctionArgs) {
  const userId = await requireUserId(request);
  const formData = await request.formData();
  const bookingId = formData.get("bookingId");
  const intent = formData.get("intent");

  if (intent === "cancel" && bookingId) {
    const booking = await db.booking.findFirst({
      where: {
        id: bookingId.toString(),
        userId, // Ensure the booking belongs to the user
      },
      include: {
        flight: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    // Check if cancellation is allowed
    const daysUntilFlight = Math.ceil(
      (new Date(booking.flight.departureTime).getTime() - new Date().getTime()) /
        (1000 * 60 * 60 * 24),
    );

    if (daysUntilFlight <= 1) {
      throw new Error("Cannot cancel flights less than 24 hours before departure");
    }

    // Calculate refund amount
    const refundAmount = calculateRefundAmount(
      new Date(booking.bookingDate),
      new Date(booking.flight.departureTime),
      booking.totalPrice,
    );

    // Update booking status
    await db.booking.update({
      where: { id: bookingId.toString() },
      data: {
        status: "CANCELLED",
        refundAmount,
      },
    });

    return redirect("/bookings");
  }

  return null;
}

export default function BookingsPage() {
  const { bookings } = useLoaderData<typeof loader>();
  const [opened, { open, close }] = useDisclosure(false);
  const [selectedBooking, setSelectedBooking] = React.useState<(typeof bookings)[0] | null>(null);

  const handleCancelClick = (booking: (typeof bookings)[0]) => {
    setSelectedBooking(booking);
    open();
  };

  const canCancel = (flightDate: Date) => {
    const daysUntilFlight = Math.ceil(
      (flightDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
    );
    return daysUntilFlight > 1;
  };

  return (
    <Container size="xl" py="xl">
      <Title order={2} mb="lg">
        My Bookings
      </Title>

      <Modal opened={opened} onClose={close} title="Cancel Booking" size="lg">
        {selectedBooking && (
          <Stack>
            <Text>
              Flight: {selectedBooking.flight.departureCity} → {selectedBooking.flight.arrivalCity}
            </Text>
            <Text>Date: {formatDateTime(selectedBooking.flight.departureTime)}</Text>
            <Text>Booking Date: {formatDateTime(selectedBooking.bookingDate)}</Text>

            <Paper withBorder p="md" bg="gray.0">
              <Stack gap="xs">
                <Text fw={500}>Cancellation Policy:</Text>
                <Text size="sm">• Full refund if cancelled within 24 hours of booking</Text>
                <Text size="sm">• Full refund if cancelled more than 30 days before departure</Text>
                <Text size="sm">• 75% refund if cancelled 15-30 days before departure</Text>
                <Text size="sm">• 25% refund if cancelled 7-15 days before departure</Text>
                <Text size="sm">• No refund if cancelled within 7 days of departure</Text>
                <Text size="sm">• No refund if cancelled less than 24 hours before departure</Text>
              </Stack>
            </Paper>

            {canCancel(new Date(selectedBooking.flight.departureTime)) ? (
              <>
                <Paper withBorder p="md" bg="blue.0">
                  <Stack gap="xs">
                    <Text fw={500}>Your Case:</Text>
                    {(() => {
                      const refundCase = getRefundCase(
                        new Date(selectedBooking.bookingDate),
                        new Date(selectedBooking.flight.departureTime),
                      );
                      switch (refundCase) {
                        case "within24HoursOfBooking":
                          return (
                            <Text>
                              You are within 24 hours of booking - eligible for full refund
                            </Text>
                          );
                        case "moreThan30Days":
                          return (
                            <Text>
                              Your flight is more than 30 days away - eligible for full refund
                            </Text>
                          );
                        case "between15And30Days":
                          return (
                            <Text>Your flight is 15-30 days away - eligible for 75% refund</Text>
                          );
                        case "between7And15Days":
                          return (
                            <Text>Your flight is 7-15 days away - eligible for 25% refund</Text>
                          );
                        case "lessThan7Days":
                          return (
                            <Text>
                              Your flight is less than 7 days away - not eligible for refund
                            </Text>
                          );
                        default:
                          return null;
                      }
                    })()}
                  </Stack>
                </Paper>

                <Text fw={500}>
                  Refund Amount:{" "}
                  {formatPrice(
                    calculateRefundAmount(
                      new Date(selectedBooking.bookingDate),
                      new Date(selectedBooking.flight.departureTime),
                      selectedBooking.totalPrice,
                    ),
                  )}
                </Text>
                <Text size="sm" c="dimmed">
                  * Refund will be processed to your original payment method within 5-7 business
                  days
                </Text>
                <Group justify="flex-end" mt="md">
                  <Button variant="light" onClick={close}>
                    Keep Booking
                  </Button>
                  <Form method="post">
                    <input type="hidden" name="bookingId" value={selectedBooking.id} />
                    <input type="hidden" name="intent" value="cancel" />
                    <Button
                      color="red"
                      type="submit"
                      onClick={() => {
                        close();
                      }}
                    >
                      Confirm Cancellation
                    </Button>
                  </Form>
                </Group>
              </>
            ) : (
              <>
                <Text c="red" fw={500}>
                  This booking cannot be cancelled as it's less than 24 hours before departure.
                </Text>
                <Button variant="light" onClick={close} mt="md">
                  Close
                </Button>
              </>
            )}
          </Stack>
        )}
      </Modal>

      <Stack gap="md">
        {bookings.length === 0 ? (
          <Paper withBorder p="xl" ta="center">
            <Text c="dimmed">No bookings found. Book your first flight!</Text>
          </Paper>
        ) : (
          bookings.map((booking) => {
            const isRoundTrip = Boolean(booking.flight.returnFlight);
            return (
              <Card key={booking.id} withBorder>
                <Grid>
                  <Grid.Col span={9}>
                    <Group mb="xs">
                      <Badge variant="light" color="blue">
                        {booking.flight.airline.name}
                        {isRoundTrip && " (Round Trip)"}
                      </Badge>
                      <Badge variant="light">Flight #{booking.flight.flightNo}</Badge>
                      {isRoundTrip && booking.flight.returnFlight && (
                        <Badge variant="light">
                          Return #{booking.flight.returnFlight.flightNo}
                        </Badge>
                      )}
                      <Badge variant="light">
                        Booked on: {formatDateTime(booking.bookingDate)}
                      </Badge>
                      {booking.status === "CANCELLED" && (
                        <Badge variant="light" color="red">
                          Cancelled
                        </Badge>
                      )}
                    </Group>

                    <Stack gap="md">
                      {/* Outbound Flight */}
                      <div>
                        <Group mb="sm">
                          <Plane size={20} />
                          <Text fw={500} size="lg">
                            {isRoundTrip ? "Outbound: " : ""}
                            {booking.flight.departureCity} → {booking.flight.arrivalCity}
                          </Text>
                        </Group>

                        <Group gap="xl">
                          <Group gap="xs">
                            <CalendarIcon size={16} />
                            <Text size="sm">{formatDateTime(booking.flight.departureTime)}</Text>
                          </Group>
                        </Group>
                      </div>

                      {/* Return Flight */}
                      {isRoundTrip && booking.flight.returnFlight && (
                        <div>
                          <Group mb="sm">
                            <Plane size={20} style={{ transform: "scaleX(-1)" }} />
                            <Text fw={500} size="lg">
                              Return: {booking.flight.arrivalCity} → {booking.flight.departureCity}
                            </Text>
                          </Group>

                          <Group gap="xl">
                            <Group gap="xs">
                              <CalendarIcon size={16} />
                              <Text size="sm">
                                {formatDateTime(booking.flight.returnFlight.departureTime)}
                              </Text>
                            </Group>
                          </Group>
                        </div>
                      )}

                      <Group gap="xl">
                        <Group gap="xs">
                          <UserIcon size={16} />
                          <Text size="sm">Passengers: {booking.passengers.length}</Text>
                        </Group>
                        <Group gap="xs">
                          <CreditCardIcon size={16} />
                          <Text size="sm">Total: {formatPrice(booking.totalPrice)}</Text>
                        </Group>
                      </Group>

                      {booking.status === "CANCELLED" && (
                        <Text size="sm" c="dimmed">
                          Refund Amount: {formatPrice(booking.refundAmount || 0)}
                        </Text>
                      )}
                    </Stack>
                  </Grid.Col>

                  <Grid.Col span={3}>
                    <Group justify="flex-end" h="100%">
                      <Button
                        variant="light"
                        leftSection={<Eye size={16} />}
                        component={Link}
                        to={`/bookings/${booking.id}/view`}
                      >
                        View Details
                      </Button>
                      {booking.status !== "CANCELLED" && (
                        <Button
                          variant="light"
                          color="red"
                          leftSection={<XCircle size={16} />}
                          onClick={() => handleCancelClick(booking)}
                          disabled={!canCancel(new Date(booking.flight.departureTime))}
                        >
                          Cancel
                        </Button>
                      )}
                    </Group>
                  </Grid.Col>
                </Grid>
              </Card>
            );
          })
        )}
      </Stack>
    </Container>
  );
}
