import { expect, test } from "@playwright/test";

test("chân trang dẫn tới các trang hỗ trợ và có thông tin liên hệ bấm được", async ({ page }) => {
  await page.goto("/product/catalog");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "0869 547 255" })).toHaveAttribute(
    "href",
    "tel:+84869547255",
  );
  await expect(footer.locator("a[href^='mailto:']")).toBeVisible();

  for (const name of [
    "Vận chuyển",
    "Thanh toán",
    "Đổi trả hàng",
    "Chính sách bảo hành",
    "Điều khoản dịch vụ",
    "Chính sách bảo mật",
  ]) {
    await footer.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    // A missing text would show its key instead.
    await expect(page.getByRole("main")).not.toContainText("support.");
  }
});

test("trung tâm trợ giúp mở được câu trả lời, trang hỗ trợ lạ trả về 404", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Hỗ trợ" }).click();
  await expect(page).toHaveURL(/\/support$/);
  await page.getByText("Tôi muốn hủy đơn hàng thì làm thế nào?").click();
  await expect(page.getByText(/Mở đơn hàng và chọn Hủy đơn hàng/)).toBeVisible();
  expect((await page.goto("/support/khong-co"))?.status()).toBe(404);
});
