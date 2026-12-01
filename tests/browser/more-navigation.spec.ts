import {expect,test} from "@playwright/test";

test("coaching entry points are independent for approved coaches and accepted clients",async({page})=>{
  for(const [role,expected] of [
    ["pending",["Coaching invitations (1)","Setra Plus","Friends","Apply to coach"]],
    ["coach",["Coach Portal","Setra Plus","Friends"]],
    ["client",["My Coaching","Setra Plus","Friends","Apply to coach"]],
    ["dual",["Coach Portal","My Coaching","Setra Plus","Friends"]],
  ] as const){
    await page.goto(`/test-plan-adjustment?moreNav&role=${role}`);
    await page.getByRole("button",{name:"More",exact:true}).click();
    const group=page.getByRole("group",{name:"More destinations"});
    await expect(group.getByRole("link")).toHaveCount(expected.length);
    for(const label of expected)await expect(group.getByRole("link",{name:label,exact:true})).toBeVisible();
    if(role==="dual"){
      await expect(group.getByRole("link",{name:"Coach Portal"})).toHaveAttribute("href","/coaching?view=coach");
      await expect(group.getByRole("link",{name:"My Coaching"})).toHaveAttribute("href","/coaching?view=client");
    }
  }
});

for(const width of [320,1280])test(`the same connected More menu is available inside its destinations at ${width}px`,async({page})=>{
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY!=="1","Run against a preview without Supabase credentials");
  await page.setViewportSize({width,height:800});
  await page.goto("/");
  const nav=page.getByRole("navigation",{name:"Main navigation"});
  const more=nav.getByRole("button",{name:"More",exact:true});
  const panel=nav.getByRole("group",{name:"More destinations"});
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded","true");
  const [barBounds,panelBounds]=await Promise.all([nav.boundingBox(),panel.boundingBox()]);
  expect(Math.abs(panelBounds!.y+panelBounds!.height-barBounds!.y)).toBeLessThanOrEqual(2);
  await panel.getByRole("link",{name:"Friends"}).focus();
  await page.keyboard.press("Escape");
  await expect(panel).not.toBeVisible();
  await expect(more).toBeFocused();
  await more.click();
  await panel.getByRole("link",{name:"Friends"}).click();
  await expect(page).toHaveURL(/\/friends$/);
  await expect(nav).toHaveCount(1);
  await expect(more).toHaveAttribute("aria-expanded","false");
  await expect(page.getByRole("link",{name:"Back to profile"})).toHaveCount(0);
  await more.click();
  await panel.getByRole("link",{name:"Setra Plus"}).click();
  await expect(page).toHaveURL(/\/premium$/);
  await expect(nav).toHaveCount(1);
  await expect(more).toBeVisible();
  await nav.getByRole("link",{name:"History"}).click();
  await expect(page).toHaveURL(/\?tab=history$/);
  await expect(nav.getByRole("button",{name:"History"})).toHaveAttribute("aria-current","page");
});

test("coaching, its nested pages and Settings use the intended navigation",async({page})=>{
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY!=="1","Run against a preview without Supabase credentials");
  for(const path of ["/coaching?view=client","/coaching?view=invitations","/coaching/apply","/coaching/library"]){
    await page.goto(path);
    await expect(page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"More",exact:true})).toBeVisible();
    await expect(page.getByRole("link",{name:"Back to Today",exact:true})).toHaveCount(0);
  }
  await page.goto("/coaching?view=coach");
  await expect(page.getByRole("heading",{name:"Coach access required"})).toBeVisible();
  await page.goto("/profile");
  await expect(page.locator('main a[href="/friends"],main a[href="/coaching"],main a[href="/premium"]')).toHaveCount(0);
});

test("iPhone safe areas do not paint a blur over the header or navigation",async({page})=>{
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY!=="1","Run against a preview without Supabase credentials");
  await page.setViewportSize({width:390,height:844});
  for(const [path,screen,header] of [
    ["/",".app-shell",".topbar .brand"],
    ["/friends",".friends-screen",".friends-header b"],
    ["/premium",".premium-shell",".premium-topbar .premium-brand"],
    ["/profile",".profile-screen",".profile-header b"],
    ["/notifications",".notification-screen",".notification-header b"],
    ["/awards",".awards-screen",".awards-header b"],
    ["/import",".import-app",".import-header b"],
    ["/coaching?view=client",".coaching-screen",".coaching-header"],
    ["/coaching/programs",".coach-programs-screen",".coach-programs-header b"],
    ["/coaching/analytics",".roster-analytics-screen",".roster-analytics-header b"],
    ["/coaching/progress",".athlete-progress-screen",".athlete-progress-header b"],
    ["/coaching/goals",".athlete-goals-screen",".athlete-goals-header b"],
  ]){
    await page.goto(path);
    await page.locator(header).waitFor();
    await page.evaluate(()=>document.documentElement.style.setProperty("--setra-safe-top","54px"));
    expect(await page.locator(screen).evaluate(el=>getComputedStyle(el,"::before").content)).toBe("none");
    const protectedContent = page.locator(header);
    const bounds = (await protectedContent.boundingBox())!;
    if (header.endsWith("-header")) {
      expect(parseFloat(await protectedContent.evaluate(el => getComputedStyle(el).paddingTop))).toBeGreaterThanOrEqual(54);
    } else {
      expect(bounds.y).toBeGreaterThanOrEqual(54);
    }
    if(path==="/"){
      expect(await page.locator(screen).evaluate(el=>getComputedStyle(el,"::after").backdropFilter)).toBe("none");
      await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute("content","default");
      await expect(page.locator(".topbar")).toHaveCSS("isolation","isolate");
      await expect(page.locator(".topbar .brand-mark")).toHaveCSS("filter","none");
    }
    if(path==="/friends"||path==="/premium")await expect(page.getByRole("link",{name:"Back to Today",exact:true})).toHaveCount(0);
  }
});

test("long recovery details scroll below the iPhone status bar",async({page})=>{
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY!=="1","Run against a preview without Supabase credentials");
  await page.setViewportSize({width:390,height:750});
  await page.goto("/");
  await page.getByRole("button",{name:"Weekly Preview",exact:true}).click();
  const preview=page.getByRole("dialog",{name:"Your week"});
  await preview.getByRole("button",{name:/Close/}).click();
  await expect(preview).toHaveCount(0);
  await page.locator(".app-shell").evaluate(shell=>{
    document.documentElement.style.setProperty("--setra-safe-top","54px");
    const overlay=document.createElement("div");
    overlay.className="overlay sync-recovery-overlay";
    overlay.innerHTML=`<section class="sync-recovery-dialog"><header><h2>Review saved changes</h2><button>×</button></header><div class="sync-recovery-body">${"<p>Recovery record</p>".repeat(60)}</div></section>`;
    shell.append(overlay);
  });
  const dialog=page.locator(".sync-recovery-dialog");
  const bounds=(await dialog.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(62);
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(738);
  const header=dialog.locator("header");
  const before=(await header.boundingBox())!.y;
  const scroll=await dialog.locator(".sync-recovery-body").evaluate(body=>{
    body.scrollTop=100;
    return body.scrollTop;
  });
  expect(scroll).toBeGreaterThan(0);
  expect((await header.boundingBox())!.y).toBe(before);
});
