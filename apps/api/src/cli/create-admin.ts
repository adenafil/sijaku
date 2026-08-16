import { disconnectPrisma, getPrisma } from '@sijaku/database';
import { initAuth } from '../auth/auth';

async function main() {
  const name = process.env.SIJAKU_ADMIN_NAME?.trim();
  const email = process.env.SIJAKU_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SIJAKU_ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      'Set SIJAKU_ADMIN_NAME, SIJAKU_ADMIN_EMAIL, and SIJAKU_ADMIN_PASSWORD before running this command.',
    );
  }

  if (password.length < 12 || password.length > 128) {
    throw new Error('SIJAKU_ADMIN_PASSWORD must contain 12 to 128 characters.');
  }

  const prisma = await getPrisma();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new Error(`A user with email ${email} already exists.`);
  }

  const auth = await initAuth();
  const created = await auth.api.signUpEmail({
    body: { name, email, password },
  });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: created.user.id },
      data: { role: 'admin', emailVerified: true },
    }),
    prisma.session.deleteMany({ where: { userId: created.user.id } }),
  ]);

  console.log(`Admin account created for ${email}.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
