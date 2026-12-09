
const { Telegraf, Markup } = require("telegraf");

const CONFIG = {
  TOKEN:9067747394:AAGBrjX4tjErj_KXcSXN_9RXgHzG_83Vtgs process.env.BOT_TOKEN,
  API_ID:37117100 process.env.API_ID,
  API_HASH:48855fc87187d0ece714061 process.env.API_HASH,
  CHANNEL: "-1005887704755",
  ADMINS: (process.env.ADMIN_IDS || "7964154412")
    .split(",").map(x => x.trim()).filter(Boolean)
};

if (!CONFIG.TOKEN) {
  console.error("BOT_TOKEN is missing!");
  process.exit(1);
}

const bot = new Telegraf(CONFIG.TOKEN);
const candidates = new Map();
let nextId = 1;

const words = [
  "nova","vex","zen","neo","void","lunar","pixel","ghost",
  "prime","royal","orbit","alpha","frost","cloud","rapid",
  "cyber","nexus","drift","echo","shadow","blaze","storm",
  "matrix","vertex","quantum","silent","legend","vision",
  "phantom","stellar","infinite","crystal","night","vortex",
  "hunter","silver","golden","arctic","velvet","astral"
];

function isAdmin(ctx) {
  return CONFIG.ADMINS.includes(String(ctx.from.id));
}

function quality(name) {
  let score = 50;
  if (name.length <= 6) score += 20;
  else if (name.length <= 9) score += 12;
  if (!/[0-9]/.test(name)) score += 10;
  if (!name.includes("_")) score += 5;
  if (/(.)\1\1/.test(name)) score -= 15;
  return Math.max(0, Math.min(100, score));
}

function generate(count) {
  let added = 0;
  let attempts = 0;

  while (added < count && attempts < count * 30) {
    attempts++;

    const a = words[Math.floor(Math.random() * words.length)];
    const b = words[Math.floor(Math.random() * words.length)];

    const options = [
      a + b,
      a + Math.floor(10 + Math.random() * 90),
      a.slice(0, 3) + b.slice(0, 3),
      a + "_" + b.slice(0, 3)
    ];

    const name = options[Math.floor(Math.random() * options.length)];

    if (name.length < 5 || name.length > 32) continue;
    if ([...candidates.values()].some(c => c.name === name)) continue;

    candidates.set(nextId, {
      id: nextId,
      name,
      score: quality(name),
      status: "UNVERIFIED"
    });

    nextId++;
    added++;
  }

  return added;
}

const mainMenu = () => Markup.inlineKeyboard([
  [
    Markup.button.callback("Generate 25", "GEN_25"),
    Markup.button.callback("Generate 100", "GEN_100")
  ],
  [Markup.button.callback("Candidates", "LIST_0")],
  [Markup.button.callback("Statistics", "STATS")]
]);

bot.start(async ctx => {
  if (!isAdmin(ctx)) return ctx.reply("Access denied.");
  return ctx.reply("USERNAME HUNTER\n\nChoose an option:", mainMenu());
});

bot.command("menu", async ctx => {
  if (!isAdmin(ctx)) return;
  return ctx.reply("Main menu:", mainMenu());
});

bot.command("help", async ctx => {
  if (!isAdmin(ctx)) return;
  return ctx.reply(
    "Use Generate to create username ideas.\n" +
    "Open Candidates to review them.\n" +
    "Mark availability manually before publishing."
  );
});

bot.action(/^GEN_(25|100)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const count = Number(ctx.match[1]);
  const added = generate(count);

  await ctx.answerCbQuery("Generated!");
  return ctx.editMessageText(
    `Generated ${added} username ideas.\nAll are unverified.`,
    Markup.inlineKeyboard([
      [Markup.button.callback("View candidates", "LIST_0")],
      [Markup.button.callback("Main menu", "MENU")]
    ])
  );
});

bot.action("MENU", async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");
  await ctx.answerCbQuery();
  return ctx.editMessageText("USERNAME HUNTER", mainMenu());
});

