const { Telegraf, Markup } = require("telegraf");

const BOT_TOKEN =9067747394:AAGBrjX4tjErj_KXcSXN_9RXgHzG_83Vtgs process.env.BOT_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID || "-1005887704755";
const ADMIN_IDS = (process.env.ADMIN_IDS || "7964154412")
  .split(",")
  .map(x => x.trim())
  .filter(Boolean);

const CHECK_DELAY = 3000;
const BIRTHDAY = process.env.ROBLOX_CHECK_BIRTHDAY || "2000-01-01";

if (!BOT_TOKEN) {
  throw new Error("Missing BOT_TOKEN environment variable");
}

const bot = new Telegraf(BOT_TOKEN);

let scanning = false;
let checked = 0;
let available = 0;
let errors = 0;
let scanTask = null;

const words = [
  "vanta", "zyro", "nex", "lunar", "void", "crypt",
  "nova", "aero", "onyx", "zen", "echo", "frost",
  "pixel", "orbit", "raven", "kairo", "drift", "astro",
  "velox", "nox", "blitz", "azure", "ember", "quant"
];

const endings = [
  "x", "z", "io", "ly", "ex", "ify", "q",
  "xo", "v", "on", "ix", "zz", "hub"
];

const seen = new Set();

function isAdmin(userId) {
  return ADMIN_IDS.includes(String(userId));
}

function generateUsername() {
  const a = words[Math.floor(Math.random() * words.length)];
  const b = words[Math.floor(Math.random() * words.length)];
  const c = endings[Math.floor(Math.random() * endings.length)];

  const choices = [
    a + b,
    a + c,
    a + b + c,
    a + String(Math.floor(Math.random() * 900 + 100)),
    b + c
  ];

  return choices[Math.floor(Math.random() * choices.length)]
    .replace(/[^a-zA-Z0-9_]/g, "")
    .slice(0, 20);
}

function quality(name) {
  let score = 50;

  if (name.length <= 6) score += 25;
  else if (name.length <= 9) score += 15;
  else if (name.length <= 12) score += 5;

  if (!/\d/.test(name)) score += 10;
  if (!/(.)\1{2,}/.test(name)) score += 5;
  if (/^[a-z]+$/i.test(name)) score += 10;

  return Math.min(score, 100);
}

