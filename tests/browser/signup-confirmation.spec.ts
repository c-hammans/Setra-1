import {randomBytes,randomUUID} from "node:crypto";
import {createServer} from "node:http";
import {expect,test} from "@playwright/test";

test.skip(process.env.SETRA_E2E_SIGNUP!=="1","Run against a local preview configured for the test Auth server");
test.use({actionTimeout:8_000});

test("a fresh signup confirms in another browser; previews, expired links and replays cannot sign in",async({browser,baseURL})=>{
  const origin=new URL(baseURL!);
  expect(origin.hostname).toBe("127.0.0.1");
  const validToken=randomBytes(28).toString("hex"),expiredToken=randomBytes(28).toString("hex");
  const user={id:randomUUID(),aud:"authenticated",role:"authenticated",email:"fresh-signup@example.test",
    app_metadata:{provider:"email",providers:["email"]},user_metadata:{display_name:"Signup Test"},created_at:new Date().toISOString()};
  const expires=Math.floor(Date.now()/1000)+3600;
  const accessToken=[{alg:"HS256",typ:"JWT"},{sub:user.id,exp:expires,role:user.role},{}]
    .map(part=>Buffer.from(JSON.stringify(part)).toString("base64url")).join(".");
  let signups=0,verifications=0,used=false;
  const stub=createServer(async(request,response)=>{
    response.setHeader("Access-Control-Allow-Origin",origin.origin);
    response.setHeader("Access-Control-Allow-Headers",request.headers["access-control-request-headers"]||"authorization, apikey, content-type");
    response.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
    response.setHeader("Content-Type","application/json");
    if(request.method==="OPTIONS"){response.writeHead(204).end();return;}
    const path=new URL(request.url!,"http://localhost").pathname;
    if(path==="/auth/v1/signup"){
      signups++;
      response.end(JSON.stringify({...user,identities:[]}));
    }else if(path==="/auth/v1/verify"&&request.method==="POST"){
      const chunks=[];
      for await(const chunk of request)chunks.push(chunk);
      const {token_hash,type}=JSON.parse(Buffer.concat(chunks).toString());
      verifications++;
      if(token_hash===validToken&&type==="email"&&!used){
        used=true;
        response.end(JSON.stringify({access_token:accessToken,refresh_token:"test-refresh",expires_in:3600,
          expires_at:expires,token_type:"bearer",user:{...user,email_confirmed_at:new Date().toISOString()}}));
      }else response.writeHead(403).end('{"code":"otp_expired","message":"Token has expired or is invalid"}');
    }else if(path==="/auth/v1/user"&&request.headers.authorization===`Bearer ${accessToken}`){
      response.end(JSON.stringify(user));
    }else response.writeHead(404).end("{}");
  });
  await new Promise<void>((resolve,reject)=>stub.once("error",reject).listen(3142,"127.0.0.1",resolve));
  const signup=await browser.newContext(),confirmed=await browser.newContext(),rejected=await browser.newContext();
  const link=(token:string)=>new URL(`/auth/confirm?token_hash=${token}`,origin).href;
  const sessionCookie=(context:typeof confirmed)=>context.cookies().then(cookies=>cookies.some(cookie=>/auth-token(?:\.\d+)?$/.test(cookie.name)));
  try{
    const startingPage=await signup.newPage();
    await startingPage.goto(origin.href);
    await startingPage.getByRole("button",{name:"Create an account"}).click();
    await startingPage.getByLabel(/^NAME$/i).fill("Signup Test");
    await startingPage.getByLabel(/^EMAIL$/i).fill(user.email);
    await startingPage.getByLabel(/^PASSWORD$/i).fill("not-a-real-password-1");
    await startingPage.getByRole("button",{name:"Create account",exact:true}).click();
    await expect(startingPage.getByRole("status")).toContainText("Check your email");
    expect(signups).toBe(1);

    const page=await confirmed.newPage();
    const preview=await rejected.newPage();
    const landing=await preview.goto(link(validToken));
    expect(landing?.headers()["cache-control"]).toContain("no-store");
    await expect(preview.getByRole("button",{name:"Confirm and sign in"})).toBeVisible();
    const crossOrigin=await preview.request.post(new URL("/auth/confirm",origin).href,{
      headers:{origin:"https://other.example.test"},form:{token_hash:validToken},
    });
    expect(crossOrigin.status()).toBe(403);
    expect(verifications).toBe(0);
    expect(await sessionCookie(rejected)).toBe(false);
    await page.goto(link(validToken));
    await page.getByRole("button",{name:"Confirm and sign in"}).click();
    await expect(page).toHaveURL(origin.href);
    expect(await sessionCookie(confirmed)).toBe(true);
    expect(await sessionCookie(signup)).toBe(false);

    for(const token of [validToken,expiredToken]){
      await preview.goto(link(token));
      await preview.getByRole("button",{name:"Confirm and sign in"}).click();
      await expect(preview.getByRole("heading",{name:"This confirmation link can’t be used"})).toBeVisible();
      expect(await sessionCookie(rejected)).toBe(false);
      expect(preview.url()).not.toContain(token);
    }
    expect(verifications).toBe(3);
  }finally{
    await Promise.allSettled([signup.close(),confirmed.close(),rejected.close()]);
    stub.closeAllConnections();
    await new Promise<void>((resolve,reject)=>stub.close(error=>error?reject(error):resolve()));
  }
});
