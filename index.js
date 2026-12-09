
const { Telegraf, Markup } = require("telegraf");
const express = require("express");

const CONFIG = {
  BOT_TOKEN:9067747394:AAGBrjX4tjErj_KXcSXN_9RXgHzG_83Vtgs process.env.BOT_TOKEN,
  API_ID:37117100 process.env.API_ID,
  API_HASH:48855fc87187d0ece714061 process.env.API_HASH,
  CHANNEL_ID: process.env.CHANNEL_ID || "-1005887704755",
  ADMIN_IDS: (process.env.ADMIN_IDS || "").split(",").map(x => x.trim()),
  PORT: process.env.PORT || 3000,
  PAGE_SIZE: 8,
  MAX_GENERATION: 1000
};

if (!CONFIG.BOT_TOKEN) throw new Error("BOT_TOKEN missing");

const bot = new Telegraf(CONFIG.BOT_TOKEN);
const app = express();

app.get("/", (_, res) => res.send("USERNAME HUNTER V9 ONLINE"));
app.get("/health", (_, res) => res.json({ status: "ok" }));

const database = new Map();
const generated = new Set();
const settings = new Map();

const WORDS = [
  "royal","nova","vanta","onyx","aura","zen","ghost","frost",
  "lunar","solar","prime","elite","noble","silent","velvet",
  "shadow","storm","drift","echo","orbit","void","crown",
  "rare","pixel","cyber","neo","atlas","zenith","arctic",
  "blaze","crystal","dream","eclipse","flare","glitch",
  "legend","matrix","monarch","phantom","raven","reign",
  "silver","stellar","vertex","vision","vortex","wave",
  "wolf","xeno","zeno","royale","mythic","lucid","cosmic",
  "fable","legacy","prime","heaven","midnight","aether",
  "frosty","velocity","infinite","mirage","seraph","onyx"
];

const PREFIXES = [
  "the","real","its","im","neo","x","my","mr","not",
  "official","only","hey","ultra","super"
];

const SUFFIXES = [
  "x","xo","hq","io","one","era","zone","world",
  "club","hub","pro","v","99","7","01"
];

function isAdmin(ctx) {
  return CONFIG.ADMIN_IDS.includes(String(ctx.from?.id));
}

function getSettings(id) {
  if (!settings.has(id)) {
    settings.set(id, {
      style: "ALL",
      minLength: 5,
      maxLength: 32,
      minQuality: 0,
      waiting: null
    });
  }
  return settings.get(id);
}

function random(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function valid(name) {
  return /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(name);
}

function quality(name) {
  let score = 40;

  if (name.length <= 6) score += 20;
  else if (name.length <= 9) score += 12;

  if (!/[0-9]/.test(name)) score += 8;
  if (!name.includes("_")) score += 5;
  if (/(.)\1/.test(name)) score -= 5;
  if (name.length > 15) score -= 8;

  if (/royal|nova|onyx|vanta|zen|prime/i.test(name)) {
    score += 10;
  }

  return Math.max(0, Math.min(100, score));
}

function generateName(style) {
  const a = random(WORDS);
  const b = random(WORDS);

  switch (style) {
    case "SHORT":
      return a.slice(0, 5) + random(["x", "v", "io"]);
    case "PREFIX":
      return random(PREFIXES) + a;
    case "COMBO":
      return a + b;
    case "CLEAN":
      return a + random(["", "x", "io", "hq"]);
    default:
      return random([
        a,
        a + random(SUFFIXES),
        random(PREFIXES) + a,
        a + b,
        a + "_" + b
      ]);
  }
}

function addGenerated(amount, id) {
  const cfg = getSettings(id);
  let count = 0;
  let attempts = 0;

  while (count < amount && attempts < amount * 30) {
    attempts++;

    const name = generateName(cfg.style).toLowerCase();

    if (!valid(name)) continue;
    if (name.length < cfg.minLength) continue;
    if (name.length > cfg.maxLength) continue;
    if (quality(name) < cfg.minQuality) continue;
    if (generated.has(name)) continue;

    generated.add(name);

    database.set(name, {
      name,
      quality: quality(name),
      status: "PENDING",
      availability: "NOT CHECKED",
      created: new Date().toISOString()
    });

    count++;
  }

  return count;
}

function mainMenu() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("⚡ Generate 100", "gen:100"),
      Markup.button.callback("🔥 Generate 500", "gen:500")
    ],
    [Markup.button.callback("💎 Generate 1000", "gen:1000")],
    [
      Markup.button.callback("📋 Candidates", "list:0"),
      Markup.button.callback("🎛 Filters", "filters")
    ],
    [
      Markup.button.callback("📊 Statistics", "stats"),
      Markup.button.callback("ℹ️ Help", "help")
    ]
  ]);
}

function itemButtons(name) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("✅ Approve", `approve:${name}`),
      Markup.button.callback("❌ Reject", `reject:${name}`)
    ],
    [
      Markup.button.callback("🟢 Mark available", `available:${name}`),
      Markup.button.callback("🔴 Mark taken", `taken:${name}`)
    ]
  ]);
}

bot.start(ctx => {
  if (!isAdmin(ctx)) return ctx.reply("Admin only.");

  return ctx.reply(
    "💎 USERNAME HUNTER V9\n\nGenerator + Candidate Manager\n\nAvailability is manually verified.",
    mainMenu()
  );
});

bot.action("menu", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;
  return ctx.reply("Main menu:", mainMenu());
});

bot.action(/^gen:(100|500|1000)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const amount = Number(ctx.match[1]);
  const count = addGenerated(amount, ctx.from.id);

  return ctx.reply(
    `⚡ GENERATION COMPLETE\n\nRequested: ${amount}\nCreated: ${count}\nUnique total: ${generated.size}\n\nAvailability: NOT CHECKED`,
    mainMenu()
  );
});

