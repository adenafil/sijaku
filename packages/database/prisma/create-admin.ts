import { getPrisma } from './src/client';

const prisma = await getPrisma();

async function createAdmin() {
  console.log('👤 Creating admin user...\n');
  
  try {
    // Check if admin already exists
    const existingAdmin = await prisma.user.findFirst({
      where: { email: 'admin@uisi.ac.id' },
    });
    
    if (existingAdmin) {
      console.log('✅ Admin user already exists');
      return;
    }
    
    // Create admin via Prisma (Better Auth will handle the password hashing)
    // Note: In production, use Better Auth's signUp API instead
    const admin = await prisma.user.create({
      data: {
        name: 'Administrator Akademik',
        email: 'admin@uisi.ac.id',
        emailVerified: true,
      },
    });
    
    console.log('✅ Admin user created successfully!');
    console.log('📧 Email: admin@uisi.ac.id');
    console.log('🔑 Please set password via the application');
    console.log(`🆔 User ID: ${admin.id}`);
    
  } catch (error) {
    console.error('❌ Error creating admin:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
