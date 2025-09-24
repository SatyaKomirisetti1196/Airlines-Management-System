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
import dayjs from "dayjs";

const EditFlightSchema = z
  .object({
    id: z.string().min(1, "Flight ID is required"),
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
      .transform((val) => Number.parseInt(val, 10))
      .optional(),
    returnBusinessSeats: z
      .string()
      .transform((val) => Number.parseInt(val, 10))
      .optional(),
    returnFirstClassSeats: z
      .string()
      .transform((val) => Number.parseInt(val, 10))
      .optional(),
    returnEconomyPrice: z
      .string()
      .transform((val) => Number.parseFloat(val.replace(/[^0-9.-]+/g, "")))
      .optional(),
    returnBusinessPrice: z
      .string()
      .transform((val) => Number.parseFloat(val.replace(/[^0-9.-]+/g, "")))
      .optional(),
    returnFirstClassPrice: z
      .string()
      .transform((val) => Number.parseFloat(val.replace(/[^0-9.-]+/g, "")))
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
  );

interface ActionData {
  fieldErrors?: inferErrors<typeof EditFlightSchema>;
  success: boolean;
}

export async function loader({ params }: ActionFunctionArgs) {
  const id = params.id;

  if (!id) {
    return redirect("/admin/flights");
  }

  const flight = await db.flight.findUnique({
    where: { id },
    include: {
      returnFlight: {
        include: {
          airplaneModel: true,
        },
      },
      airplaneModel: true,
    },
  });

  if (!flight) {
    return redirect("/admin/flights");
  }

  const airlines = await db.airline.findMany({
    orderBy: { name: "asc" },
  });

  const airplaneModels = await db.airPlaneModel.findMany({
    orderBy: { name: "asc" },
  });

  return json({ airlines, flight, airplaneModels });
}

export async function action({ request }: ActionFunctionArgs) {
  const { fields, fieldErrors } = await validateAction(request, EditFlightSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const existingFlightWithNumber = await db.flight.findUnique({
    where: {
      flightNo: fields.flightNo,
      NOT: {
        id: fields.id,
      },
    },
  });

  if (existingFlightWithNumber) {
    return badRequest<ActionData>({
      fieldErrors: { flightNo: "Flight number already exists" },
      success: false,
    });
  }

  try {
    // Update outbound flight
    await db.flight.update({
      where: { id: fields.id },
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

    // Handle return flight if it's a round trip
    if (fields.isRoundTrip && fields.returnFlightNo) {
      const flight = await db.flight.findUnique({
        where: { id: fields.id },
        include: { returnFlight: true },
      });

      if (flight?.returnFlight) {
        // Update existing return flight
        await db.flight.update({
          where: { id: flight.returnFlight.id },
          data: {
            flightNo: fields.returnFlightNo,
            departureTime: new Date(fields.returnDepartureTime!),
            arrivalTime: new Date(fields.returnArrivalTime!),
            departureCity: fields.arrivalCity,
            arrivalCity: fields.departureCity,
            duration: fields.returnDuration ?? fields.duration,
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
      } else {
        // Create new return flight
        const returnFlight = await db.flight.create({
          data: {
            flightNo: fields.returnFlightNo,
            departureTime: new Date(fields.returnDepartureTime!),
            arrivalTime: new Date(fields.returnArrivalTime!),
            departureCity: fields.arrivalCity,
            arrivalCity: fields.departureCity,
            duration: fields.returnDuration ?? fields.duration,
            economyPrice: fields.returnEconomyPrice!,
            businessPrice: fields.returnBusinessPrice!,
            firstClassPrice: fields.returnFirstClassPrice!,
            economySeats: fields.returnEconomySeats!,
            businessSeats: fields.returnBusinessSeats!,
            firstClassSeats: fields.returnFirstClassSeats!,
            availableEconomySeats: fields.returnEconomySeats!,
            availableBusinessSeats: fields.returnBusinessSeats!,
            availableFirstClassSeats: fields.returnFirstClassSeats!,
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
          where: { id: fields.id },
          data: {
            returnFlightId: returnFlight.id,
          },
        });
      }
    } else if (!fields.isRoundTrip) {
      // If changing from round trip to single flight, remove return flight connection
      await db.flight.update({
        where: { id: fields.id },
        data: {
          isRoundTrip: false,
          returnFlightId: null,
        },
      });
    }

    return redirectWithSuccess("/admin/flights", "Flight updated successfully");
  } catch (error) {
    console.error(error);
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
    });
  }
}

export default function EditFlight() {
  const fetcher = useFetcher<ActionData>();
  const { airlines, flight, airplaneModels } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const isSubmitting = fetcher.state !== "idle";

  const [departureTime, setDepartureTime] = useState<Date | null>(
    flight ? new Date(flight.departureTime) : null,
  );
  const [arrivalTime, setArrivalTime] = useState<Date | null>(
    flight ? new Date(flight.arrivalTime) : null,
  );
  const [duration, setDuration] = useState<number | null>(flight?.duration ?? null);
  const [isRoundTrip, setIsRoundTrip] = useState(flight?.isRoundTrip ?? false);
  const [returnDepartureTime, setReturnDepartureTime] = useState<Date | null>(
    flight?.returnFlight?.departureTime ? new Date(flight.returnFlight.departureTime) : null,
  );
  const [returnArrivalTime, setReturnArrivalTime] = useState<Date | null>(
    flight?.returnFlight?.arrivalTime ? new Date(flight.returnFlight.arrivalTime) : null,
  );
  const [returnDuration, setReturnDuration] = useState<number | null>(
    flight?.returnFlight?.duration ?? null,
  );
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    flight?.airplaneModelId ?? null,
  );
  const [selectedReturnModelId, setSelectedReturnModelId] = useState<string | null>(
    flight?.returnFlight?.airplaneModelId ?? null,
  );
  const [economySeats, setEconomySeats] = useState<number | null>(
    flight?.airplaneModel?.economySeats ?? null,
  );
  const [businessSeats, setBusinessSeats] = useState<number | null>(
    flight?.airplaneModel?.businessSeats ?? null,
  );
  const [firstClassSeats, setFirstClassSeats] = useState<number | null>(
    flight?.airplaneModel?.firstClassSeats ?? null,
  );
  const [returnEconomySeats, setReturnEconomySeats] = useState<number | null>(
    flight?.returnFlight?.airplaneModel?.economySeats ?? null,
  );
  const [returnBusinessSeats, setReturnBusinessSeats] = useState<number | null>(
    flight?.returnFlight?.airplaneModel?.businessSeats ?? null,
  );
  const [returnFirstClassSeats, setReturnFirstClassSeats] = useState<number | null>(
    flight?.returnFlight?.airplaneModel?.firstClassSeats ?? null,
  );

  useEffect(() => {
    if (departureTime && arrivalTime && arrivalTime > departureTime) {
      const durationInMinutes = Math.round(
        (arrivalTime.getTime() - departureTime.getTime()) / (1000 * 60),
      );
      setDuration(durationInMinutes);
    } else if (!departureTime || !arrivalTime) {
      setDuration(flight?.duration ?? null);
    }
  }, [departureTime, arrivalTime, flight?.duration]);

  useEffect(() => {
    if (returnDepartureTime && returnArrivalTime && returnArrivalTime > returnDepartureTime) {
      const durationInMinutes = Math.round(
        (returnArrivalTime.getTime() - returnDepartureTime.getTime()) / (1000 * 60),
      );
      setReturnDuration(durationInMinutes);
    } else if (!returnDepartureTime || !returnArrivalTime) {
      setReturnDuration(flight?.returnFlight?.duration ?? null);
    }
  }, [returnDepartureTime, returnArrivalTime, flight?.returnFlight?.duration]);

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
          Edit Flight
        </Title>

        <fetcher.Form method="post">
          <input type="hidden" name="id" value={flight?.id} />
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
                defaultValue={flight?.airlineId}
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <TextInput
                label="Flight Number"
                name="flightNo"
                placeholder="e.g., FL123"
                error={fetcher.data?.fieldErrors?.flightNo}
                required
                defaultValue={flight?.flightNo}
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
                defaultValue={new Date(flight?.departureTime)}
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
                defaultValue={new Date(flight?.arrivalTime)}
                valueFormat="DD MMM YYYY hh:mm A"
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <TextInput
                label="Departure City"
                name="departureCity"
                error={fetcher.data?.fieldErrors?.departureCity}
                required
                defaultValue={flight?.departureCity}
              />
            </Grid.Col>
            <Grid.Col span={6}>
              <TextInput
                label="Arrival City"
                name="arrivalCity"
                error={fetcher.data?.fieldErrors?.arrivalCity}
                required
                defaultValue={flight?.arrivalCity}
              />
            </Grid.Col>

            <Grid.Col span={6}>
              <NumberInput
                label="Duration (minutes)"
                value={duration ?? undefined}
                disabled
                hideControls
                defaultValue={flight?.duration}
              />
              <input type="hidden" name="duration" value={duration ?? ""} />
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
            <Grid.Col span={4}>
              <NumberInput
                label="Economy Seats"
                name="economySeats"
                min={0}
                error={fetcher.data?.fieldErrors?.economySeats}
                value={economySeats ?? undefined}
                disabled
              />
              <input type="hidden" name="economySeats" value={economySeats ?? ""} />
            </Grid.Col>
            <Grid.Col span={4}>
              <NumberInput
                label="Business Seats"
                name="businessSeats"
                min={0}
                error={fetcher.data?.fieldErrors?.businessSeats}
                value={businessSeats ?? undefined}
                disabled
              />
              <input type="hidden" name="businessSeats" value={businessSeats ?? ""} />
            </Grid.Col>
            <Grid.Col span={4}>
              <NumberInput
                label="First Class Seats"
                name="firstClassSeats"
                min={0}
                error={fetcher.data?.fieldErrors?.firstClassSeats}
                value={firstClassSeats ?? undefined}
                disabled
              />
              <input type="hidden" name="firstClassSeats" value={firstClassSeats ?? ""} />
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
                defaultValue={flight?.economyPrice}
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
                defaultValue={flight?.businessPrice}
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
                defaultValue={flight?.firstClassPrice}
              />
            </Grid.Col>
          </Grid>

          {isRoundTrip && (
            <>
              <Title order={3} mt="xl" mb="md">
                Return Flight Details
              </Title>
              <Grid>
                <Grid.Col span={12}>
                  <TextInput
                    label="Return Flight Number"
                    name="returnFlightNo"
                    placeholder="e.g., FL124"
                    error={fetcher.data?.fieldErrors?.returnFlightNo}
                    required
                    defaultValue={flight?.returnFlight?.flightNo}
                  />
                </Grid.Col>

                <Grid.Col span={6}>
                  <DateTimePicker
                    label="Return Departure Time"
                    name="returnDepartureTime"
                    error={fetcher.data?.fieldErrors?.returnDepartureTime}
                    onChange={setReturnDepartureTime}
                    minDate={new Date()}
                    required
                    defaultValue={
                      flight?.returnFlight?.departureTime
                        ? new Date(flight.returnFlight.departureTime)
                        : undefined
                    }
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
                    defaultValue={
                      flight?.returnFlight?.arrivalTime
                        ? new Date(flight.returnFlight.arrivalTime)
                        : undefined
                    }
                    valueFormat="DD MMM YYYY hh:mm A"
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
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Economy Seats"
                    name="returnEconomySeats"
                    min={0}
                    error={fetcher.data?.fieldErrors?.returnEconomySeats}
                    value={returnEconomySeats ?? undefined}
                    disabled
                  />
                  <input type="hidden" name="returnEconomySeats" value={returnEconomySeats ?? ""} />
                </Grid.Col>
                <Grid.Col span={4}>
                  <NumberInput
                    label="Return Business Seats"
                    name="returnBusinessSeats"
                    min={0}
                    error={fetcher.data?.fieldErrors?.returnBusinessSeats}
                    value={returnBusinessSeats ?? undefined}
                    disabled
                  />
                  <input
                    type="hidden"
                    name="returnBusinessSeats"
                    value={returnBusinessSeats ?? ""}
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
                  />
                  <input
                    type="hidden"
                    name="returnFirstClassSeats"
                    value={returnFirstClassSeats ?? ""}
                  />
                </Grid.Col>

                <Grid.Col span={6}>
                  <NumberInput
                    label="Return Economy Price"
                    name="returnEconomyPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnEconomyPrice}
                    required
                    defaultValue={flight?.returnFlight?.economyPrice}
                  />
                </Grid.Col>
                <Grid.Col span={6}>
                  <NumberInput
                    label="Return Business Price"
                    name="returnBusinessPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnBusinessPrice}
                    required
                    defaultValue={flight?.returnFlight?.businessPrice}
                  />
                </Grid.Col>
                <Grid.Col span={6}>
                  <NumberInput
                    label="Return First Class Price"
                    name="returnFirstClassPrice"
                    min={0}
                    prefix="$"
                    decimalScale={2}
                    error={fetcher.data?.fieldErrors?.returnFirstClassPrice}
                    required
                    defaultValue={flight?.returnFlight?.firstClassPrice}
                  />
                </Grid.Col>

                <Grid.Col span={6}>
                  <NumberInput
                    label="Return Duration (minutes)"
                    value={returnDuration ?? undefined}
                    disabled
                    hideControls
                  />
                  <input type="hidden" name="returnDuration" value={returnDuration ?? ""} />
                </Grid.Col>
              </Grid>
            </>
          )}

          <Group justify="flex-end" mt="xl">
            <Button variant="subtle" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={!duration}>
              Update Flight
            </Button>
          </Group>
        </fetcher.Form>
      </Paper>
    </Container>
  );
}
