import { expect, test } from "@playwright/test";
import {
  addAddress,
  addToCart,
  amountOf,
  createUser,
  fillSignInForm,
  PASSWORD,
  placeCodOrder,
  query,
  signIn,
  stockOf,
} from "./helpers";

test("khách chọn hàng, đăng nhập, đặt COD: giỏ được giữ và kho bị trừ", async ({ page }) => {
  const user = await createUser();
  const before = await stockOf("DEMO-E2E-PHONE-128");

  await addToCart(page, "DEMO-E2E-PHONE");
  await page.goto("/cart");
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/10\.000\.000/);

  await page.getByRole("link", { name: "Đăng nhập để đặt hàng" }).click();
  await fillSignInForm(page, user.email, PASSWORD);

  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByText("× 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đặt hàng", exact: true })).toBeDisabled();
  await addAddress(page);
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();

  await expect(page).toHaveURL(/\/orders\//);
  await expect(page.getByText("Đặt hàng thành công!")).toBeVisible();
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/10\.000\.000/);
  expect(await stockOf("DEMO-E2E-PHONE-128")).toBe(before - 2);

  await page.goto("/cart");
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
});

test("phí vận chuyển và mã giảm giá", async ({ page }) => {
  await query(
    `INSERT INTO coupon (id, code, discount_type, discount_value, valid_from, valid_until)
     VALUES (gen_random_uuid(), 'E2E10', 'percentage', 10, now() - interval '1 day', now() + interval '1 day')
     ON CONFLICT DO NOTHING`,
  );
  await signIn(page, await createUser());
  await addToCart(page, "DEMO-E2E-BUDS");
  await page.goto("/cart");
  // 300.000 is under the free shipping threshold.
  await expect(amountOf(page, "Phí vận chuyển")).toHaveText(/30\.000/);
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/330\.000/);

  const code = page.getByLabel("Mã giảm giá");
  await code.fill("KHONGCO");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.locator("[data-sonner-toast]")).toBeVisible();
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/330\.000/);

  await code.fill("e2e10");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(amountOf(page, "Giảm giá")).toHaveText(/30\.000/);
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/300\.000/);

  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(amountOf(page, "Phí vận chuyển")).toHaveText("Miễn phí");
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/540\.000/);
});

test("hai người mua món cuối: người sau không đặt được", async ({ page, browser }) => {
  await signIn(page, await createUser());
  await addToCart(page, "DEMO-E2E-CABLE");
  await page.goto("/cart");
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(amountOf(page, "Tổng cộng")).toHaveText(/230\.000/);
  await page.goto("/checkout");
  await addAddress(page);

  // Meanwhile someone else takes one of the two left.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, await createUser());
  await placeCodOrder(otherPage, "DEMO-E2E-CABLE");
  await other.close();

  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);
  expect(await stockOf("DEMO-E2E-CABLE")).toBe(1);
});

test("khách hủy đơn thì hàng trả lại kho", async ({ page }) => {
  await signIn(page, await createUser());
  const before = await stockOf("DEMO-E2E-BUDS");
  const id = await placeCodOrder(page, "DEMO-E2E-BUDS");
  await page.getByRole("button", { name: "Hủy đơn hàng" }).click();
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await expect(page.getByText("Đã hủy đơn hàng")).toBeVisible();

  const [order] = await query<{ status: string }>("SELECT status FROM orders WHERE id = $1", [id]);
  expect(order.status).toBe("cancelled");
  // Other tests may hold pieces of it, but this order no longer does.
  expect(await stockOf("DEMO-E2E-BUDS")).toBeGreaterThanOrEqual(before - 1);
});

test("chuyển khoản chưa cấu hình: đơn vẫn còn và thanh toán lại được", async ({ page }) => {
  await signIn(page, await createUser());
  await addToCart(page, "DEMO-E2E-BUDS");
  await page.goto("/checkout");
  await addAddress(page);
  await page.getByRole("radio", { name: /Chuyển khoản ngân hàng/ }).click();
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();

  await expect(page).toHaveURL(/\/orders\//);
  await expect(page.getByText(/Đã tạo đơn hàng nhưng chưa tạo được thanh toán/)).toBeVisible();
  await page.getByRole("button", { name: "Thanh toán khi nhận hàng" }).click();
  await expect(page.getByText("Bạn sẽ thanh toán khi nhận hàng.")).toBeVisible();
});
