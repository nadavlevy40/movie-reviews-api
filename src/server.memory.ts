import bcrypt from 'bcryptjs';
import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { Movie } from './models/movie.model';
import { Review } from './models/review.model';
import { User } from './models/user.model';

async function seedDemoData(): Promise<void> {
  const [demoPasswordHash, adminPasswordHash] = await Promise.all([
    bcrypt.hash('Password123!', 10),
    bcrypt.hash('Admin123!', 10),
  ]);

  const demoUser = await User.create({
    name: 'Demo Reviewer',
    email: 'demo@example.com',
    passwordHash: demoPasswordHash,
    role: 'user',
  });

  const adminUser = await User.create({
    name: 'Demo Admin',
    email: 'admin@example.com',
    passwordHash: adminPasswordHash,
    role: 'admin',
  });

  const movies = await Movie.create([
    {
      title: 'Inception',
      description:
        'A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea.',
      releaseYear: 2010,
      genres: ['Sci-Fi', 'Thriller', 'Action'],
      director: 'Christopher Nolan',
      actors: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page', 'Tom Hardy'],
      createdBy: adminUser._id,
    },
    {
      title: 'The Matrix',
      description:
        'A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers.',
      releaseYear: 1999,
      genres: ['Sci-Fi', 'Action'],
      director: 'The Wachowskis',
      actors: ['Keanu Reeves', 'Carrie-Anne Moss', 'Laurence Fishburne', 'Hugo Weaving'],
      createdBy: adminUser._id,
    },
    {
      title: 'Interstellar',
      description:
        'A team of explorers travel through a wormhole in space in an attempt to ensure humanity survival.',
      releaseYear: 2014,
      genres: ['Sci-Fi', 'Drama', 'Adventure'],
      director: 'Christopher Nolan',
      actors: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain', 'Michael Caine'],
      createdBy: demoUser._id,
    },
    {
      title: 'The Godfather',
      description:
        'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant youngest son.',
      releaseYear: 1972,
      genres: ['Crime', 'Drama'],
      director: 'Francis Ford Coppola',
      actors: ['Marlon Brando', 'Al Pacino', 'James Caan', 'Diane Keaton'],
      createdBy: adminUser._id,
    },
  ]);

  await Review.create([
    {
      movie: movies[0]._id,
      user: demoUser._id,
      rating: 5,
      text: 'Mind-bending plot with an iconic Hans Zimmer score.',
    },
    {
      movie: movies[0]._id,
      user: adminUser._id,
      rating: 4,
      text: 'Inventive action set pieces and strong performances across the cast.',
    },
    {
      movie: movies[1]._id,
      user: demoUser._id,
      rating: 5,
      text: 'Revolutionized sci-fi cinema and still holds up effortlessly.',
    },
    {
      movie: movies[2]._id,
      user: adminUser._id,
      rating: 5,
      text: 'Emotionally resonant space epic with unforgettable visuals.',
    },
  ]);
}

async function startMemoryServer(): Promise<void> {
  const mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  await seedDemoData();

  const server: http.Server = app.listen(env.PORT, () => {
    console.log(`In-memory demo server listening on http://localhost:${env.PORT}`);
    console.log(`Swagger UI:   http://localhost:${env.PORT}/api-docs`);
    console.log(`OpenAPI JSON: http://localhost:${env.PORT}/api-docs.json`);
    console.log('Seeded 4 sample movies, 4 reviews, and 2 demo accounts:');
    console.log('  User:  demo@example.com  / Password123!');
    console.log('  Admin: admin@example.com / Admin123!');
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Received ${signal}. Shutting down in-memory demo server...`);
    server.close(async (closeErr) => {
      if (closeErr) {
        console.error('Error closing HTTP server:', closeErr);
        process.exit(1);
      }
      await disconnectDatabase();
      await mongoServer.stop();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startMemoryServer().catch((err) => {
  console.error('Failed to start in-memory server:', err);
  process.exit(1);
});
