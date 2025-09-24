import {
  Button,
  Container,
  Grid,
  Group,
  NumberInput,
  Paper,
  Select,
  TextInput,
  Title,
  Switch,
  Box,
} from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import { type ActionFunctionArgs, json, redirect } from "@remix-run/node";
import { useFetcher, useLoaderData, useNavigate } from "@remix-run/react";
import { ArrowLeft } from "lucide-react";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/misc.server";
import { type inferErrors, validateAction } from "~/utils/validation";
import { useEffect, useState } from "react";

const CreateFlightSchema = z
  .object({
    flightNo: z
      .string()
      .min(2, "Flight number must be at least 2 characters")
      .max(10, "Flight number must be less than 10 characters"),
    departureTime: z.string().datetime("Invalid departure time"),
    arrivalTime: z.string().datetime("Invalid arrival time"),
    departureCity: z.string().min(2, "Departure city is required"),
    arrivalCity: z.string().min(2, "Arrival city is required"),
    duration: z.string().transform((val) => Number.parseInt(val, 10)),
    economyPrice: z
      .string()
      .min(1, "Economy price is required")
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      }),
    businessPrice: z
      .string()
      .min(1, "Business price is required")
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      }),
    firstClassPrice: z
      .string()
      .min(1, "First class price is required")
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      }),
    economySeats: z.string().transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    }),
    businessSeats: z.string().transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    }),
    firstClassSeats: z.string().transform((val) => {
      const parsed = Number.parseInt(val, 10);
      if (Number.isNaN(parsed)) {
        throw new Error("Invalid number");
      }
      return parsed;
    }),
    airlineId: z.string().min(1, "Airline is required"),
    isRoundTrip: z.string().transform((val) => val === "true"),
    returnFlightNo: z.string().optional(),
    returnDepartureTime: z.string().datetime("Invalid return departure time").optional(),
    returnArrivalTime: z.string().datetime("Invalid return arrival time").optional(),
    returnEconomySeats: z
      .string()
      .transform((val) => {
        const parsed = Number.parseInt(val, 10);
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid number");
        }
        return parsed;
      })
      .optional(),
    returnBusinessSeats: z
      .string()
      .transform((val) => {
        const parsed = Number.parseInt(val, 10);
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid number");
        }
        return parsed;
      })
      .optional(),
    returnFirstClassSeats: z
      .string()
      .transform((val) => {
        const parsed = Number.parseInt(val, 10);
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid number");
        }
        return parsed;
      })
      .optional(),
    returnEconomyPrice: z
      .string()
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      })
      .optional(),
    returnBusinessPrice: z
      .string()
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      })
      .optional(),
    returnFirstClassPrice: z
      .string()
      .transform((val) => {
        const parsed = Number.parseFloat(val.replace(/[^0-9.-]+/g, ""));
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid price");
        }
        return parsed;
      })
      .optional(),
    returnDuration: z
      .string()
      .transform((val) => {
        if (!val) {
          return undefined;
        }
        const parsed = Number.parseInt(val, 10);
        if (Number.isNaN(parsed)) {
          throw new Error("Invalid number");
        }
        return parsed;
      })
      .optional(),
    airplaneModelId: z.string().min(1, "Airplane model is required"),
    returnAirplaneModelId: z.string().min(1, "Return airplane model is required").optional(),
  })
  .refine(
    (data) => {
      const departure = new Date(data.departureTime);
      const arrival = new Date(data.arrivalTime);
      return arrival > departure;
    },
    {
      message: "Arrival time must be after departure time",
      path: ["arrivalTime"],
    },
  )
  .refine(
    (data) => {
      return data.departureCity.toLowerCase() !== data.arrivalCity.toLowerCase();
    },
    {
      message: "Departure and arrival cities cannot be the same",
      path: ["arrivalCity"],
    },
  )
  .refine(
    (data) => {
      if (!data.isRoundTrip) {
        return true;
      }
      if (!data.returnFlightNo || !data.returnDepartureTime || !data.returnArrivalTime) {
        return false;
      }
      const returnDeparture = new Date(data.returnDepartureTime);
      const arrival = new Date(data.arrivalTime);
      return returnDeparture > arrival;
    },
    {
      message: "Return departure must be after arrival",
      path: ["returnDepartureTime"],
    },
  )
  .refine(
    (data) => {
      if (!data.isRoundTrip) {
        return true;
      }
      if (!data.returnFlightNo || !data.returnDepartureTime || !data.returnArrivalTime) {
        return false;
      }
      const returnDeparture = new Date(data.returnDepartureTime);
      const returnArrival = new Date(data.returnArrivalTime);
      return returnArrival > returnDeparture;
    },
    {
      message: "Return arrival must be after return departure",
      path: ["returnArrivalTime"],
    },
  );

