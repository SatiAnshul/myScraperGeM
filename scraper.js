const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
    const downloadDir = path.join(__dirname, 'downloads');
    if (!fs.existsSync(downloadDir)) {
        fs.mkdirSync(downloadDir);
    }

    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();

    console.log('Navigating to GeM all-bids page...');
    await page.goto('https://bidplus.gem.gov.in/all-bids', { waitUntil: 'networkidle' });

    const rowSelector = '.card';
    await page.waitForSelector(rowSelector, { timeout: 15000 });

    const tenderRows = await page.$$(rowSelector);
    const limit = Math.min(10, tenderRows.length);
    const scrapedData = [];

    for (let i = 0; i < limit; i++) {
        console.log(`\nProcessing tender ${i + 1} of ${limit}...`);
        const row = tenderRows[i];

        try {
            const rawText = await row.innerText();
            const lines = rawText.split('\n').filter(line => line.trim() !== '');

            const bidNumber = lines.find(l => l.includes('Bid No.:')) || `Unknown-Bid-${i}`;
            const title = lines.find(l => l.includes('Items:')) || 'Tender Title Not Found';

            // CRITICAL UPDATE: Look for ANY link that matches standard bids OR RA documents
            const docLink = await row.$('a[href*="showbidDocument"], a[href*="showradocumentPdf"], a[href*="list-ra-schedules"]');
            let savedFileName = null;

            if (docLink) {
                const href = await docLink.getAttribute('href');
                console.log(`Found Document Link: ${href}`);

                if (href.includes('showbidDocument') || href.includes('showradocumentPdf')) {
                    // SCENARIO 1: Direct Download (Standard Bid or Direct RA)
                    console.log('Detected Direct Download. Intercepting...');
                    const downloadPromise = page.waitForEvent('download', { timeout: 15000 });

                    // Use DOM evaluation to click, as sometimes Playwright's native click gets blocked by overlays
                    await docLink.evaluate(node => node.click());

                    const download = await downloadPromise;
                    savedFileName = download.suggestedFilename() || `tender_${i + 1}.pdf`;
                    await download.saveAs(path.join(downloadDir, savedFileName));
                    console.log(`✅ Saved Direct PDF: ${savedFileName}`);

                } else if (href.includes('list-ra-schedules')) {
                    // SCENARIO 2: Popup Tab (RA Schedules)
                    console.log('Detected Popup Tab. Switching context...');
                    const [popup] = await Promise.all([
                        context.waitForEvent('page'),
                        docLink.evaluate(node => node.click())
                    ]);

                    await popup.waitForLoadState('networkidle');
                    const popupDocLink = await popup.$('a:has-text("RA Document")');

                    if (popupDocLink) {
                        const downloadPromise = popup.waitForEvent('download', { timeout: 15000 });
                        await popupDocLink.click();
                        const download = await downloadPromise;

                        savedFileName = download.suggestedFilename() || `tender_popup_${i + 1}.pdf`;
                        await download.saveAs(path.join(downloadDir, savedFileName));
                        console.log(`✅ Saved Popup PDF: ${savedFileName}`);
                    }
                    await popup.close();
                }
            } else {
                console.log(`❌ No document link found for tender ${i + 1}.`);
            }

            scrapedData.push({
                bidNumber: bidNumber.replace('Bid No.: ', '').trim(),
                title: title.replace('Items: ', '').trim(),
                pdfFile: savedFileName ? `downloads/${savedFileName}` : null
            });

        } catch (error) {
            console.error(`⚠️ Error processing tender ${i + 1}:`, error.message);
        }

        await page.waitForTimeout(2000); // 2 second delay
    }

    fs.writeFileSync('tenders_data.json', JSON.stringify(scrapedData, null, 2));
    console.log('\n✅ Data saved to tenders_data.json');

    await browser.close();
})();