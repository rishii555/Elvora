import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

describe("After-Login Template, Color Theme & Progressive Loading Suite", () => {
  const globalsPath = path.join(__dirname, "../app/globals.css");
  const tailwindPath = path.join(__dirname, "../tailwind.config.ts");
  const layoutPath = path.join(__dirname, "../app/(dashboard)/layout.tsx");
  const dashboardPath = path.join(__dirname, "../app/(dashboard)/dashboard/page.tsx");
  const introPath = path.join(__dirname, "../components/dashboard/after-login-intro.tsx");
  const loginPath = path.join(__dirname, "../app/(auth)/login/page.tsx");
  const settingsPath = path.join(__dirname, "../app/(dashboard)/settings/page.tsx");

  it("1. Global theme tokens apply Warm Stone (#EBE9E5) + Forest Sage Green (#3A6B4C)", () => {
    const globals = fs.readFileSync(globalsPath, "utf-8");
    const tw = fs.readFileSync(tailwindPath, "utf-8");

    expect(globals).toContain("--background: #ebe9e5");
    expect(globals).toContain("--primary: #3a6b4c");
    expect(globals).toContain("--card: #fafaf7");
    expect(globals).toContain(".elvora-warm-theme");
    expect(globals).toContain(".elvora-data-loading");
    expect(globals).toContain(".elvora-bar-striped");

    expect(tw).toContain("#3A6B4C");
    expect(tw).toContain("#EBE9E5");
    expect(tw).toContain("#FAFAF7");
  });

  it("2. Login flow triggers the after-login intro animation via sessionStorage", () => {
    const login = fs.readFileSync(loginPath, "utf-8");
    const intro = fs.readFileSync(introPath, "utf-8");

    expect(login).toContain('sessionStorage.setItem("elvora_play_login_intro", "1")');
    expect(login).toContain('sessionStorage.setItem("elvora_login_intro_ts"');
    expect(intro).toContain("elvora_login_intro_ts");
    expect(intro).toContain("BrandEmblem");
    expect(intro).toContain("320vmax");
  });

  it("3. Dashboard shell uses slim floating icon rail and AfterLoginIntro", () => {
    const layout = fs.readFileSync(layoutPath, "utf-8");

    expect(layout).toContain("UiPreferencesProvider");
    expect(layout).toContain("AfterLoginIntro");
    expect(layout).toContain("BrandEmblem");
    expect(layout).toContain("elvora-reveal");
    expect(layout).toContain("Replay Login Intro");
  });

  it("4. Dashboard page preserves live API metrics with progressive blur-to-sharp loading", () => {
    const dash = fs.readFileSync(dashboardPath, "utf-8");

    // Must fetch real tenant metrics
    expect(dash).toContain("/api/dashboard/metrics?range=");
    // Must use progressive unblur loading classes & striped peak bar
    expect(dash).toContain("elvora-data-loading");
    expect(dash).toContain("elvora-data-ready");
    expect(dash).toContain("elvora-bar-striped");
    // Must preserve all 6 KPIs and alert/ledger panels
    expect(dash).toContain("todaySales");
    expect(dash).toContain("monthlySales");
    expect(dash).toContain("invoiceCount");
    expect(dash).toContain("estimatedProfit");
    expect(dash).toContain("outstandingReceivables");
    expect(dash).toContain("lowStockCount");
    expect(dash).toContain("recentInvoices");
    expect(dash).toContain("recentPurchases");
  });

  it("5. Settings page includes Appearance & Motion controls", () => {
    const settings = fs.readFileSync(settingsPath, "utf-8");

    expect(settings).toContain("APPEARANCE");
    expect(settings).toContain("Tilted Cards");
    expect(settings).toContain("Reduce Motion");
    expect(settings).toContain("Replay Intro");
  });
});
