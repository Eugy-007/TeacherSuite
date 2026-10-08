import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));

  await page.goto('http://localhost:5173/join', { waitUntil: 'networkidle0' });
  
  // Fill in name
  await page.waitForSelector('input[placeholder="Your Name"]');
  await page.type('input[placeholder="Your Name"]', 'TestStudent');
  
  // Fill in PIN (Use a valid pin or fake pin)
  await page.waitForSelector('input[placeholder="PIN"]');
  await page.type('input[placeholder="PIN"]', 'TEST'); // Assumes TEST is a valid pin, or it will just show error.
  
  await page.click('button[type="submit"]');
  
  await new Promise(r => setTimeout(r, 3000));
  
  await browser.close();
})();