interface ActionData {
  fieldErrors?: inferErrors<typeof CreateFlightSchema>;
  success: boolean;
}

export async function loader() {
  const [airlines, airplaneModels] = await Promise.all([
    db.airline.findMany({
      orderBy: { name: "asc" },
    }),
    db.airPlaneModel.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  return json({ airlines, airplaneModels });
}

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, CreateFlightSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  try {
    // Create outbound flight
    const outboundFlight = await db.flight.create({
      data: {
        flightNo: fields.flightNo,
        departureTime: new Date(fields.departureTime),
        arrivalTime: new Date(fields.arrivalTime),
        departureCity: fields.departureCity,
        arrivalCity: fields.arrivalCity,
        duration: fields.duration,
        economyPrice: fields.economyPrice,
        businessPrice: fields.businessPrice,
        firstClassPrice: fields.firstClassPrice,
        economySeats: fields.economySeats,
        businessSeats: fields.businessSeats,
        firstClassSeats: fields.firstClassSeats,
        availableEconomySeats: fields.economySeats,
        availableBusinessSeats: fields.businessSeats,
        availableFirstClassSeats: fields.firstClassSeats,
        isRoundTrip: fields.isRoundTrip,
        airline: {
          connect: {
            id: fields.airlineId,
          },
        },
        airplaneModel: {
          connect: {
            id: fields.airplaneModelId,
          },
        },
      },
    });

    // If round trip, create return flight
    if (
      fields.isRoundTrip &&
      fields.returnFlightNo &&
      fields.returnDepartureTime &&
      fields.returnArrivalTime &&
      fields.returnEconomySeats &&
      fields.returnBusinessSeats &&
      fields.returnFirstClassSeats &&
      fields.returnEconomyPrice &&
      fields.returnBusinessPrice &&
      fields.returnFirstClassPrice &&
      fields.returnDuration &&
      fields.returnAirplaneModelId
    ) {
      const returnFlight = await db.flight.create({
        data: {
          flightNo: fields.returnFlightNo,
          departureTime: new Date(fields.returnDepartureTime),
          arrivalTime: new Date(fields.returnArrivalTime),
          departureCity: fields.arrivalCity,
          arrivalCity: fields.departureCity,
          duration: fields.returnDuration,
          economyPrice: fields.returnEconomyPrice,
          businessPrice: fields.returnBusinessPrice,
          firstClassPrice: fields.returnFirstClassPrice,
          economySeats: fields.returnEconomySeats,
          businessSeats: fields.returnBusinessSeats,
          firstClassSeats: fields.returnFirstClassSeats,
          availableEconomySeats: fields.returnEconomySeats,
          availableBusinessSeats: fields.returnBusinessSeats,
          availableFirstClassSeats: fields.returnFirstClassSeats,
          isRoundTrip: true,
          airline: {
            connect: {
              id: fields.airlineId,
            },
          },
          airplaneModel: {
            connect: {
              id: fields.returnAirplaneModelId,
            },
          },
        },
      });

      // Link the flights together
      await db.flight.update({
        where: { id: outboundFlight.id },
        data: {
          returnFlightId: returnFlight.id,
        },
      });
    }

    return redirectWithSuccess("/admin/flights", "Flight(s) created successfully");
  } catch (error) {
    console.error(error);
    return badRequest<ActionData>({ fieldErrors: {}, success: false });
  }
}

export default function NewFlight() {
  const fetcher = useFetcher<ActionData>();
  const { airlines, airplaneModels } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const isSubmitting = fetcher.state !== "idle";

  const [departureTime, setDepartureTime] = useState<Date | null>(null);
  const [arrivalTime, setArrivalTime] = useState<Date | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [returnDepartureTime, setReturnDepartureTime] = useState<Date | null>(null);
  const [returnArrivalTime, setReturnArrivalTime] = useState<Date | null>(null);
  const [returnDuration, setReturnDuration] = useState<number | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [economySeats, setEconomySeats] = useState<number | null>(null);
  const [businessSeats, setBusinessSeats] = useState<number | null>(null);
  const [firstClassSeats, setFirstClassSeats] = useState<number | null>(null);
  const [selectedReturnModelId, setSelectedReturnModelId] = useState<string | null>(null);
  const [returnEconomySeats, setReturnEconomySeats] = useState<number | null>(null);
  const [returnBusinessSeats, setReturnBusinessSeats] = useState<number | null>(null);
  const [returnFirstClassSeats, setReturnFirstClassSeats] = useState<number | null>(null);

  useEffect(() => {
    if (departureTime && arrivalTime && arrivalTime > departureTime) {
      const durationInMinutes = Math.round(
        (arrivalTime.getTime() - departureTime.getTime()) / (1000 * 60),
      );
      setDuration(durationInMinutes);
    } else {
      setDuration(null);
    }
  }, [departureTime, arrivalTime]);

  useEffect(() => {
    if (returnDepartureTime && returnArrivalTime && returnArrivalTime > returnDepartureTime) {
      const durationInMinutes = Math.round(
        (returnArrivalTime.getTime() - returnDepartureTime.getTime()) / (1000 * 60),
      );
      setReturnDuration(durationInMinutes);
    } else {
      setReturnDuration(null);
    }
  }, [returnDepartureTime, returnArrivalTime]);

  useEffect(() => {
    if (selectedModelId) {
      const selectedModel = airplaneModels.find((model) => model.id === selectedModelId);
      if (selectedModel) {
        setEconomySeats(selectedModel.economySeats);
        setBusinessSeats(selectedModel.businessSeats);
        setFirstClassSeats(selectedModel.firstClassSeats);
      }
    }
  }, [selectedModelId, airplaneModels]);

  useEffect(() => {
    if (selectedReturnModelId) {
      const selectedModel = airplaneModels.find((model) => model.id === selectedReturnModelId);
      if (selectedModel) {
        setReturnEconomySeats(selectedModel.economySeats);
        setReturnBusinessSeats(selectedModel.businessSeats);
        setReturnFirstClassSeats(selectedModel.firstClassSeats);
      }
    }
  }, [selectedReturnModelId, airplaneModels]);

  return (
    <Container size="md" py="xl">
      <Group mb="lg">
        <Button variant="subtle" leftSection={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Group>

      <Paper withBorder p="md">
        <Title order={2} mb="lg">
          Add New Flight
        </Title>

        <fetcher.Form method="post">
          <Switch
            label="Round Trip"
            checked={isRoundTrip}
            onChange={(event) => setIsRoundTrip(event.currentTarget.checked)}
            mb="md"
          />
          <input type="hidden" name="isRoundTrip" value={isRoundTrip.toString()} />

          <Grid>
            <Grid.Col span={6}>
              <Select
                label="Airline"
                name="airlineId"
                data={airlines?.map((airline) => ({
                  value: airline.id,
                  label: airline.name,
                }))}
                error={fetcher.data?.fieldErrors?.airlineId}
                required
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <Select
                label="Airplane Model"
                name="airplaneModelId"
                data={airplaneModels?.map((model) => ({
                  value: model.id,
                  label: model.name,
                }))}
                error={fetcher.data?.fieldErrors?.airplaneModelId}
                value={selectedModelId}
                onChange={(value) => setSelectedModelId(value)}
                required
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <TextInput
                label="Flight Number"
                name="flightNo"
                placeholder="e.g., FL123"
                error={fetcher.data?.fieldErrors?.flightNo}
                required
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <DateTimePicker
                label="Departure Time"
                name="departureTime"
                error={fetcher.data?.fieldErrors?.departureTime}
                onChange={setDepartureTime}
                minDate={new Date()}
                required
                valueFormat="DD MMM YYYY hh:mm A"
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <DateTimePicker
                label="Arrival Time"
                name="arrivalTime"
                error={fetcher.data?.fieldErrors?.arrivalTime}
                onChange={setArrivalTime}
                minDate={departureTime ?? undefined}
                required
                valueFormat="DD MMM YYYY hh:mm A"
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <TextInput
                label="Departure City"
                name="departureCity"
                error={fetcher.data?.fieldErrors?.departureCity}
                required
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <TextInput
                label="Arrival City"
                name="arrivalCity"
                error={fetcher.data?.fieldErrors?.arrivalCity}
                required
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <NumberInput
                label="Duration (minutes)"
                value={duration ?? undefined}
                disabled
                hideControls
              />
              <input type="hidden" name="duration" value={duration ?? ""} />
            </Grid.Col>
            <Grid.Col span={6}>
              <NumberInput
                label="Economy Seats"
                name="economySeats"
                min={0}
                error={fetcher.data?.fieldErrors?.economySeats}
                value={economySeats ?? undefined}
                disabled
                required
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <NumberInput
                label="Business Seats"
                name="businessSeats"
                min={0}
                error={fetcher.data?.fieldErrors?.businessSeats}
                value={businessSeats ?? undefined}
                disabled
                required
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <NumberInput
                label="First Class Seats"
                name="firstClassSeats"
                min={0}
                error={fetcher.data?.fieldErrors?.firstClassSeats}
                value={firstClassSeats ?? undefined}
                disabled
                required
              />
            </Grid.Col>

            <Grid.Col span={4}>
              <NumberInput
                label="Economy Price"
                name="economyPrice"
                min={0}
                prefix="$"
                decimalScale={2}
                error={fetcher.data?.fieldErrors?.economyPrice}
                required
              />
            </Grid.Col>
            <Grid.Col span={4}>
              <NumberInput
                label="Business Price"
                name="businessPrice"
                min={0}
                prefix="$"
                decimalScale={2}
                error={fetcher.data?.fieldErrors?.businessPrice}
                required
              />
            </Grid.Col>
            <Grid.Col span={4}>
              <NumberInput
                label="First Class Price"
                name="firstClassPrice"
                min={0}
                prefix="$"
                decimalScale={2}
                error={fetcher.data?.fieldErrors?.firstClassPrice}
                required
              />
            </Grid.Col>

            <input type="hidden" name="economySeats" value={economySeats ?? ""} />
            <input type="hidden" name="businessSeats" value={businessSeats ?? ""} />
            <input type="hidden" name="firstClassSeats" value={firstClassSeats ?? ""} />
          </Grid>

          {isRoundTrip && (
            <Box mt={48}>
              <Title order={3} mb="md">
                Return Flight Details
              </Title>
              <Grid>
                <Grid.Col span={6}>
                  <TextInput
                    label="Return Flight Number"
                    name="returnFlightNo"
                    placeholder="e.g., FL124"
                    error={fetcher.data?.fieldErrors?.returnFlightNo}
                    required
                  />
                </Grid.Col>
                <Grid.Col span={6}>
                  <Select
                    label="Return Airplane Model"
                    name="returnAirplaneModelId"
                    data={airplaneModels?.map((model) => ({
                      value: model.id,
                      label: model.name,
                    }))}
                    error={fetcher.data?.fieldErrors?.returnAirplaneModelId}
                    value={selectedReturnModelId}
                    onChange={(value) => setSelectedReturnModelId(value)}
                    required
                  />
                </Grid.Col>

                <Grid.Col span={6}>
                  <DateTimePicker
                    label="Return Departure Time"
                    name="returnDepartureTime"
                    error={fetcher.data?.fieldErrors?.returnDepartureTime}
                    onChange={setReturnDepartureTime}
                    minDate={arrivalTime ?? undefined}
                    required
                    valueFormat="DD MMM YYYY hh:mm A"
                  />
                </Grid.Col>
                <Grid.Col span={6}>
                  <DateTimePicker
                    label="Return Arrival Time"
                    name="returnArrivalTime"
                    error={fetcher.data?.fieldErrors?.returnArrivalTime}
                    onChange={setReturnArrivalTime}
                    minDate={returnDepartureTime ?? undefined}
                    required
                    valueFormat="DD MMM YYYY hh:mm A"
                  />
                </Grid.Col>

                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Economy Seats"
                    name="returnEconomySeats"
                    min={0}
                    error={fetcher.data?.fieldErrors?.returnEconomySeats}
                    value={returnEconomySeats ?? undefined}
                    disabled
                    required
                  />
                </Grid.Col>
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Business Seats"
                    name="returnBusinessSeats"
                    min={0}
                    error={fetcher.data?.fieldErrors?.returnBusinessSeats}
                    value={returnBusinessSeats ?? undefined}
                    disabled
                    required
                  />
                </Grid.Col>
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return First Class Seats"
                    name="returnFirstClassSeats"
                    min={0}
                    error={fetcher.data?.fieldErrors?.returnFirstClassSeats}
                    value={returnFirstClassSeats ?? undefined}
                    disabled
                    required
                  />
                </Grid.Col>

                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Economy Price"
                    name="returnEconomyPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnEconomyPrice}
                    required
                  />
                </Grid.Col>
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Business Price"
                    name="returnBusinessPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnBusinessPrice}
                    required
                  />
                </Grid.Col>
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return First Class Price"
                    name="returnFirstClassPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnFirstClassPrice}
                    required
                  />
                </Grid.Col>

                <Grid.Col span={12}>
                  <NumberInput
                    label="Return Duration (minutes)"
                    value={returnDuration ?? undefined}
                    disabled
                    hideControls
                  />
                  <input type="hidden" name="returnDuration" value={returnDuration ?? ""} />
                </Grid.Col>

                <input type="hidden" name="returnEconomySeats" value={returnEconomySeats ?? ""} />
                <input type="hidden" name="returnBusinessSeats" value={returnBusinessSeats ?? ""} />
                <input
                  type="hidden"
                  name="returnFirstClassSeats"
                  value={returnFirstClassSeats ?? ""}
                />
              </Grid>
            </Box>
          )}

          <Group justify="flex-end" mt="xl">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={!duration}>
              Create Flight
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
