import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@ttie.local").toLowerCase().trim();
  const adminName = process.env.ADMIN_NAME || "Admin";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123!";

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: "admin",
    },
  });

  await prisma.inviteCode.upsert({
    where: { code: "TTIE-WELCOME" },
    update: {},
    create: {
      code: "TTIE-WELCOME",
      createdBy: admin.id,
      maxUses: 10,
      isActive: true,
    },
  });

  const existingPrompts = await prisma.writingPrompt.count({
    where: { source: "ZIM 2020 (Seed)" },
  });

  if (existingPrompts === 0) {
    await prisma.writingPrompt.createMany({
      data: [
        {
          taskType: "task2",
          questionType: "two_part",
          topic: "Sport & Media",
          promptText:
            "Today, TV channels show more men’s sports than women’s sports. Why is this the case? Should TV channels give equal time for women’s sport and men’s sport?",
          source: "ZIM 2020 (Seed)",
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          taskType: "task2",
          questionType: "opinion",
          topic: "Communication",
          promptText:
            "Spoken communication is more powerful than written communication. To what extent do you agree or disagree?",
          source: "ZIM 2020 (Seed)",
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          taskType: "task2",
          questionType: "opinion",
          topic: "Technology & Media",
          promptText:
            "Nowadays, it is not only large companies that are able to make films as digital technology enables anyone to produce films. Do you think this is a positive or negative development?",
          source: "ZIM 2020 (Seed)",
          visibility: "shared",
          createdBy: admin.id,
        },
      ],
    });
  }

  const existingSpeaking = await prisma.speakingPrompt.count();
  if (existingSpeaking === 0) {
    await prisma.speakingPrompt.createMany({
      data: [
        {
          part: "1",
          topic: "Hometown",
          quarter: "2026-Q4",
          questionText: "What do you like most about the place where you live now?",
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          part: "1",
          topic: "Daily Routine & Work/Study",
          quarter: "2026-Q4",
          questionText:
            "Do you prefer working or studying in the morning or at night? Why?",
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          part: "2",
          topic: "Technology & Learning",
          quarter: "2026-Q4",
          questionText: "Describe a useful skill you learned from someone or online.",
          cueCardPoints: [
            "what the skill was",
            "how you learned it",
            "why it was useful to you",
            "and explain how you felt after mastering it.",
          ],
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          part: "2",
          topic: "Memorable Experience",
          quarter: "2026-Q4",
          questionText:
            "Describe a place you visited that made a strong impression on you.",
          cueCardPoints: [
            "where the place was",
            "when you went there",
            "what you did there",
            "and explain why it left such a strong impression on you.",
          ],
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          part: "3",
          topic: "Technology & Learning",
          quarter: "2026-Q4",
          questionText:
            "How has digital technology changed the way people learn practical skills today compared to the past?",
          visibility: "shared",
          createdBy: admin.id,
        },
        {
          part: "3",
          topic: "Tourism & Culture",
          quarter: "2026-Q4",
          questionText:
            "Do you think mass tourism brings more benefits or drawbacks to local communities?",
          visibility: "shared",
          createdBy: admin.id,
        },
      ],
    });
  }

  console.log(`Seed completed. Admin: ${admin.email} | Invite: TTIE-WELCOME`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
