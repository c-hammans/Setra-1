import {expect,test,type Locator,type Page} from "@playwright/test";

const longText="LongTrainingMetricIdentifierWithoutSpacesThatMustWrapOnAnIPhone".repeat(3);
const stamp="2026-11-23T10:00:00Z";
const confidence={level:"medium",summary:longText,gaps:[longText]};

async function mockAdaptive(page:Page){
  await page.route("**/api/adaptive/weekly-review",route=>route.fulfill({json:{
    targetWeekStart:"2026-11-23",targetWeekEnd:"2026-11-29",canGenerate:true,sourceChanged:true,
    reviews:[{id:"review-1",weekStart:"2026-11-23",weekEnd:"2026-11-29",status:"ready",content:{
      weekAtAGlance:[longText],whatWentWell:[longText],worthNoting:[longText],lookingAhead:[longText],dataConfidence:confidence,
    }}],
  }}));
  await page.route("**/api/adaptive/recommendations",route=>route.fulfill({json:{
    recommendations:[{id:"rec-1",type:"maintain",confidence:"medium",title:"Keep the next week steady",recommendation:longText,evidence:[longText]}],
  }}));
  await page.route("**/api/adaptive/ask-setra*",route=>route.fulfill({json:{
    threads:[{id:"thread-1",title:longText,createdAt:stamp,updatedAt:stamp}],threadId:"thread-1",limits:{maxQuestionLength:500},
    turns:[{id:"turn-1",threadId:"thread-1",question:longText,status:"ready",createdAt:stamp,links:[{targetType:"analytics",path:"/#advanced-analytics",label:longText}],
      answer:{facts:[longText],interpretation:longText,recommendations:[longText],dataConfidence:confidence,suggestedFollowUps:[longText],safetyNote:null}}],
  }}));
  await page.route("**/api/adaptive/plan-adjustments**",route=>route.fulfill({json:{proposals:[]}}));
}

async function fits(section:Locator,width:number){
  await expect(section).toBeVisible();
  const size=await section.evaluate(element=>({
    scroll:element.scrollWidth, client:element.clientWidth, right:element.getBoundingClientRect().right,
    className:element.className,
    overflow:[...element.querySelectorAll<HTMLElement>("*")].filter(child=>child.clientWidth>0 && child.scrollWidth>child.clientWidth+1 && !child.closest(".analytics-chart-bars")).slice(0,8).map(child=>`${child.tagName}.${child.className} ${child.scrollWidth}/${child.clientWidth}`),
  }));
  expect(size.scroll,`${size.className}: ${size.overflow.join(", ")}`).toBeLessThanOrEqual(size.client+1);
  expect(size.right).toBeLessThanOrEqual(width+1);
}

for(const width of [320,375,390,430,1280])test(`Premium analytics stays inside a ${width}px viewport with a full year's data`,async({page})=>{
  await page.setViewportSize({width,height:820});
  await page.goto("/test-plan-adjustment?plusProgress&plan=premium");
  const analytics=page.locator(".advanced-analytics");
  await expect(analytics.getByRole("heading",{name:"Training, in context."})).toBeVisible();
  for(const label of ["4 weeks","12 weeks","6 months","1 year","All time"]){
    const range=analytics.getByRole("button",{name:label,exact:true});
    await range.click();
    await expect(range).toHaveAttribute("aria-pressed","true");
    await fits(analytics,width);
    await fits(analytics.getByRole("group",{name:"Analytics time range"}),width);
    for(const chart of await analytics.locator(".analytics-chart").all())await fits(chart,width);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
});

test("Setra Plus and locked Progress previews fit a narrow iPhone",async({page})=>{
  await page.setViewportSize({width:320,height:700});
  await page.goto("/premium");
  await fits(page.locator(".plus-feature-hub"),320);
  await fits(page.locator(".premium-plan-grid"),320);
  await page.goto("/test-plan-adjustment?plusProgress&plan=free");
  for(const selector of [".locked-analytics",".adaptive-locked",".adaptive-recommendations-locked",".ask-setra-locked"])
    await fits(page.locator(selector),320);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

for(const width of [320,390,1280])test(`Adaptive content and controls fit at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:820});
  await mockAdaptive(page);
  await page.goto("/test-plan-adjustment?plusProgress&plan=adaptive");
  await expect(page.getByRole("heading",{name:"Keep the next week steady"})).toBeVisible();
  await expect(page.getByText("WEEK AT A GLANCE")).toBeVisible();
  await expect(page.locator(".ask-setra-turns article")).toHaveCount(1);
  await page.getByText("View evidence",{exact:true}).click();
  await page.locator(".adaptive-confidence summary").click();
  await page.locator(".ask-setra-answer summary").click();
  for(const selector of [".adaptive-review",".adaptive-recommendations",".ask-setra",".plan-adjustments"])
    await fits(page.locator(selector),width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await page.getByRole("button",{name:"Plan adjustment history",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Plan adjustment history"});
  await fits(dialog,width);
  await dialog.getByRole("button",{name:"Close plan adjustment"}).click();
  await expect(dialog).not.toBeVisible();
});
