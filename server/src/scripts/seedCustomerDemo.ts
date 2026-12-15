import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { Category } from '../modules/categories/category.model';
import { User } from '../modules/users/user.model';

const seedDemoData = async () => {
  if (env.NODE_ENV === 'production') {
    console.error('❌ Demo seed script cannot run in production.');
    process.exit(1);
  }

  await connectDatabase();

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  await User.findOneAndUpdate(
    { email: 'demo.customer@eventora.app' },
    {
      $setOnInsert: {
        name: 'Aarav Sharma (Demo)',
        email: 'demo.customer@eventora.app',
        passwordHash,
        role: 'customer',
        isVerified: true,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const demoCategories = [
    { name: 'Music', slug: 'music', description: 'Live concerts and music festivals' },
    { name: 'Tech', slug: 'tech', description: 'Conferences and hackathons' },
    { name: 'Workshop', slug: 'workshop', description: 'Hands-on learning sessions' },
    { name: 'Cultural', slug: 'cultural', description: 'Art, theatre, and cultural fests' },
    { name: 'Sports', slug: 'sports', description: 'Tournaments and marathons' },
  ];

  for (const cat of demoCategories) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true } },
      { upsert: true }
    );
  }

  console.log('✅ Customer demo data seeded safely.');
  await disconnectDatabase();
};

seedDemoData().catch((err) => {
  console.error('❌ Demo seed failed:', err);
  process.exit(1);
});
