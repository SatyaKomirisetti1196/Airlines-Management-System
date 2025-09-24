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
  TextInput,
  Title,
} from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import type { Prisma } from "@prisma/client";
import { type LoaderFunctionArgs, json } from "@remix-run/node";
import { Link, useLoaderData, useSearchParams } from "@remix-run/react";
import { CalendarIcon, ClockIcon, CreditCardIcon, Plane, Users } from "lucide-react";
import { db } from "~/lib/prisma.server";
import { formatDateTime, formatPrice } from "~/utils/misc";
import { useDebounce } from "~/utils/hooks/use-debounce";
import React from "react";

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const departureCity = url.searchParams.get("departureCity");
  const arrivalCity = url.searchParams.get("arrivalCity");
  const departureDate = url.searchParams.get("departureDate");
  const showRoundTrip = url.searchParams.get("showRoundTrip") === "true";

  const where: Prisma.FlightWhereInput = {};

  if (departureCity) {
    where.departureCity = {
      contains: departureCity,
      mode: "insensitive" as Prisma.QueryMode,
    };
  }

  if (arrivalCity) {
    where.arrivalCity = {
      contains: arrivalCity,
      mode: "insensitive" as Prisma.QueryMode,
    };
  }

  if (departureDate) {
    where.departureTime = {
      gte: new Date(departureDate),
      lt: new Date(new Date(departureDate).setDate(new Date(departureDate).getDate() + 1)),
    };
  }

  const flights = await db.flight.findMany({
    where,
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
      departureTime: "asc",
    },
  });

  const organizedFlights = flights.reduce(
    (acc, flight) => {
      const isPartOfRoundTrip = flights.some(
        (f) =>
          (f.flightNo === flight.flightNo && f.returnFlightId) ||
          f.returnFlight?.flightNo === flight.flightNo,
      );

      if (isPartOfRoundTrip) {
        const outboundFlight = flights.find((f) => f.returnFlight?.flightNo === flight.flightNo);
        if (!outboundFlight) {
          const returnFlight = flights.find((f) => f.flightNo === flight.returnFlight?.flightNo);
          if (returnFlight) {
            acc.push({
              ...flight,
              isRoundTrip: true,
              returnFlight,
            });
          }
        }
      } else if (!showRoundTrip) {
        acc.push(flight);
      }

      return acc;
    },
    [] as typeof flights,
  );

  return json({ flights: organizedFlights });
}

type LoaderData = typeof loader;

export default function FlightsPage() {
  const { flights } = useLoaderData<LoaderData>();
  const [searchParams, setSearchParams] = useSearchParams();

  // Local state for input fields
  const [departureCityInput, setDepartureCityInput] = React.useState(
    searchParams.get("departureCity") || "",
  );
  const [arrivalCityInput, setArrivalCityInput] = React.useState(
    searchParams.get("arrivalCity") || "",
  );

  // Debounced handlers
  const debouncedSetDepartureCity = useDebounce((value: string) => {
    handleSearch("departureCity", value || null);
  }, 300);
  const debouncedSetArrivalCity = useDebounce((value: string) => {
    handleSearch("arrivalCity", value || null);
  }, 300);

  React.useEffect(() => {
    setDepartureCityInput(searchParams.get("departureCity") || "");
  }, [searchParams.get("departureCity")]);
  React.useEffect(() => {
    setArrivalCityInput(searchParams.get("arrivalCity") || "");
  }, [searchParams.get("arrivalCity")]);

  const handleSearch = (key: string, value: string | null) => {
    const newSearchParams = new URLSearchParams(searchParams);
    if (value) {
      newSearchParams.set(key, value);
    } else {
      newSearchParams.delete(key);
    }
    setSearchParams(newSearchParams);
  };

  return (
    <Container size="xl" py="xl">
      <Group justify="space-between" mb="lg">
        <Title order={2}>Search Flights</Title>
      </Group>

      <Paper withBorder p="md" mb="xl">
        <Grid>
          <Grid.Col span={3}>
            <TextInput
              label="From"
              placeholder="Enter departure city"
              value={departureCityInput}
              onChange={(event) => {
                setDepartureCityInput(event.currentTarget.value);
                debouncedSetDepartureCity(event.currentTarget.value);
              }}
            />
          </Grid.Col>
          <Grid.Col span={3}>
            <TextInput
              label="To"
              placeholder="Enter arrival city"
              value={arrivalCityInput}
              onChange={(event) => {
                setArrivalCityInput(event.currentTarget.value);
                debouncedSetArrivalCity(event.currentTarget.value);
              }}
            />
          </Grid.Col>
          <Grid.Col span={3}>
            <DateTimePicker
              label="Departure Date"
              placeholder="Pick date and time"
              value={
                searchParams.get("departureDate")
                  ? new Date(searchParams.get("departureDate")!)
                  : null
              }
              onChange={(date: Date | null) =>
                handleSearch("departureDate", date?.toISOString() || null)
              }
              clearable
            />
          </Grid.Col>
          <Grid.Col span={3}>
            <Text size="sm" mb={8}>
              Flight Type
            </Text>
            <Button.Group>
              <Button
                variant={!searchParams.get("showRoundTrip") ? "filled" : "light"}
                size="sm"
                onClick={() => handleSearch("showRoundTrip", null)}
              >
                All Flights
              </Button>
              <Button
                variant={searchParams.get("showRoundTrip") === "true" ? "filled" : "light"}
                size="sm"
                onClick={() => handleSearch("showRoundTrip", "true")}
              >
                Round Trip Only
              </Button>
            </Button.Group>
          </Grid.Col>
        </Grid>
      </Paper>

      <Stack gap="md">
        {flights.length === 0 ? (
          <Paper withBorder p="xl" ta="center">
            <Text c="dimmed">No flights found matching your search criteria.</Text>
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
                <Button
                  component={Link}
                  to={`/flights/${flight.id}/booking`}
                  variant="filled"
                  size="sm"
                  disabled={
                    flight.availableEconomySeats === 0 &&
                    flight.availableBusinessSeats === 0 &&
                    flight.availableFirstClassSeats === 0
                  }
                >
                  {flight.availableEconomySeats === 0 &&
                  flight.availableBusinessSeats === 0 &&
                  flight.availableFirstClassSeats === 0
                    ? "Sold Out"
                    : "Book Now"}
                </Button>
              </Group>

              <Stack gap="lg">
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
