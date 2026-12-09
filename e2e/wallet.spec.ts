import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

const RECIPIENT = "mbd1lc02ejm369kgm0pyg27v86rqfpfv8xfv5npv55"; // @test
const FEE = "0,000334 MBD";

async function go(page: Page, hash: string) {
  await page.evaluate((next) => {
    window.location.hash = next;
  }, hash);
  await page.waitForTimeout(500);
}

async function slide(page: Page) {
  const slider = page.getByRole("slider");
  await slider.focus();
  await page.keyboard.press("Enter");
}

async function createWallet(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Создать кошелёк" }).click();
  await page.getByRole("button", { name: "Продолжить" }).click();

  const phraseHeading = page.getByRole("heading", { name: /24 слова/ });
  try {
    await expect(phraseHeading).toBeVisible({ timeout: 60_000 });
  } catch (error) {
    const banner = page.locator(".banner--error");
    if (await banner.isVisible().catch(() => false)) {
      const text = (await banner.textContent()) ?? "";
      if (/cooldown|фаусет|подождать/i.test(text)) {
        await page.waitForTimeout(65_000);
        await page.getByRole("button", { name: "Попробовать снова" }).click();
        await expect(phraseHeading).toBeVisible({ timeout: 60_000 });
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  }

  await page.getByRole("button", { name: "Понятно" }).click();
  await page.getByRole("button", { name: "Я готов записывать" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Я сохранил — войти" }).click();
  await expect(page.getByRole("region", { name: "Баланс" })).toBeVisible({ timeout: 20_000 });
}

test("onboarding, sponsored send, receipt, pause and pay", async ({ page }) => {
  test.setTimeout(240_000);
  await createWallet(page);

  // The faucet grants a fee allowance, so the new account is sponsored.
  await go(page, "#/settings");
  await page.getByRole("button", { name: /^Спонсорство/ }).click();
  await expect(page.getByText(/Комиссии оплачивает/)).toBeVisible();
  await page.getByRole("button", { name: "Закрыть" }).click();

  // Sponsored send: the fee row shows the real fee and 0 MBD for the user.
  await go(page, `#/send?to=${RECIPIENT}&amount=0.001`);
  await page.getByRole("button", { name: "Продолжить" }).click();
  await expect(page.getByText("Комиссия сети")).toBeVisible();
  await expect(page.getByText(FEE)).toBeVisible();
  await expect(page.getByText(/оплачивает/)).toBeVisible();
  await expect(page.getByText("0 MBD", { exact: true })).toBeVisible();
  await slide(page);
  await expect(page.getByRole("region", { name: "Баланс" })).toBeVisible({ timeout: 20_000 });

  // Receipt: full recipient address and the actual fee with its sponsor.
  const sent = page.getByRole("button", { name: /Отправлено/ }).first();
  await expect(sent).toBeVisible({ timeout: 30_000 });
  await sent.click();
  await page.locator(".tx-sheet__handle").click();
  await page.waitForTimeout(400);
  await expect(page.getByText("Получатель")).toBeVisible();
  await expect(page.getByText(RECIPIENT)).toBeVisible();
  await expect(page.getByText("Комиссия сети")).toBeVisible();
  await expect(page.getByText(FEE)).toBeVisible();
  await expect(page.getByText(/оплатил mbd15ce/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  // Pause the sponsor: the next fee is charged from the wallet balance.
  await go(page, "#/settings");
  await page.getByRole("button", { name: /^Спонсорство/ }).click();
  await page.getByRole("button", { name: "Платить комиссию самому" }).click();
  await page.getByRole("button", { name: /^Спонсорство/ }).click();
  await expect(
    page.getByRole("button", { name: "Снова пользоваться спонсором" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Закрыть" }).click();

  await go(page, `#/send?to=${RECIPIENT}&amount=0.001`);
  await page.getByRole("button", { name: "Продолжить" }).click();
  await expect(page.getByText("Комиссия сети")).toBeVisible();
  await expect(page.getByText(/газ .*лимит/)).toBeVisible();
  await expect(page.getByText(FEE)).toBeVisible();
  await expect(page.getByText(/оплачивает/)).toHaveCount(0);
  await slide(page);
  await expect(page.getByRole("region", { name: "Баланс" })).toBeVisible({ timeout: 20_000 });

  // Re-enable the sponsor for the payment below.
  await go(page, "#/settings");
  await page.getByRole("button", { name: /^Спонсорство/ }).click();
  await page.getByRole("button", { name: "Снова пользоваться спонсором" }).click();
  await page.getByRole("button", { name: /^Спонсорство/ }).click();
  await expect(
    page.getByRole("button", { name: "Платить комиссию самому" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Закрыть" }).click();

  // Scan a link manually and land on a prefilled send form.
  await go(page, "#/send");
  await page.getByRole("button", { name: "Сканировать", exact: true }).click();
  await page
    .getByPlaceholder("mbd1…, @ник или ссылка")
    .fill(`mbd:${RECIPIENT}?amount=0.002&memo=scan`);
  await page.getByRole("button", { name: "Открыть", exact: true }).click();
  await expect(page.getByText("0,002 MBD")).toBeVisible();
  await expect(page.locator('input[value="scan"]')).toBeVisible();

  // Pay an invoice created by the demo customer.
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const output = execFileSync(process.execPath, ["e2e/create-intent.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  const intentId = output.trim().split("\n").pop();
  if (!intentId) throw new Error("intent helper returned no id");

  await go(page, `#/pay/${intentId}`);
  await expect(page.getByText("0,001 MBD")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Комиссия сети")).toBeVisible();
  await expect(page.getByText(/оплачивает/)).toBeVisible();
  await slide(page);
  await expect(page.getByText("Счёт оплачен")).toBeVisible({ timeout: 20_000 });
});


test("path links redirect into the hash router", async ({ page }) => {
  await page.goto(
    "/send?to=mbd1lc02ejm369kgm0pyg27v86rqfpfv8xfv5npv55&amount=0.002&memo=universal",
  );
  await expect(page).toHaveURL(/#\/send\?.*amount=0\.002/);
  await expect(page).toHaveURL(/memo=universal/);
});
