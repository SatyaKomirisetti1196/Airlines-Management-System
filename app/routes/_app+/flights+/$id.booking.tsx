import {
  Accordion,
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Divider,
  Grid,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { type ActionFunctionArgs, type LoaderFunctionArgs, json, redirect } from "@remix-run/node";
import { Link, useFetcher, useLoaderData } from "@remix-run/react";
import { AlertCircle, ArrowLeftIcon, CalendarIcon, ClockIcon, Plane, UserPlus } from "lucide-react";
import * as React from "react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { requireUserId } from "~/lib/session.server";
import { AgeCategory, BookingStatus, PaymentMethod, SeatClass } from "~/utils/enums";
import { formatDateTime, formatPrice } from "~/utils/misc";
import { validateAction } from "~/utils/validation";

type Passenger = {
  firstName: string;
  lastName: string;
  dob: string;
  ageCategory: AgeCategory;
  seatClass: SeatClass;
};

const passengerSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  dob: z.string().transform((str) => new Date(str)),
  ageCategory: z.enum([AgeCategory.ADULT, AgeCategory.CHILD, AgeCategory.INFANT]),
  seatClass: z.enum([SeatClass.ECONOMY, SeatClass.BUSINESS, SeatClass.FIRST_CLASS]),
});

const bookingSchema = z
  .object({
    passengerCount: z.string().transform((val) => Number.parseInt(val, 10)),
    paymentMethod: z.nativeEnum(PaymentMethod),
  })
  .catchall(z.any())
  .transform((data) => {
    const passengerCount = Number(data.passengerCount);
    const passengers = [];

    for (let i = 0; i < passengerCount; i++) {
      if (
        data[`passengers[${i}].firstName`] &&
        data[`passengers[${i}].lastName`] &&
        data[`passengers[${i}].dob`] &&
        data[`passengers[${i}].ageCategory`] &&
        data[`passengers[${i}].seatClass`]
      ) {
        passengers.push({
          firstName: data[`passengers[${i}].firstName`],
          lastName: data[`passengers[${i}].lastName`],
          dob: new Date(data[`passengers[${i}].dob`]),
          ageCategory: data[`passengers[${i}].ageCategory`],
          seatClass: data[`passengers[${i}].seatClass`],
        });
      }
    }

    return {
      passengerCount,
      passengers,
      paymentMethod: data.paymentMethod,
    };
  });

type FieldErrors = {
  [K in `passengers[${number}].${keyof z.infer<typeof passengerSchema>}`]?: string;
} & {
  passengerCount?: string;
  paymentMethod?: string;
};

type ActionData = {
  fieldErrors?: FieldErrors;
  error?: string;
};

export async function loader({ params, request }: LoaderFunctionArgs) {
  const userId = await requireUserId(request);
  const flightId = params.id;

  if (!flightId) {
    throw new Response("Flight ID is required", { status: 400 });
  }

  const flight = await db.flight.findUnique({
    where: { id: flightId },
    include: {
      airline: true,
      returnFlight: {
        include: {
          airline: true,
        },
      },
    },
  });

  if (!flight) {
    throw new Response("Flight not found", { status: 404 });
  }

  const isRoundTrip = Boolean(flight.returnFlight);

  // Check available seats for both flights
  const hasAvailableSeats =
    (flight.availableEconomySeats > 0 ||
      flight.availableBusinessSeats > 0 ||
      flight.availableFirstClassSeats > 0) &&
    (!isRoundTrip ||
      (flight.returnFlight &&
        (flight.returnFlight.availableEconomySeats > 0 ||
          flight.returnFlight.availableBusinessSeats > 0 ||
          flight.returnFlight.availableFirstClassSeats > 0)));

  if (!hasAvailableSeats) {
    throw new Response("This flight is fully booked", { status: 400 });
  }

  const user = await db.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Response("User not found", { status: 404 });
  }

  return json({ flight, user });
}

