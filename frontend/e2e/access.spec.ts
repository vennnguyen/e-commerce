import { expect, test, type Page } from "@playwright/test";
import {
  addToCart,
  createUser,
  fillSignInForm,
  PASSWORD,
  placeCodOrder,
  signIn,
} from "./helpers";

const slowSession = (page: Page) =>
  page.route("**/api/nest/auth/me", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });

test("sai mật khẩu thì báo lỗi và không vào được", async ({ page }) => {
  const user = await createUser();
  await page.goto("/auth/signin");
  await fillSignInForm(page, user.email, "Sai-mat-khau-1");
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/signin/);
});

test("đăng nhập không chuyển hướng ra trang web khác", async ({ page, baseURL }) => {
  const user = await createUser();
  await page.goto(`/auth/signin?redirect=${encodeURIComponent("https://example.com/x")}`);
  await fillSignInForm(page, user.email, PASSWORD);
  await expect(page).not.toHaveURL(/\/auth\/signin/);
  expect(new URL(page.url()).origin).toBe(baseURL);
});

test("chưa đăng nhập thì đặt hàng và quản trị đều đòi đăng nhập", async ({ page }) => {
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/auth\/signin\?redirect=%2Fcheckout/);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/auth\/signin\?redirect=%2Fadmin/);
});

test("khách hàng không vào được trang quản trị, không xem được đơn người khác", async ({ page, browser }) => {
  await signIn(page, await createUser());
  const id = await placeCodOrder(page, "DEMO-E2E-MOUSE");

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, await createUser());
  expect((await otherPage.goto("/admin"))?.status()).toBe(404);
  await otherPage.goto(`/orders/${id}`);
  await expect(otherPage.getByText("Không tìm thấy đơn hàng.")).toBeVisible();
  expect((await otherPage.request.get("/api/nest/dashboard/summary")).status()).toBe(403);
  await other.close();
});

test("quản trị xác nhận và giao đơn, khách thấy trạng thái mới", async ({ page, browser }) => {
  await signIn(page, await createUser());
  const id = await placeCodOrder(page, "DEMO-E2E-MOUSE");

  const office = await browser.newContext();
  const desk = await office.newPage();
  await signIn(desk, await createUser("admin"));
  await desk.goto(`/admin/orders/${id}`);
  for (const [open, submit, done] of [
    ["Xác nhận đơn", "Xác nhận", "Đã xác nhận đơn hàng"],
    ["Bắt đầu giao", "Bắt đầu giao", "Đơn hàng đang được giao"],
    ["Đã giao hàng", "Đã giao", "Đã giao đơn hàng"],
  ]) {
    await desk.getByRole("button", { name: open, exact: true }).click();
    await desk.getByRole("alertdialog").getByRole("button", { name: submit, exact: true }).click();
    await expect(desk.getByText(done)).toBeVisible();
    await expect(desk.getByRole("alertdialog")).toBeHidden();
  }
  await office.close();

  await page.reload();
  await expect(page.locator("[aria-current=step]").locator("..")).toContainText("Đã giao hàng");
  await expect(page.getByText("Đã thanh toán")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đánh giá" })).toBeVisible();
});

// "Add to cart" used to replace the session with a guest one when it was
// clicked before the page knew who the visitor was.
test("mạng chậm, bấm mua ngay khi trang vừa mở: không bị đăng xuất", async ({ page }) => {
  const user = await createUser();
  await signIn(page, user);
  await slowSession(page);
  await addToCart(page, "DEMO-E2E-MOUSE");
  await page.goto("/checkout");
  await expect(page.getByRole("button", { name: "Thêm địa chỉ" })).toBeVisible();
});

test("mạng chậm, khách vãng lai quay lại vẫn giữ giỏ cũ", async ({ page }) => {
  await addToCart(page, "DEMO-E2E-MOUSE");
  await slowSession(page);
  await addToCart(page, "DEMO-E2E-BUDS");
  await page.goto("/cart");
  await expect(page.getByRole("link", { name: /Chuột Sao Mai M1/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Tai nghe Sao Mai Buds/ }).first()).toBeVisible();
});