bot.action("filters", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  return ctx.reply(
    "🎛 GENERATOR FILTERS",
    Markup.inlineKeyboard([
      [Markup.button.callback("All styles", "style:ALL")],
      [Markup.button.callback("Short", "style:SHORT")],
      [Markup.button.callback("Prefix", "style:PREFIX")],
      [Markup.button.callback("Combinations", "style:COMBO")],
      [Markup.button.callback("Clean", "style:CLEAN")],
      [Markup.button.callback("Quality", "quality")],
      [Markup.button.callback("Length", "length")],
      [Markup.button.callback("⬅️ Menu", "menu")]
    ])
  );
});

bot.action(/^style:(ALL|SHORT|PREFIX|COMBO|CLEAN)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  getSettings(ctx.from.id).style = ctx.match[1];
  return ctx.reply(`Style changed to ${ctx.match[1]}.`, mainMenu());
});

bot.action("quality", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  getSettings(ctx.from.id).waiting = "quality";
  return ctx.reply("Send minimum quality from 0 to 100.");
});

bot.action("length", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  getSettings(ctx.from.id).waiting = "length";
  return ctx.reply("Send minimum and maximum length, e.g. 5 12.");
});

bot.action(/^list:(\d+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const page = Number(ctx.match[1]);
  const all = [...database.values()];
  const start = page * CONFIG.PAGE_SIZE;
  const selected = all.slice(start, start + CONFIG.PAGE_SIZE);

  if (!selected.length) return ctx.reply("No candidates on this page.");

  for (const item of selected) {
    await ctx.reply(
      `@${item.name}\nQuality: ${item.quality}/100\nStatus: ${item.status}\nAvailability: ${item.availability}`,
      itemButtons(item.name)
    );
  }

  const nav = [];

  if (page > 0) {
    nav.push(Markup.button.callback("⬅️ Previous", `list:${page - 1}`));
  }

  if (start + CONFIG.PAGE_SIZE < all.length) {
    nav.push(Markup.button.callback("Next ➡️", `list:${page + 1}`));
  }

  if (nav.length) await ctx.reply("Pages:", Markup.inlineKeyboard([nav]));
});

bot.action(/^available:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const item = database.get(ctx.match[1]);
  if (!item) return ctx.reply("Candidate not found.");

  item.availability = "MANUALLY VERIFIED AVAILABLE";
  return ctx.reply(`Marked @${item.name} as manually verified available.`);
});

bot.action(/^taken:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const item = database.get(ctx.match[1]);
  if (!item) return ctx.reply("Candidate not found.");

  item.availability = "TAKEN";
  return ctx.reply(`Marked @${item.name} as taken.`);
});

bot.action(/^approve:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const item = database.get(ctx.match[1]);

  if (!item || item.status !== "PENDING") {
    return ctx.reply("Candidate not found or already processed.");
  }

  if (item.availability !== "MANUALLY VERIFIED AVAILABLE") {
    return ctx.reply("First manually verify availability in Telegram.");
  }

  try {
    await ctx.telegram.sendMessage(
      CONFIG.CHANNEL_ID,
      `✅ VERIFIED CANDIDATE\n\n@${item.name}\nQuality: ${item.quality}/100`
    );

    item.status = "APPROVED";
    return ctx.reply(`Published @${item.name}.`);
  } catch (error) {
    console.error(error);
    return ctx.reply("Publishing failed. Check channel permissions.");
  }
});

bot.action(/^reject:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const item = database.get(ctx.match[1]);
  if (!item) return ctx.reply("Candidate not found.");

  item.status = "REJECTED";
  return ctx.reply(`Rejected @${item.name}.`);
});

bot.action("stats", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  const all = [...database.values()];
  const count = status => all.filter(x => x.status === status).length;

  return ctx.reply(
    `📊 STATISTICS\n\nTotal: ${all.length}\nPending: ${count("PENDING")}\nApproved: ${count("APPROVED")}\nRejected: ${count("REJECTED")}\nUnique generated: ${generated.size}`
  );
});

bot.action("help", async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;

  return ctx.reply(
    "Generate candidates, adjust filters, review quality, manually check availability in Telegram, then approve or reject.\n\nQuality scores are estimates, not market values or availability guarantees."
  );
});

bot.on("text", async ctx => {
  if (!isAdmin(ctx)) return;

  const cfg = getSettings(ctx.from.id);
  const input = ctx.message.text.trim();

  if (cfg.waiting === "quality") {
    cfg.waiting = null;
    const n = Number(input);

    if (!Number.isInteger(n) || n < 0 || n > 100) {
      return ctx.reply("Enter a number between 0 and 100.");
    }

    cfg.minQuality = n;
    return ctx.reply(`Minimum quality: ${n}`, mainMenu());
  }

  if (cfg.waiting === "length") {
    cfg.waiting = null;
    const values = input.split(/\s+/).map(Number);

    if (
      values.length !== 2 ||
      !values.every(Number.isInteger) ||
      values[0] < 5 ||
      values[1] > 32 ||
      values[0] > values[1]
    ) {
      return ctx.reply("Example: 5 12");
    }

    cfg.minLength = values[0];
    cfg.maxLength = values[1];

    return ctx.reply(
      `Length filter: ${values[0]}–${values[1]}`,
      mainMenu()
    );
  }

  return ctx.reply("Use the buttons below.", mainMenu());
});

app.listen(CONFIG.PORT, "0.0.0.0", () => {
  console.log("Web server running");
});

bot.launch().then(() => {
  console.log("USERNAME HUNTER V9 started");
}).catch(console.error);

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