async function checkUsername(username) {
  const url = new URL(
    "https://auth.roblox.com/v1/usernames/validate"
  );

  url.searchParams.set("request.username", username);
  url.searchParams.set("request.birthday", BIRTHDAY);
  url.searchParams.set("request.context", "Signup");

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json"
    },
    signal: AbortSignal.timeout(12000)
  });

  if (response.status === 429) {
    throw new Error("Roblox rate limit reached");
  }

  if (!response.ok) {
    throw new Error(`Roblox returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (data.code === 0) {
    return { status: "AVAILABLE", message: data.message || "Validation accepted" };
  }

  if (data.code === 1) {
    return { status: "TAKEN", message: data.message || "Username is already in use" };
  }

  if ([2, 3, 4].includes(data.code)) {
    return { status: "INVALID", message: data.message || "Username cannot be used" };
  }

  return {
    status: "UNKNOWN",
    message: data.message || `Roblox validation code: ${data.code}`
  };
}

async function postCandidate(username) {
  const score = quality(username);

  const text =
    `🎮 ROBLOX USERNAME CANDIDATE\n\n` +
    `👤 Username: ${username}\n` +
    `⭐ Quality score: ${score}/100\n` +
    `🔎 Status: NOT TESTED\n\n` +
    `Press TEST to check it again on Roblox.`;

  await bot.telegram.sendMessage(
    CHANNEL_ID,
    text,
    Markup.inlineKeyboard([
      Markup.button.callback("🧪 TEST", `test:${username}`)
    ])
  );
}

async function scanLoop() {
  while (scanning) {
    const username = generateUsername();

    if (seen.has(username)) {
      await new Promise(resolve => setTimeout(resolve, 200));
      continue;
    }

    seen.add(username);
    checked++;

    try {
      const result = await checkUsername(username);

      if (result.status === "AVAILABLE") {
        available++;
        await postCandidate(username);
      } else if (result.status === "UNKNOWN") {
        errors++;
      }
    } catch (error) {
      errors++;

      console.error("Check error:", error.message);

      if (error.message.includes("rate limit")) {
        scanning = false;
        break;
      }
    }

    await new Promise(resolve => setTimeout(resolve, CHECK_DELAY));
  }
}

bot.start(async ctx => {
  await ctx.reply(
    "🤖 Roblox Username Checker\n\n" +
    "Use the buttons below to control the checker.",
    Markup.inlineKeyboard([
      [
        Markup.button.callback("▶️ Start scan", "start_scan"),
        Markup.button.callback("⏹ Stop scan", "stop_scan")
      ],
      [
        Markup.button.callback("📊 Statistics", "stats")
      ]
    ])
  );
});

bot.command("startscan", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.reply("You are not authorized.");
  }

  if (scanning) {
    return ctx.reply("Scanner is already running.");
  }

  scanning = true;
  scanTask = scanLoop();

  await ctx.reply("✅ Scanner started. Results will appear in your channel.");
});

bot.command("stop", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.reply("You are not authorized.");
  }

  scanning = false;
  await ctx.reply("⏹ Scanner stopped.");
});

bot.command("stats", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.reply("You are not authorized.");
  }

  await ctx.reply(
    `📊 BOT STATISTICS\n\n` +
    `Checked: ${checked}\n` +
    `Available: ${available}\n` +
    `Errors: ${errors}\n` +
    `Scanner: ${scanning ? "RUNNING" : "STOPPED"}`
  );
});

bot.action("start_scan", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.answerCbQuery("Not authorized.", { show_alert: true });
  }

  if (scanning) {
    return ctx.answerCbQuery("Scanner is already running.");
  }

  scanning = true;
  scanTask = scanLoop();

  await ctx.answerCbQuery("Scanner started.");
  await ctx.reply("✅ Scanner started.");
});

bot.action("stop_scan", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.answerCbQuery("Not authorized.", { show_alert: true });
  }

  scanning = false;

  await ctx.answerCbQuery("Scanner stopped.");
  await ctx.reply("⏹ Scanner stopped.");
});

bot.action("stats", async ctx => {
  if (!isAdmin(ctx.from.id)) {
    return ctx.answerCbQuery("Not authorized.", { show_alert: true });
  }

  await ctx.answerCbQuery("Statistics sent.");
  await ctx.reply(
    `📊 STATISTICS\n\n` +
    `Checked: ${checked}\n` +
    `Available: ${available}\n` +
    `Errors: ${errors}\n` +
    `Scanner: ${scanning ? "RUNNING" : "STOPPED"}`
  );
});

bot.action(/^test:(.+)$/, async ctx => {
  const username = ctx.match[1];

  if (!isAdmin(ctx.from.id)) {
    return ctx.answerCbQuery("Not authorized.", { show_alert: true });
  }

  await ctx.answerCbQuery("Checking with Roblox...");

  const message = ctx.callbackQuery.message;
  const chatId = message.chat.id;
  const messageId = message.message_id;

  try {
    const result = await checkUsername(username);

    const statusEmoji = {
      AVAILABLE: "🟢",
      TAKEN: "🔴",
      INVALID: "⚪",
      UNKNOWN: "🟠"
    }[result.status] || "🟠";

    const updatedText =
      `🎮 ROBLOX USERNAME CHECK\n\n` +
      `👤 Username: ${username}\n` +
      `${statusEmoji} Result: ${result.status}\n` +
      `📝 Details: ${result.message}\n\n` +
      `Checked just now.`;

    await ctx.telegram.editMessageText(
      chatId,
      messageId,
      undefined,
      updatedText
    );

    await ctx.telegram.sendMessage(
      ctx.from.id,
      `Roblox check result:\n\n` +
      `Username: ${username}\n` +
      `Result: ${result.status}\n` +
      `Details: ${result.message}\n\n` +
      `Signup page: https://www.roblox.com/`
    );

  } catch (error) {
    console.error("TEST error:", error.message);

    await ctx.telegram.sendMessage(
      ctx.from.id,
      `Could not check ${username}.\n` +
      `Reason: ${error.message}`
    );
  }
});

bot.catch(error => {
  console.error("Telegram bot error:", error);
});

bot.launch();

console.log("Roblox Username Checker is running.");

process.once("SIGINT", () => {
  scanning = false;
  bot.stop("SIGINT");
});

process.once("SIGTERM", () => {
  scanning = false;
  bot.stop("SIGTERM");
});
