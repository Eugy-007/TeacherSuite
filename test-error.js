import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('pageerror', error => {
    console.error('PAGE ERROR:', error.message);
  });
  
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text());
  });

  await page.goto('http://localhost:5173/admin', { waitUntil: 'networkidle0' });
  
  // Wait a bit to see if anything crashes
  await new Promise(r => setTimeout(r, 2000));
  
  await browser.close();
})();