export async function action({ request, params }: ActionFunctionArgs) {
  const userId = await requireUserId(request);
  const flightId = params.id;

  if (!flightId) {
    return json({ error: "Flight ID is required" }, { status: 400 });
  }

  const { fieldErrors, fields } = await validateAction(request, bookingSchema);

  if (fieldErrors) {
    return json<ActionData>({ fieldErrors }, { status: 400 });
  }

  if (!fields) {
    return json<ActionData>({ error: "Invalid form data" }, { status: 400 });
  }

  try {
    const flight = await db.flight.findUnique({
      where: { id: flightId },
      include: {
        returnFlight: true,
      },
    });

    if (!flight) {
      return json<ActionData>({ error: "Flight not found" }, { status: 404 });
    }

    // Filter out incomplete passenger data
    const validPassengers = fields.passengers.filter(
      (
        passenger,
      ): passenger is {
        firstName: string;
        lastName: string;
        dob: Date;
        ageCategory: AgeCategory;
        seatClass: SeatClass;
      } => {
        return (
          Boolean(passenger.firstName) &&
          Boolean(passenger.lastName) &&
          Boolean(passenger.dob) &&
          Boolean(passenger.ageCategory) &&
          Boolean(passenger.seatClass)
        );
      },
    );

    if (validPassengers.length === 0) {
      return json<ActionData>(
        { error: "At least one passenger with complete information is required" },
        { status: 400 },
      );
    }

    // Check seat availability for each class in both flights
    const passengersBySeatClass = validPassengers.reduce(
      (acc, passenger) => {
        acc[passenger.seatClass] = (acc[passenger.seatClass] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    // Validate outbound flight seats
    for (const [seatClass, count] of Object.entries(passengersBySeatClass)) {
      const availableSeats = getAvailableSeatsForClass(flight, seatClass);
      if (count > availableSeats) {
        return json<ActionData>(
          {
            error: `Not enough ${seatClass} seats available on outbound flight. Only ${availableSeats} seats remaining.`,
          },
          { status: 400 },
        );
      }
    }

    // Validate return flight seats if it's a round trip
    if (flight.returnFlight) {
      for (const [seatClass, count] of Object.entries(passengersBySeatClass)) {
        const availableSeats = getAvailableSeatsForClass(flight.returnFlight, seatClass);
        if (count > availableSeats) {
          return json<ActionData>(
            {
              error: `Not enough ${seatClass} seats available on return flight. Only ${availableSeats} seats remaining.`,
            },
            { status: 400 },
          );
        }
      }
    }

    // Calculate total price based on valid passengers only
    const totalPrice = validPassengers.reduce((sum, passenger) => {
      const outboundPrice = calculatePassengerPrice(passenger, flight);
      const returnPrice = flight.returnFlight
        ? calculatePassengerPrice(passenger, flight.returnFlight)
        : 0;
      return sum + outboundPrice + returnPrice;
    }, 0);

    // Create booking with payment and valid passengers
    const booking = await db.booking.create({
      data: {
        flight: { connect: { id: flightId } },
        user: { connect: { id: userId } },
        totalPrice,
        passengers: {
          create: validPassengers,
        },
        status: BookingStatus.CONFIRMED,
        payment: {
          create: {
            amount: totalPrice,
            method: fields.paymentMethod,
            user: { connect: { id: userId } },
          },
        },
      },
      include: {
        passengers: true,
        payment: true,
      },
    });

    // Update available seats for both flights
    await db.flight.update({
      where: { id: flightId },
      data: {
        availableEconomySeats: {
          decrement: validPassengers.filter((p) => p.seatClass === SeatClass.ECONOMY).length,
        },
        availableBusinessSeats: {
          decrement: validPassengers.filter((p) => p.seatClass === SeatClass.BUSINESS).length,
        },
        availableFirstClassSeats: {
          decrement: validPassengers.filter((p) => p.seatClass === SeatClass.FIRST_CLASS).length,
        },
      },
    });

    if (flight.returnFlight) {
      await db.flight.update({
        where: { id: flight.returnFlight.id },
        data: {
          availableEconomySeats: {
            decrement: validPassengers.filter((p) => p.seatClass === SeatClass.ECONOMY).length,
          },
          availableBusinessSeats: {
            decrement: validPassengers.filter((p) => p.seatClass === SeatClass.BUSINESS).length,
          },
          availableFirstClassSeats: {
            decrement: validPassengers.filter((p) => p.seatClass === SeatClass.FIRST_CLASS).length,
          },
        },
      });
    }

    return redirectWithSuccess(`/bookings/${booking.id}/view`, "Booking created successfully");
  } catch (err) {
    console.error("Booking creation failed:", err);
    return json<ActionData>({ error: "Failed to create booking" }, { status: 400 });
  }
}

function calculatePassengerPrice(
  passenger: {
    ageCategory: AgeCategory;
    seatClass: SeatClass;
  },
  flight: {
    economyPrice: number;
    businessPrice: number;
    firstClassPrice: number;
  },
) {
  let basePrice = 0;
  switch (passenger.seatClass) {
    case SeatClass.ECONOMY:
      basePrice = flight.economyPrice;
      break;
    case SeatClass.BUSINESS:
      basePrice = flight.businessPrice;
      break;
    case SeatClass.FIRST_CLASS:
      basePrice = flight.firstClassPrice;
      break;
  }

  switch (passenger.ageCategory) {
    case AgeCategory.CHILD:
      return basePrice * 0.75; // 25% discount
    case AgeCategory.INFANT:
      return basePrice * 0.1; // 90% discount
    default:
      return basePrice;
  }
}

function calculateAgeCategory(dob: Date): AgeCategory {
  const today = new Date();
  const birthDate = new Date(dob);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }

  if (age < 2) {
    return AgeCategory.INFANT;
  }
  if (age < 12) {
    return AgeCategory.CHILD;
  }

  return AgeCategory.ADULT;
}

function hasLimitedSeats(flight: {
  availableEconomySeats: number;
  availableBusinessSeats: number;
  availableFirstClassSeats: number;
}) {
  return (
    flight.availableEconomySeats < 10 ||
    flight.availableBusinessSeats < 10 ||
    flight.availableFirstClassSeats < 10
  );
}

function getAvailableSeatsForClass(
  flight: {
    availableEconomySeats: number;
    availableBusinessSeats: number;
    availableFirstClassSeats: number;
  },
  seatClass: string,
) {
  switch (seatClass) {
    case "ECONOMY":
      return flight.availableEconomySeats;
    case "BUSINESS":
      return flight.availableBusinessSeats;
    case "FIRST_CLASS":
      return flight.availableFirstClassSeats;
    default:
      return 0;
  }
}

export default function BookingPage() {
  const { flight } = useLoaderData<typeof loader>();
  const isRoundTrip = Boolean(flight.returnFlight);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = React.useState<PaymentMethod>(
    PaymentMethod.CREDIT_CARD,
  );
  const fetcher = useFetcher<ActionData>();

  const [passengers, setPassengers] = React.useState<Passenger[]>([
    {
      firstName: "",
      lastName: "",
      dob: "",
      ageCategory: AgeCategory.ADULT,
      seatClass: SeatClass.ECONOMY,
    },
  ]);

  const addPassenger = () => {
    setPassengers([
      ...passengers,
      {
        firstName: "",
        lastName: "",
        dob: "",
        ageCategory: AgeCategory.ADULT,
        seatClass: SeatClass.ECONOMY,
      },
    ]);
  };

  const updatePassenger = (index: number, field: string, value: string) => {
    const updatedPassengers = [...passengers];

    if (field === "dob" && value) {
      const dob = new Date(value);
      const ageCategory = calculateAgeCategory(dob);
      updatedPassengers[index] = {
        ...updatedPassengers[index],
        [field]: value,
        ageCategory, // Automatically set the age category
      };
    } else {
      updatedPassengers[index] = { ...updatedPassengers[index], [field]: value };
    }

    setPassengers(updatedPassengers);
  };

  // Group passengers by seat class
  const passengersBySeatClass = passengers.reduce(
    (acc, passenger) => {
      acc[passenger.seatClass] = (acc[passenger.seatClass] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  // Check if any seat class is overbooked
  const hasOverbookedClass = Object.entries(passengersBySeatClass).some(([seatClass, count]) => {
    const outboundSeats = getAvailableSeatsForClass(flight, seatClass);
    const returnSeats =
      isRoundTrip && flight.returnFlight
        ? getAvailableSeatsForClass(flight.returnFlight, seatClass)
        : Number.POSITIVE_INFINITY;
    return count > Math.min(outboundSeats, returnSeats);
  });

  return (
    <Container size="xl" py="xl">
      <Button component={Link} to="/flights" variant="subtle" size="sm">
        <ArrowLeftIcon size={16} />
      </Button>
      <Title order={2} mb="lg">
        Flight Booking {isRoundTrip && "(Round Trip)"}
      </Title>

      {/* Seat availability warnings */}
      <Stack gap="xs" mb="lg">
        {hasLimitedSeats(flight) && (
          <Alert color="yellow" icon={<AlertCircle size={16} />}>
            Limited seats available in outbound flight:
            {flight.availableEconomySeats < 10 && (
              <Text size="sm">• Economy: {flight.availableEconomySeats} seats remaining</Text>
            )}
            {flight.availableBusinessSeats < 10 && (
              <Text size="sm">• Business: {flight.availableBusinessSeats} seats remaining</Text>
            )}
            {flight.availableFirstClassSeats < 10 && (
              <Text size="sm">
                • First Class: {flight.availableFirstClassSeats} seats remaining
              </Text>
            )}
          </Alert>
        )}

        {isRoundTrip && flight.returnFlight && hasLimitedSeats(flight.returnFlight) && (
          <Alert color="yellow" icon={<AlertCircle size={16} />}>
            Limited seats available in return flight:
            {flight.returnFlight.availableEconomySeats < 10 && (
              <Text size="sm">
                • Economy: {flight.returnFlight.availableEconomySeats} seats remaining
              </Text>
            )}
            {flight.returnFlight.availableBusinessSeats < 10 && (
              <Text size="sm">
                • Business: {flight.returnFlight.availableBusinessSeats} seats remaining
              </Text>
            )}
            {flight.returnFlight.availableFirstClassSeats < 10 && (
              <Text size="sm">
                • First Class: {flight.returnFlight.availableFirstClassSeats} seats remaining
              </Text>
            )}
          </Alert>
        )}
      </Stack>

      <Grid>
        <Grid.Col span={8}>
          <fetcher.Form method="post">
            <Stack gap="lg">
              {/* Outbound Flight Card */}
              <Card withBorder>
                <Group mb="md">
                  <Badge variant="light" color="blue">
                    {flight.airline.name}
                  </Badge>
                  <Badge variant="light">Flight #{flight.flightNo}</Badge>
                </Group>

                <Group mb="sm">
                  <Plane size={20} />
                  <Text fw={500} size="lg">
                    {isRoundTrip ? "Outbound Flight: " : ""}
                    {flight.departureCity} → {flight.arrivalCity}
                  </Text>
                </Group>

                <Group gap="xl">
                  <Group gap="xs">
                    <CalendarIcon size={16} />
                    <Text size="sm">{formatDateTime(flight.departureTime)}</Text>
                  </Group>
                  <Group gap="xs">
                    <ClockIcon size={16} />
                    <Text size="sm">Duration: {flight.duration} minutes</Text>
                  </Group>
                </Group>
              </Card>

              {/* Return Flight Card */}
              {isRoundTrip && flight.returnFlight && (
                <Card withBorder>
                  <Group mb="md">
                    <Badge variant="light" color="blue">
                      {flight.returnFlight.airline.name}
                    </Badge>
                    <Badge variant="light">Flight #{flight.returnFlight.flightNo}</Badge>
                  </Group>

                  <Group mb="sm">
                    <Plane size={20} style={{ transform: "scaleX(-1)" }} />
                    <Text fw={500} size="lg">
                      Return Flight: {flight.arrivalCity} → {flight.departureCity}
                    </Text>
                  </Group>

                  <Group gap="xl">
                    <Group gap="xs">
                      <CalendarIcon size={16} />
                      <Text size="sm">{formatDateTime(flight.returnFlight.departureTime)}</Text>
                    </Group>
                    <Group gap="xs">
                      <ClockIcon size={16} />
                      <Text size="sm">Duration: {flight.returnFlight.duration} minutes</Text>
                    </Group>
                  </Group>
                </Card>
              )}

              <Paper withBorder p="md">
                <Stack gap="md">
                  <Group justify="space-between">
                    <Title order={3}>Passengers</Title>
                    <Button
                      size="sm"
                      variant="light"
                      leftSection={<UserPlus size={16} />}
                      onClick={addPassenger}
                      type="button"
                    >
                      Add Passenger
                    </Button>
                  </Group>

                  <input type="hidden" name="passengerCount" value={passengers.length} />

                  {passengers.map((passenger, index) => (
                    <Accordion
                      key={`passenger-${
                        // biome-ignore lint/suspicious/noArrayIndexKey: <explanation>
                        index
                      }`}
                      variant="contained"
                    >
                      <Accordion.Item value={`passenger-${index}`}>
                        <Accordion.Control>
                          {passenger.firstName || `Passenger ${index + 1}`}
                          {passenger.ageCategory && ` (${passenger.ageCategory})`}
                        </Accordion.Control>
                        <Accordion.Panel>
                          <Grid>
                            <Grid.Col span={6}>
                              <TextInput
                                label="First Name"
                                name={`passengers[${index}].firstName`}
                                value={passenger.firstName}
                                onChange={(e) =>
                                  updatePassenger(index, "firstName", e.target.value)
                                }
                                error={
                                  fetcher.data?.fieldErrors?.[`passengers[${index}].firstName`]
                                }
                              />
                            </Grid.Col>
                            <Grid.Col span={6}>
                              <TextInput
                                label="Last Name"
                                name={`passengers[${index}].lastName`}
                                value={passenger.lastName}
                                onChange={(e) => updatePassenger(index, "lastName", e.target.value)}
                                error={fetcher.data?.fieldErrors?.[`passengers[${index}].lastName`]}
                              />
                            </Grid.Col>
                            <Grid.Col span={4}>
                              <DateInput
                                label="Date of Birth"
                                name={`passengers[${index}].dob`}
                                value={passenger.dob ? new Date(passenger.dob) : null}
                                onChange={(date) =>
                                  updatePassenger(index, "dob", date?.toISOString() ?? "")
                                }
                                error={fetcher.data?.fieldErrors?.[`passengers[${index}].dob`]}
                                maxDate={new Date()}
                              />
                            </Grid.Col>
                            <Grid.Col span={4}>
                              <Text size="sm" mb={8}>
                                Age Category
                              </Text>
                              <Badge size="lg">
                                {passenger.ageCategory || "Select Date of Birth"}
                              </Badge>
                              {/* Hidden input to submit the age category */}
                              <input
                                type="hidden"
                                name={`passengers[${index}].ageCategory`}
                                value={passenger.ageCategory}
                              />
                            </Grid.Col>
                            <Grid.Col span={4}>
                              <Select
                                label="Seat Class"
                                name={`passengers[${index}].seatClass`}
                                data={Object.values(SeatClass)}
                                value={passenger.seatClass}
                                onChange={(value) =>
                                  updatePassenger(index, "seatClass", value ?? SeatClass.ECONOMY)
                                }
                                error={
                                  fetcher.data?.fieldErrors?.[`passengers[${index}].seatClass`]
                                }
                              />
                            </Grid.Col>
                          </Grid>
                        </Accordion.Panel>
                      </Accordion.Item>
                    </Accordion>
                  ))}
                </Stack>
              </Paper>

              <Paper withBorder p="md">
                <Title order={3} mb="md">
                  Payment Method
                </Title>
                <Stack gap="md">
                  <Select
                    data={Object.values(PaymentMethod)}
                    name="paymentMethod"
                    defaultValue={PaymentMethod.CREDIT_CARD}
                    error={fetcher.data?.fieldErrors?.paymentMethod}
                    onChange={(value) => setSelectedPaymentMethod(value as PaymentMethod)}
                  />

                  {passengers.length > 0 &&
                    (selectedPaymentMethod === PaymentMethod.CREDIT_CARD ||
                      selectedPaymentMethod === PaymentMethod.DEBIT_CARD) && (
                      <Grid>
                        <Grid.Col span={12}>
                          <TextInput
                            label="Card Number"
                            name="cardNumber"
                            placeholder="1234 5678 9012 3456"
                            required
                            maxLength={16}
                          />
                        </Grid.Col>
                        <Grid.Col span={6}>
                          <TextInput
                            label="Expiry Date"
                            name="expiryDate"
                            placeholder="MM/YY"
                            maxLength={5}
                            required
                          />
                        </Grid.Col>
                        <Grid.Col span={6}>
                          <TextInput
                            label="CVV"
                            name="cvv"
                            placeholder="123"
                            required
                            maxLength={3}
                          />
                        </Grid.Col>
                        <Grid.Col span={12}>
                          <TextInput
                            label="Card Holder Name"
                            name="cardHolderName"
                            placeholder="John Doe"
                            required
                          />
                        </Grid.Col>
                      </Grid>
                    )}
                </Stack>
              </Paper>

              {fetcher.data?.error && (
                <Alert color="red" icon={<AlertCircle size={16} />}>
                  {fetcher.data.error}
                </Alert>
              )}

              {hasOverbookedClass && (
                <Alert color="red" icon={<AlertCircle size={16} />}>
                  Not enough seats available in selected classes:
                  {Object.entries(passengersBySeatClass).map(([seatClass, count]) => {
                    const outboundSeats = getAvailableSeatsForClass(flight, seatClass);
                    const returnSeats =
                      isRoundTrip && flight.returnFlight
                        ? getAvailableSeatsForClass(flight.returnFlight, seatClass)
                        : Number.POSITIVE_INFINITY;
                    const availableSeats = Math.min(outboundSeats, returnSeats);

                    if (count > availableSeats) {
                      return (
                        <Text key={seatClass} size="sm">
                          • {seatClass}: Selected {count} passengers, but only {availableSeats}{" "}
                          seats available
                        </Text>
                      );
                    }
                    return null;
                  })}
                </Alert>
              )}

              <Group justify="flex-end">
                <Button type="submit" size="lg" loading={fetcher.state !== "idle"}>
                  Complete Booking
                </Button>
              </Group>
            </Stack>
          </fetcher.Form>
        </Grid.Col>

        <Grid.Col span={4}>
          <Card withBorder>
            <Title order={3} mb="md">
              Price Summary
            </Title>
            <Stack gap="xs">
              {passengers.map((passenger, index) => {
                const outboundPrice = calculatePassengerPrice(passenger, flight);
                const returnPrice =
                  isRoundTrip && flight.returnFlight
                    ? calculatePassengerPrice(passenger, flight.returnFlight)
                    : 0;
                const totalPrice = outboundPrice + returnPrice;

                return (
                  <Stack
                    key={`passenger-summary-${
                      // biome-ignore lint/suspicious/noArrayIndexKey: <explanation>
                      index
                    }`}
                    gap="xs"
                  >
                    <Text size="sm" fw={500}>
                      {passenger.firstName || `Passenger ${index + 1}`} ({passenger.ageCategory},{" "}
                      {passenger.seatClass}):
                    </Text>
                    {isRoundTrip ? (
                      <>
                        <Text size="sm" ml="md">
                          Outbound: {formatPrice(outboundPrice)}
                        </Text>
                        <Text size="sm" ml="md">
                          Return: {formatPrice(returnPrice)}
                        </Text>
                        <Text size="sm" fw={500}>
                          Subtotal: {formatPrice(totalPrice)}
                        </Text>
                      </>
                    ) : (
                      <Text fw={500}>{formatPrice(totalPrice)}</Text>
                    )}
                  </Stack>
                );
              })}
              <Divider my="sm" />
              <Group justify="space-between">
                <Text fw={500}>Total Price:</Text>
                <Text size="xl" fw={700}>
                  {formatPrice(
                    passengers.reduce((sum, passenger) => {
                      const outboundPrice = calculatePassengerPrice(passenger, flight);
                      const returnPrice =
                        isRoundTrip && flight.returnFlight
                          ? calculatePassengerPrice(passenger, flight.returnFlight)
                          : 0;
                      return sum + outboundPrice + returnPrice;
                    }, 0),
                  )}
                </Text>
              </Group>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Container>
  );
}
