import { expect, test } from "@playwright/test";
import { productId } from "./helpers";

test("trang chủ mở được, chỉ có tiếng Việt", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("link", { name: "Sản phẩm" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Giỏ hàng" }).or(page.getByRole("link", { name: "Giỏ hàng" })).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Ngôn ngữ" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("cookie ngôn ngữ cũ vẫn cho ra tiếng Việt", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "NEXT_LOCALE", value: "en", url: baseURL }]);
  await page.goto("/product/catalog");
  await expect(page.getByRole("heading", { name: "Sản phẩm", level: 1 })).toBeVisible();
});

test("lọc theo danh mục gồm cả danh mục con, và sắp theo giá", async ({ page }) => {
  await page.goto("/product/catalog");
  await expect(page.getByText("1 - 5 của 5 kết quả")).toBeVisible();

  await page.getByRole("link", { name: "Điện thoại", exact: true }).first().click();
  await expect(page.getByText("1 - 1 của 1 kết quả")).toBeVisible();
  await expect(page.locator("main")).toContainText("Điện thoại Sao Mai X1");

  await page.goto("/product/catalog?sort=price_asc");
  const names = page.locator("main section").getByText(/Sao Mai/);
  await expect(names.first()).toContainText("Cáp sạc Sao Mai C");
});

test("gợi ý khi gõ rồi mở sản phẩm bằng bàn phím", async ({ page }) => {
  await page.goto("/product/catalog");
  await page.getByRole("button", { name: "Mở ô tìm kiếm" }).click();
  const box = page.getByRole("combobox", { name: "Tìm kiếm sản phẩm..." });
  await box.fill("sao mai buds");
  await expect(page.getByRole("option", { name: /Tai nghe Sao Mai Buds/ })).toBeVisible();
  await box.press("ArrowDown");
  await box.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tai nghe Sao Mai Buds");
});

test("hết hàng thì không mua được", async ({ page }) => {
  await page.goto(`/product/${await productId("DEMO-E2E-CHARGER")}`);
  await expect(page.getByRole("button", { name: "Thêm vào giỏ hàng" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Mua ngay" })).toBeDisabled();

  // One version of the phone is sold out, the other is not.
  await page.goto(`/product/${await productId("DEMO-E2E-PHONE")}`);
  await expect(page.getByRole("button", { name: "Thêm vào giỏ hàng" })).toBeEnabled();
  await page.getByRole("button", { name: "256 GB" }).click();
  await expect(page.getByRole("button", { name: "Thêm vào giỏ hàng" })).toBeDisabled();
});

test("sản phẩm không tồn tại trả về 404", async ({ page }) => {
  const response = await page.goto("/product/01999999-9999-7999-8999-999999999999");
  expect(response?.status()).toBe(404);
});