bot.action(/^LIST_(\d+)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const page = Number(ctx.match[1]);
  const all = [...candidates.values()].sort((a, b) => b.score - a.score);
  const size = 5;
  const items = all.slice(page * size, (page + 1) * size);

  const rows = items.map(c => [
    Markup.button.callback(
      `@${c.name} | ${c.score}/100`,
      `VIEW_${c.id}`
    )
  ]);

  const nav = [];
  if (page > 0) {
    nav.push(Markup.button.callback("Previous", `LIST_${page - 1}`));
  }
  if ((page + 1) * size < all.length) {
    nav.push(Markup.button.callback("Next", `LIST_${page + 1}`));
  }
  if (nav.length) rows.push(nav);

  rows.push([Markup.button.callback("Main menu", "MENU")]);

  await ctx.answerCbQuery();

  return ctx.editMessageText(
    items.length
      ? `Candidates: ${all.length}\nPage ${page + 1}\nSelect a username:`
      : "No candidates yet. Generate some first.",
    Markup.inlineKeyboard(rows)
  );
});

bot.action(/^VIEW_(\d+)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const c = candidates.get(Number(ctx.match[1]));
  if (!c) return ctx.answerCbQuery("Candidate not found");

  await ctx.answerCbQuery();

  return ctx.editMessageText(
    `Username: @${c.name}\nQuality: ${c.score}/100\nStatus: ${c.status}`,
    Markup.inlineKeyboard([
      [Markup.button.callback("Mark available", `AVAILABLE_${c.id}`)],
      [Markup.button.callback("Mark taken", `TAKEN_${c.id}`)],
      [Markup.button.callback("Publish to channel", `PUBLISH_${c.id}`)],
      [Markup.button.callback("Back", "LIST_0")]
    ])
  );
});

bot.action(/^AVAILABLE_(\d+)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const c = candidates.get(Number(ctx.match[1]));
  if (!c) return ctx.answerCbQuery("Not found");

  c.status = "AVAILABLE";
  await ctx.answerCbQuery("Marked available");

  return ctx.editMessageText(
    `@${c.name}\nQuality: ${c.score}/100\nStatus: AVAILABLE`,
    Markup.inlineKeyboard([
      [Markup.button.callback("Publish", `PUBLISH_${c.id}`)],
      [Markup.button.callback("Back", `VIEW_${c.id}`)]
    ])
  );
});

bot.action(/^TAKEN_(\d+)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const c = candidates.get(Number(ctx.match[1]));
  if (!c) return ctx.answerCbQuery("Not found");

  c.status = "TAKEN";
  await ctx.answerCbQuery("Marked taken");

  return ctx.editMessageText(
    `@${c.name}\nStatus: TAKEN`,
    Markup.inlineKeyboard([
      [Markup.button.callback("Back", `VIEW_${c.id}`)]
    ])
  );
});

bot.action(/^PUBLISH_(\d+)$/, async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const c = candidates.get(Number(ctx.match[1]));
  if (!c) return ctx.answerCbQuery("Not found");

  if (c.status !== "AVAILABLE") {
    return ctx.answerCbQuery(
      "Manually mark available first.",
      { show_alert: true }
    );
  }

  try {
    await ctx.telegram.sendMessage(
      CONFIG.CHANNEL,
      `Verified manually available\n\n@${c.name}\nQuality: ${c.score}/100`
    );

    c.status = "PUBLISHED";
    await ctx.answerCbQuery("Published!");

    return ctx.editMessageText(`Successfully published @${c.name}`);
  } catch (err) {
    console.error("Publishing error:", err.message);
    return ctx.answerCbQuery(
      "Publishing failed. Check bot channel permissions.",
      { show_alert: true }
    );
  }
});

bot.action("STATS", async ctx => {
  if (!isAdmin(ctx)) return ctx.answerCbQuery("Access denied");

  const all = [...candidates.values()];

  await ctx.answerCbQuery();

  return ctx.editMessageText(
    `STATISTICS\n\n` +
    `Total: ${all.length}\n` +
    `Available: ${all.filter(c => c.status === "AVAILABLE").length}\n` +
    `Taken: ${all.filter(c => c.status === "TAKEN").length}\n` +
    `Published: ${all.filter(c => c.status === "PUBLISHED").length}\n` +
    `Unverified: ${all.filter(c => c.status === "UNVERIFIED").length}`,
    Markup.inlineKeyboard([
      [Markup.button.callback("Main menu", "MENU")]
    ])
  );
});

bot.catch(err => console.error("Bot error:", err));

bot.launch()
  .then(() => console.log("USERNAME HUNTER STARTED"))
  .catch(err => {
    console.error("START FAILED:", err.message);
    process.exit(1);
  });

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
