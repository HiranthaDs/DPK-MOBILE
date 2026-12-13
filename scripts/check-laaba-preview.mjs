import { chromium } from '@playwright/test';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
await page.locator('.lp-product-grid article').first().waitFor({timeout:45000});
await page.locator('.lp-hero-device img').evaluate(img=>img.decode()).catch(()=>{});
await page.screenshot({path:'test-results/laaba-desktop.png',fullPage:true});
const product=await page.locator('.lp-product-grid article a').first().getAttribute('href');
for (const width of [320,390,768]) {
 await page.setViewportSize({width,height:900});
 await page.screenshot({path:`test-results/laaba-${width}.png`,fullPage:true});
 console.log('Home',width,'overflow',await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
}
await page.setViewportSize({width:1440,height:1000});
await page.goto('http://127.0.0.1:5173'+product,{waitUntil:'domcontentloaded'});
await page.locator('.detail-copy h1').waitFor({timeout:45000});
await page.screenshot({path:'test-results/laaba-product.png',fullPage:true});
await page.setViewportSize({width:390,height:844});
await page.screenshot({path:'test-results/laaba-product-mobile.png',fullPage:true});
console.log('Product mobile overflow',await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
await page.goto('http://127.0.0.1:5173/about');
await page.screenshot({path:'test-results/laaba-about-mobile.png',fullPage:true});
console.log('About mobile overflow',await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
console.log('Browser errors',errors);
await browser.close();
