import { describe, expect, it, vi } from "vitest";
import { authorizeAdmin } from "../../supabase/functions/city-food-api/access";

describe("City Food admin access", () => {
  const request = new Request("https://example.test/admin/orders");
  it("rejects unauthenticated callers even when a membership lookup would succeed", async () => {
    const member = vi.fn(async () => true);
    expect(await authorizeAdmin(request, async () => null, member)).toBe(false);
    expect(member).not.toHaveBeenCalled();
  });
  it("rejects authenticated users outside city_food_admins", async () => {
    expect(await authorizeAdmin(request, async () => ({ id: "user-1" }), async () => false)).toBe(false);
  });
  it("allows a verified member of city_food_admins", async () => {
    expect(await authorizeAdmin(request, async () => ({ id: "admin-1" }), async (id) => id === "admin-1")).toBe(true);
  });
});
