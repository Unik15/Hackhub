import fs from "node:fs";
import puppeteer from "puppeteer";

const BASE = "http://localhost:5173";
const API = "http://localhost:5000/api";
const OUT = "/tmp/opencode/shots";
const demo = JSON.parse(fs.readFileSync("/tmp/opencode/demo_ids.json", "utf8"));
const demoIds = new Set(demo.hackathonIds.map((h) => h.id));
const demoPassword = "HackHub@Demo2026";
const organizerEmail = demo.organizerEmail;
const adminEmail = demo.adminEmail;

async function getAllListings() {
  const all = [];
  let page = 1;
  while (true) {
    const res = await fetch(`${API}/hackathons?page=${page}&limit=50`);
    const data = await res.json();
    all.push(...(data.items || []));
    if ((data.items || []).length < 50 || all.length >= (data.total || 0)) break;
    page++;
  }
  return all.filter((h) => demoIds.has(h.id));
}

async function prep(page) {
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error("PAGE ERROR:", msg.text().slice(0, 300));
  });
  page.on("pageerror", (err) => console.error("PAGE EXCEPTION:", String(err).slice(0, 300)));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
}

async function shot(page, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `${OUT}/${name}.png`, type: "png", fullPage: false });
  console.log("captured", name);
}

async function login(page, email) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.waitForSelector('input[type="email"]', { timeout: 15000 });
  await page.type('input[type="email"]', email, { delay: 15 });
  await page.type('input[type="password"]', demoPassword, { delay: 15 });
  await Promise.all([
    page.waitForFunction(() => !location.pathname.startsWith("/login"), { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 15000 }).catch(() => {});
}

async function main() {
  const curated = await getAllListings();
  console.log("curated listings", curated.length);
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome-stable",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--force-color-profile=srgb", "--font-render-hinting=none"],
  });

  const publicPage = await browser.newPage();
  await prep(publicPage);

  await publicPage.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1200));
  await shot(publicPage, "01-home");

  await publicPage.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 500));
  await shot(publicPage, "02-login");

  const orgPage = await browser.newPage();
  await prep(orgPage);
  await orgPage.setRequestInterception(true);
  orgPage.on("request", (req) => {
    const url = new URL(req.url());
    if (url.pathname === "/api/hackathons" && !req.url().includes("/nearby")) {
      return req.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: curated, total: curated.length, page: 1, limit: 50 }),
      });
    }
    req.continue();
  });
  await login(orgPage, organizerEmail);

  await orgPage.goto(`${BASE}/explore`, { waitUntil: "networkidle0" });
  await orgPage.waitForFunction(() => document.body.innerText.includes("Smart India Hackathon"), { timeout: 15000 });
  await shot(orgPage, "03-explore");

  const detailId = demo.hackathonIds.find((h) => h.title.startsWith("Smart India")).id;
  await orgPage.goto(`${BASE}/hackathon/${detailId}`, { waitUntil: "networkidle0" });
  await orgPage.waitForFunction(() => document.body.innerText.includes("About this hackathon") || document.body.innerText.includes("Smart India"), { timeout: 15000 });
  await shot(orgPage, "04-details");

  await orgPage.goto(`${BASE}/`, { waitUntil: "networkidle0" });
  await orgPage.evaluate(() => {
    const buttons = [...document.querySelectorAll("button")];
    const target = buttons.find((b) => b.textContent.trim().includes("Submit Hackathon"));
    target?.click();
  });
  await orgPage.waitForSelector('input[name="title"]', { timeout: 15000 });
  await orgPage.type('input[name="title"]', "Himalayan Climate Resilience Sprint", { delay: 10 });
  await orgPage.type('input[name="url"]', "https://demo.hackhub.local/himalayan-climate-resilience-sprint", { delay: 10 });
  await orgPage.evaluate(() => {
    const buttons = [...document.querySelectorAll("button")];
    const target = buttons.find((b) => b.textContent.trim().startsWith("Next"));
    target?.click();
  });
  await new Promise((r) => setTimeout(r, 900));
  await shot(orgPage, "05-submit");

  const adminCtx = await browser.createBrowserContext();
  const adminPage = await adminCtx.newPage();
  await prep(adminPage);
  await login(adminPage, adminEmail);
  await adminPage.goto(`${BASE}/admin/reviews`, { waitUntil: "networkidle0" });
  await adminPage.waitForFunction(() => document.body.innerText.includes("Uttarakhand Student Hackfest"), { timeout: 15000 });
  await shot(adminPage, "06-admin");

  await browser.close();
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
