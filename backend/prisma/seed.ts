import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function futureDate(daysFromNow: number, hour = 19): Date {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

async function main(): Promise<void> {
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const userPassword = await bcrypt.hash('User@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {
      name: 'System Admin',
      password: adminPassword,
      role: Role.ADMIN,
    },
    create: {
      email: 'admin@example.com',
      name: 'System Admin',
      password: adminPassword,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {
      name: 'Demo User',
      password: userPassword,
      role: Role.USER,
    },
    create: {
      email: 'user@example.com',
      name: 'Demo User',
      password: userPassword,
      role: Role.USER,
    },
  });

  const events = [
    {
      eventCode: 'CONF-TS-2027',
      name: 'TypeScript & Node.js Summit',
      venue: 'Moscone Center, San Francisco',
      category: 'Technology',
      dateTime: futureDate(14, 9),
      ticketPrice: 149.0,
      seatsAvailable: 120,
    },
    {
      eventCode: 'MUS-SYMPH-2027',
      name: 'Midnight Symphony Orchestra',
      venue: 'Carnegie Hall, New York',
      category: 'Music',
      dateTime: futureDate(21, 20),
      ticketPrice: 89.5,
      seatsAvailable: 45,
    },
    {
      eventCode: 'COM-LIVE-2027',
      name: 'Stand-Up Comedy All-Stars',
      venue: 'The Comedy Store, Los Angeles',
      category: 'Comedy',
      dateTime: futureDate(7, 21),
      ticketPrice: 40.0,
      seatsAvailable: 0, // Sold-out event
    },
    {
      eventCode: 'DES-UX-2027',
      name: 'Product Design & Craft Workshop',
      venue: 'Design Exchange, Toronto',
      category: 'Design',
      dateTime: futureDate(30, 10),
      ticketPrice: 75.0,
      seatsAvailable: 30,
    },
    {
      eventCode: 'MUS-INDIE-2027',
      name: 'Neon Horizon Indie Fest',
      venue: 'Red Rocks Amphitheatre, Colorado',
      category: 'Music',
      dateTime: futureDate(45, 18),
      ticketPrice: 115.0,
      seatsAvailable: 250,
    },
    {
      eventCode: 'SPT-FINALS-2027',
      name: 'City Championship Basketball Finals',
      venue: 'United Center, Chicago',
      category: 'Sports',
      dateTime: futureDate(60, 19),
      ticketPrice: 180.0,
      seatsAvailable: 60,
    },
  ];

  for (const event of events) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: event,
      create: event,
    });
  }

  console.log('Seed completed: 2 users and 6 upcoming events ready.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
