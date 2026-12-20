import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { Client } from "pg";
import { v7 as uuidv7 } from "uuid";
import { database, FRONTEND_URL } from "./env.mjs";

export const PASSWORD = "Mat-khau-thu-1";

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new Client(database);
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}

export interface TestUser {
  email: string;
  name: string;
}

/** A verified account, written to the database so that no email is sent. */
export async function createUser(
  role: "customer" | "admin" = "customer",
): Promise<TestUser> {
  const id = uuidv7();
  const user = { email: `${id}@example.com`, name: `Khách ${id.slice(-6)}` };
  await query(
    `INSERT INTO "user" (id, name, email, email_verified, role, is_anonymous)
     VALUES ($1, $2, $3, true, $4, false)`,
    [id, user.name, user.email, role],
  );
  await query(
    `INSERT INTO account (id, user_id, account_id, provider_id, password)
     VALUES ($1, $2::uuid, $2::uuid::text, 'credential', $3)`,
    [uuidv7(), id, await hashPassword(PASSWORD)],
  );
  return user;
}

/** Signs in without the form; the cookies stay in the page's browser context. */
export async function signIn(page: Page, user: TestUser) {
  const response = await page.request.post("/api/auth/sign-in/email", {
    data: { email: user.email, password: PASSWORD },
    headers: {
      origin: FRONTEND_URL,
      // better-auth allows a few sign-ins per address and 10 seconds.
      "x-forwarded-for": `10.${randomUUID()
        .match(/[0-9a-f]{2}/g)!
        .slice(0, 3)
        .map((hex) => parseInt(hex, 16))
        .join(".")}`,
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
}

export async function fillSignInForm(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

export async function productId(sku: string): Promise<string> {
  const [row] = await query<{ id: string }>("SELECT id FROM product WHERE sku = $1", [sku]);
  return row.id;
}

/** Stock of a product, or of one variant, by SKU. */
export async function stockOf(sku: string): Promise<number> {
  const [row] = await query<{ stock_quantity: number }>(
    `SELECT stock_quantity FROM product WHERE sku = $1
     UNION ALL SELECT stock_quantity FROM product_variant WHERE sku = $1`,
    [sku],
  );
  return row.stock_quantity;
}

export async function addToCart(page: Page, sku: string) {
  await page.goto(`/product/${await productId(sku)}`);
  await page.getByRole("button", { name: "Thêm vào giỏ hàng" }).click();
  await expect(page.getByText("Đã thêm sản phẩm vào giỏ hàng")).toBeVisible();
}

/** Fills in the address dialog of the checkout page. */
export async function addAddress(page: Page) {
  await page.getByRole("button", { name: "Thêm địa chỉ" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Họ tên người nhận").fill("Nguyễn Thử Nghiệm");
  await dialog.getByLabel("Số điện thoại").fill("0912345678");
  await dialog.getByLabel("Tỉnh / Thành phố").click();
  await page.getByRole("option", { name: "Hà Nội" }).click();
  await dialog.getByLabel("Phường / Xã").click();
  await page.getByRole("option").first().click();
  await dialog.getByLabel("Địa chỉ", { exact: true }).fill("12 Phố Thử");
  await dialog.getByRole("button", { name: "Lưu địa chỉ" }).click();
  await expect(dialog).toBeHidden();
}

/** The amount on a summary line such as "Tổng cộng". */
export const amountOf = (page: Page, label: string) =>
  page.locator("dl > div").filter({ hasText: label }).locator("dd");

/** Buys one piece with cash on delivery and ends on the order page. */
export async function placeCodOrder(page: Page, sku: string): Promise<string> {
  await addToCart(page, sku);
  await page.goto("/checkout");
  await addAddress(page);
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page.getByText("Đặt hàng thành công!")).toBeVisible();
  return new URL(page.url()).pathname.split("/").pop()!;
}
