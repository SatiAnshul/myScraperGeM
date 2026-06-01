// remove the module folder and everything else , only keep index.html and scraper.js 
run these commands sequence wise in the terminal while the root path must be of the cloned repo 
   1 npm init -y ( created env )
   2 npm install playwright ( for bypassing the human verification )
   3 $env:PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT="120000" ( set the by default timeout as it might take some time)
   4 npx playwright install chromium ( chrome automation testing browser )
   5 node scraper.js ( this script will run as a scraper and browser will close itself , once scraping is done , download folder and tender.json will get created 
   6 npx serve ( will provide a final local host url , copy it and paste in a new tab of browser to see it running ) 
   7 control + c into the terminal window ( for forcefully exit or shut down the local host website view )
