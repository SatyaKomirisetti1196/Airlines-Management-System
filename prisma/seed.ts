import { PrismaClient } from "@prisma/client";
import { createHash } from "~/utils/encryption";
import { UserRole } from "~/utils/enums";

const db = new PrismaClient();

async function cleanup() {
  console.time("🧹 Cleaned up the database...");

  // First, remove the return flight references
  await db.flight.updateMany({
    data: {
      returnFlightId: null,
    },
  });

  // Then delete all records in the correct order
  await db.passenger.deleteMany();
  await db.payment.deleteMany();
  await db.booking.deleteMany();
  await db.flight.deleteMany();
  await db.airline.deleteMany();
  await db.airPlaneModel.deleteMany();
  await db.user.deleteMany();
  await db.admin.deleteMany();

  console.timeEnd("🧹 Cleaned up the database...");
}

async function createAdmin() {
  console.time("👤 Created admin...");

  await db.admin.create({
    data: {
      firstName: "John",
      lastName: "Smith",
      email: "admin@app.com",
      password: await createHash("password"),
      phoneNo: "1234567890",
      dob: new Date("1985-07-12"),
      street: "123 Admin Street",
      city: "New York",
      state: "NY",
      zip: "10001",
      role: UserRole.ADMIN,
    },
  });

  console.timeEnd("👤 Created admin...");
}

async function createUsers() {
  console.time("👥 Created users...");

  await db.user.create({
    data: {
      firstName: "Alice",
      lastName: "Johnson",
      email: "user@app.com",
      password: await createHash("password"),
      street: "456 Member Lane",
      city: "Los Angeles",
      state: "CA",
      zip: "90001",
      phoneNo: "1234567890",
      dob: new Date("1990-03-15"),
      role: UserRole.USER,
    },
  });

  await db.user.create({
    data: {
      firstName: "Emily",
      lastName: "Wilson",
      email: "user2@app.com",
      password: await createHash("password"),
      street: "789 Holy Street",
      city: "Chicago",
      state: "IL",
      zip: "60601",
      phoneNo: "9876543210",
      dob: new Date("1988-11-20"),
      role: UserRole.USER,
    },
  });

  console.timeEnd("👥 Created users...");
}

async function createAirlinesAndFlights() {
  console.time("✈️ Created airlines and flights...");

  const airline = await db.airline.create({
    data: {
      name: "Sky Airways",
    },
  });

  // Create an airplane model first
  const airplaneModel = await db.airPlaneModel.create({
    data: {
      name: "AP123",
      economySeats: 150,
      businessSeats: 30,
      firstClassSeats: 20,
    },
  });

  await db.airPlaneModel.create({
    data: {
      name: "AP456",
      economySeats: 120,
      businessSeats: 30,
      firstClassSeats: 20,
    },
  });

  // Get current date and add months to it
  const futureDate1 = new Date();
  futureDate1.setMonth(futureDate1.getMonth() + 2); // 2 months from now

  const futureDate2 = new Date();
  futureDate2.setMonth(futureDate2.getMonth() + 3); // 3 months from now

  // Create flights with future dates
  await db.flight.create({
    data: {
      flightNo: "SA101",
      departureTime: new Date(futureDate1.setHours(10, 0, 0, 0)),
      arrivalTime: new Date(futureDate1.setHours(13, 0, 0, 0)),
      departureCity: "New York",
      arrivalCity: "Los Angeles",
      duration: 3.0,
      economyPrice: 299.99,
      businessPrice: 599.99,
      firstClassPrice: 999.99,
      economySeats: airplaneModel.economySeats,
      businessSeats: airplaneModel.businessSeats,
      firstClassSeats: airplaneModel.firstClassSeats,
      availableEconomySeats: airplaneModel.economySeats,
      availableBusinessSeats: airplaneModel.businessSeats,
      availableFirstClassSeats: airplaneModel.firstClassSeats,
      airlineId: airline.id,
      airplaneModelId: airplaneModel.id,
    },
  });

  await db.flight.create({
    data: {
      flightNo: "SA102",
      departureTime: new Date(futureDate2.setHours(14, 0, 0, 0)),
      arrivalTime: new Date(futureDate2.setHours(16, 0, 0, 0)),
      departureCity: "Los Angeles",
      arrivalCity: "Las Vegas",
      duration: 2.0,
      economyPrice: 199.99,
      businessPrice: 399.99,
      firstClassPrice: 699.99,
      economySeats: airplaneModel.economySeats,
      businessSeats: airplaneModel.businessSeats,
      firstClassSeats: airplaneModel.firstClassSeats,
      availableEconomySeats: airplaneModel.economySeats,
      availableBusinessSeats: airplaneModel.businessSeats,
      availableFirstClassSeats: airplaneModel.firstClassSeats,
      airlineId: airline.id,
      airplaneModelId: airplaneModel.id,
    },
  });

  console.timeEnd("✈️ Created airlines and flights...");
}

async function seed() {
  console.log("🌱 Seeding...\n");

  console.time("🌱 Database has been seeded");

  await cleanup();
  await createAdmin();
  await createUsers();
  await createAirlinesAndFlights();

  console.timeEnd("🌱 Database has been seeded");
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
