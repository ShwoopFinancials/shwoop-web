// Shwoop explainers: plain-English notes on scheduled events. Education only, not advice, no predictions.
// Matched against calendar event titles by pattern (first match wins, so specific entries come first).
// All links point to official or issuer sources. Re-verify links before launch.
(function(){
  'use strict';
  var RAW=[
 {
  "id": "nfp",
  "name": "Nonfarm Payrolls (Employment Situation)",
  "re": "nonfarm|non-farm|payrolls|employment situation|\\bnfp\\b",
  "measures": "The number of jobs added or lost in the US economy in the previous month, excluding farm workers and a few other groups. It comes from a survey of employers and is released with the unemployment rate.",
  "matters": "Jobs drive incomes and spending, and the Fed watches the labor market when deciding on interest rates. It is one of the most closely followed monthly reports.",
  "reaction": "A number far from the forecast has often moved rate expectations, and with them stock index futures, Treasury yields and the dollar, sometimes within seconds. Spreads can widen around the release. Earlier months are often revised, which can change the story.",
  "links": [
   {
    "t": "BLS: Total nonfarm payrolls series",
    "u": "https://data.bls.gov/timeseries/CES0000000001"
   },
   {
    "t": "BEA: US economic accounts",
    "u": "https://www.bea.gov/data/economic-accounts/national"
   }
  ]
 },
 {
  "id": "unemp",
  "name": "Unemployment Rate",
  "re": "unemployment rate",
  "measures": "The share of people in the labor force who are without a job and actively looking for work. It comes from a household survey and is published alongside payrolls.",
  "matters": "It is a simple read on labor-market slack. The Fed has a mandate for maximum employment, so the rate feeds into its thinking.",
  "reaction": "A move away from the forecast can shift rate expectations, but the headline rate changes slowly and is often overshadowed by the payrolls number released at the same time.",
  "links": [
   {
    "t": "BLS: Unemployment rate series",
    "u": "https://data.bls.gov/timeseries/LNS14000000"
   }
  ]
 },
 {
  "id": "earnings",
  "name": "Average Hourly Earnings",
  "re": "average hourly earnings|avg hourly earnings|hourly earnings",
  "measures": "How much the average hourly pay of US workers rose or fell versus the previous month and the previous year.",
  "matters": "Wages are a large part of business costs and household income. Fast wage growth can feed inflation, which matters to the Fed.",
  "reaction": "A hotter-than-forecast reading has sometimes been read as inflation pressure and pushed rate expectations and yields up. A cooler one can do the opposite.",
  "links": [
   {
    "t": "BLS: Payroll employment and earnings series",
    "u": "https://data.bls.gov/timeseries/CES0000000001"
   }
  ]
 },
 {
  "id": "cpi",
  "name": "Consumer Price Index (CPI) and Core CPI",
  "re": "\\bcpi\\b|consumer price|\\binflation\\b",
  "measures": "How fast the prices consumers pay for a basket of goods and services are changing. Core CPI leaves out food and energy, which swing a lot, to show the underlying trend. It is reported month over month and year over year.",
  "matters": "Inflation is half of the Fed's mandate (stable prices), so CPI strongly shapes expectations for interest rates.",
  "reaction": "A reading hotter than forecast has often raised expectations for higher rates, which has pressured stocks and lifted yields and the dollar. A cooler reading has often had the opposite effect.",
  "links": [
   {
    "t": "BLS: CPI all items series",
    "u": "https://data.bls.gov/timeseries/CUUR0000SA0"
   },
   {
    "t": "BLS: Core CPI series",
    "u": "https://data.bls.gov/timeseries/CUSR0000SA0L1E"
   }
  ]
 },
 {
  "id": "ppi",
  "name": "Producer Price Index (PPI)",
  "re": "\\bppi\\b|producer price",
  "measures": "How much prices received by US producers for their goods and services are changing, before they reach consumers.",
  "matters": "Costs at the producer level can be passed on to consumers later, so PPI is watched as an early look at inflation pressure. It also feeds into some PCE inflation components.",
  "reaction": "The reaction is usually smaller than for CPI, but a big surprise can still move rate expectations and yields.",
  "links": [
   {
    "t": "BLS: PPI final demand series",
    "u": "https://data.bls.gov/timeseries/WPUFD4"
   }
  ]
 },
 {
  "id": "pce",
  "name": "PCE Price Index (Core PCE)",
  "re": "\\bpce\\b|personal consumption expenditure",
  "measures": "A broad measure of the prices households pay for goods and services, published by the Bureau of Economic Analysis. Core PCE excludes food and energy.",
  "matters": "It is the inflation gauge the Fed has said it prefers, and the Fed's 2% inflation goal is defined in terms of PCE.",
  "reaction": "Because CPI and PPI come out first, much of PCE is partly known in advance, so reactions are often modest unless it surprises. Reactions are not guaranteed.",
  "links": [
   {
    "t": "BEA: PCE price index",
    "u": "https://www.bea.gov/data/personal-consumption-expenditures-price-index"
   }
  ]
 },
 {
  "id": "income",
  "name": "Personal Income and Spending",
  "re": "personal income|personal spending|consumer spending",
  "measures": "How much money Americans earned and how much they spent last month.",
  "matters": "Consumer spending is about two-thirds of the US economy, so it is a major driver of growth.",
  "reaction": "Markets usually focus on the inflation data released in the same report. Spending that differs a lot from the forecast can shift growth expectations.",
  "links": [
   {
    "t": "BEA: Consumer spending",
    "u": "https://www.bea.gov/data/consumer-spending/main"
   }
  ]
 },
 {
  "id": "gdp",
  "name": "Gross Domestic Product (GDP)",
  "re": "\\bgdp\\b|gross domestic",
  "measures": "The total value of goods and services produced in the US, reported as a growth rate for the quarter. There are usually three estimates: advance, second and third.",
  "matters": "It is the broadest scorecard of the economy and helps frame views on growth, earnings and policy.",
  "reaction": "It is backward-looking, so the advance estimate usually matters most, and later revisions often matter less. Surprises can move yields and equity futures, but not always.",
  "links": [
   {
    "t": "BEA: GDP",
    "u": "https://www.bea.gov/data/gdp/gross-domestic-product"
   }
  ]
 },
 {
  "id": "fomc",
  "name": "FOMC Interest Rate Decision",
  "re": "fomc.*(decision|statement|rate)|(interest|fed(eral)? funds) rate decision|rate decision|federal funds rate",
  "measures": "The Federal Open Market Committee sets the US target range for the federal funds rate, usually at eight scheduled meetings a year, and publishes a statement explaining its decision.",
  "matters": "The policy rate influences borrowing costs across the economy and the price of nearly every asset.",
  "reaction": "Markets often price the decision in advance, so the wording of the statement and any change from the last one frequently matter more than the decision itself. Volatility can be high around the 1:00 pm Central release. Reactions are not guaranteed.",
  "links": [
   {
    "t": "Federal Reserve: FOMC calendars and statements",
    "u": "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
   },
   {
    "t": "Federal Reserve: About the FOMC",
    "u": "https://www.federalreserve.gov/monetarypolicy/fomc.htm"
   }
  ]
 },
 {
  "id": "minutes",
  "name": "FOMC Meeting Minutes",
  "re": "fomc.*minutes|meeting minutes|minutes",
  "measures": "A detailed written record of what FOMC members discussed at their last meeting, published about three weeks later.",
  "matters": "It shows how divided the committee was and what risks they discussed, which can shape expectations for future decisions.",
  "reaction": "The decision is already known, so reactions are usually smaller. Markets look for surprises in tone, such as more or less concern about inflation or jobs.",
  "links": [
   {
    "t": "Federal Reserve: FOMC calendars and minutes",
    "u": "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
   }
  ]
 },
 {
  "id": "presser",
  "name": "Fed Press Conference",
  "re": "press conference|fed chair|powell|chair .*speaks",
  "measures": "The Fed Chair takes questions from reporters after FOMC meetings, usually 30 minutes after the statement.",
  "matters": "The Chair's tone and answers can add context about what the committee may do next.",
  "reaction": "Prices can swing during the press conference, sometimes reversing the first reaction to the statement. Reactions are not guaranteed.",
  "links": [
   {
    "t": "Federal Reserve: FOMC",
    "u": "https://www.federalreserve.gov/monetarypolicy/fomc.htm"
   }
  ]
 },
 {
  "id": "fedspeak",
  "name": "Fed Speakers",
  "re": "fed .*speak|speaks|fed's|fed governor|fed president|\\bfed .*(says|remarks)",
  "measures": "Scheduled public remarks, speeches or interviews from Fed officials.",
  "matters": "Officials sometimes hint at how they view inflation, jobs and the path of rates. Voting members matter more than non-voting ones.",
  "reaction": "Most speeches add little, but remarks that differ from the market's expectation can move yields briefly. Reactions are not guaranteed.",
  "links": [
   {
    "t": "Federal Reserve: Speeches and testimony",
    "u": "https://www.federalreserve.gov/newsevents/speeches.htm"
   }
  ]
 },
 {
  "id": "beige",
  "name": "Fed Beige Book",
  "re": "beige book",
  "measures": "A report summarizing anecdotes on economic conditions from businesses and contacts in each of the Fed's 12 districts, released about two weeks before each FOMC meeting.",
  "matters": "It adds colour on hiring, prices and demand that hard numbers may miss.",
  "reaction": "Usually a minor event, though a change in the overall tone can get attention.",
  "links": [
   {
    "t": "Federal Reserve: Monetary policy and the FOMC",
    "u": "https://www.federalreserve.gov/monetarypolicy/fomc.htm"
   }
  ]
 },
 {
  "id": "claims",
  "name": "Initial Jobless Claims",
  "re": "jobless claims|initial claims|unemployment claims",
  "measures": "How many people filed for unemployment insurance for the first time last week. It comes out every Thursday.",
  "matters": "It is one of the fastest weekly reads on layoffs. A sustained trend matters more than one week, which can be distorted by holidays and seasonal effects.",
  "reaction": "Typically a moderate mover. A big surprise can shift views on the labor market, especially in the week before the jobs report.",
  "links": [
   {
    "t": "Department of Labor: Weekly claims data",
    "u": "https://oui.doleta.gov/unemploy/claims.asp"
   }
  ]
 },
 {
  "id": "contclaims",
  "name": "Continuing Jobless Claims",
  "re": "continuing claims|continued claims",
  "measures": "The number of people who keep receiving unemployment benefits after their first claim.",
  "matters": "It hints at how hard it is for laid-off workers to find a new job.",
  "reaction": "Usually a smaller market mover than initial claims.",
  "links": [
   {
    "t": "Department of Labor: Weekly claims data",
    "u": "https://oui.doleta.gov/unemploy/claims.asp"
   }
  ]
 },
 {
  "id": "jolts",
  "name": "JOLTS Job Openings",
  "re": "jolts|job openings",
  "measures": "The Job Openings and Labor Turnover Survey counts job openings, hires and quits across the US.",
  "matters": "It shows how much demand for workers there is compared with the number of job seekers, which the Fed watches.",
  "reaction": "It usually moves markets less than payrolls, but a large surprise can still shift views of labor-market strength.",
  "links": [
   {
    "t": "BLS: JOLTS job openings series",
    "u": "https://data.bls.gov/timeseries/JTS000000000000000JOL"
   }
  ]
 },
 {
  "id": "ismsvc",
  "name": "ISM Services PMI",
  "re": "ism.*(services|non-manufacturing)|services pmi|non-manufacturing pmi",
  "measures": "A monthly survey of purchasing managers in service industries. Above 50 suggests expansion, below 50 suggests contraction. The ISM is a private trade group.",
  "matters": "Services are most of the US economy, so this is a timely read on business activity, prices paid and employment.",
  "reaction": "A surprise has often moved yields and equity futures, especially the prices-paid and employment sub-indexes.",
  "links": [
   {
    "t": "ISM: Report on Business",
    "u": "https://www.ismworld.org/supply-management-news-and-reports/reports/ism-report-on-business/"
   }
  ]
 },
 {
  "id": "ismmfg",
  "name": "ISM Manufacturing PMI",
  "re": "ism.*manufacturing|manufacturing pmi|\\bpmi\\b|purchasing managers",
  "measures": "A monthly survey of purchasing managers at factories (S&P Global and the ISM both publish versions). Above 50 suggests expansion, below 50 suggests contraction.",
  "matters": "It is one of the earliest monthly readings on the economy and includes sub-indexes for new orders, prices and jobs.",
  "reaction": "A surprise has sometimes moved yields and cyclical stocks. Reactions are not guaranteed.",
  "links": [
   {
    "t": "ISM: Report on Business",
    "u": "https://www.ismworld.org/supply-management-news-and-reports/reports/ism-report-on-business/"
   }
  ]
 },
 {
  "id": "retail",
  "name": "Retail Sales",
  "re": "retail sales",
  "measures": "The total value of sales at US retail stores and restaurants, plus online sellers, compared with last month. Published by the Census Bureau.",
  "matters": "Consumer spending is the largest part of the economy, so retail sales is a quick check on its health. Results are not adjusted for inflation.",
  "reaction": "A large miss in either direction can move yields and equity futures. Traders often watch the 'control group' number, which feeds into GDP.",
  "links": [
   {
    "t": "Census Bureau: Retail sales",
    "u": "https://www.census.gov/retail/sales.html"
   }
  ]
 },
 {
  "id": "conf",
  "name": "Consumer Confidence",
  "re": "consumer confidence|conference board",
  "measures": "A monthly survey from the Conference Board (a private research group) on how households feel about business conditions, jobs and their finances.",
  "matters": "Sentiment can hint at future spending, though it does not always match what people actually do.",
  "reaction": "Usually a modest mover. Markets often focus on the jobs-related components.",
  "links": [
   {
    "t": "Conference Board: Consumer Confidence",
    "u": "https://www.conference-board.org/topics/consumer-confidence"
   }
  ]
 },
 {
  "id": "sent",
  "name": "University of Michigan Consumer Sentiment",
  "re": "michigan|consumer sentiment|umich|inflation expectations",
  "measures": "A survey of households by the University of Michigan about their finances and the economy, including their expectations for inflation.",
  "matters": "The Fed watches inflation expectations, because what people expect can influence what happens.",
  "reaction": "Moves in the inflation-expectation numbers have sometimes caught attention more than the headline sentiment score.",
  "links": [
   {
    "t": "University of Michigan: Surveys of Consumers",
    "u": "https://www.sca.isr.umich.edu/"
   }
  ]
 },
 {
  "id": "durable",
  "name": "Durable Goods Orders",
  "re": "durable goods|core capital goods|factory orders",
  "measures": "New orders for long-lasting goods such as machinery, vehicles and aircraft. The report often shows a 'core' reading without transportation, which is steadier.",
  "matters": "Orders for equipment show whether businesses are investing.",
  "reaction": "Headline numbers can swing on big aircraft orders, so traders often look at core orders. Reactions are usually moderate.",
  "links": [
   {
    "t": "Census Bureau: Manufacturers' shipments, inventories and orders",
    "u": "https://www.census.gov/manufacturing/m3/index.html"
   }
  ]
 },
 {
  "id": "housing",
  "name": "Housing Starts and Building Permits",
  "re": "housing starts|building permits|new home sales",
  "measures": "Housing starts counts new homes where construction began last month. Permits count approvals for future building.",
  "matters": "Housing is sensitive to mortgage rates, so it shows how higher or lower rates are affecting the economy.",
  "reaction": "Usually a modest mover. Reports can be volatile and revised.",
  "links": [
   {
    "t": "Census Bureau: New residential construction",
    "u": "https://www.census.gov/construction/nrc/index.html"
   }
  ]
 },
 {
  "id": "trade",
  "name": "Trade Balance",
  "re": "trade balance|goods and services trade|trade deficit",
  "measures": "The gap between what the US exports and what it imports.",
  "matters": "Trade feeds into GDP calculations, so it can change growth estimates.",
  "reaction": "Often a minor mover unless it feeds a big change in GDP forecasts.",
  "links": [
   {
    "t": "Census Bureau: Economic indicators",
    "u": "https://www.census.gov/economic-indicators/"
   }
  ]
 },
 {
  "id": "treasury",
  "name": "Treasury Auctions (2-, 5-, 10-, 30-year)",
  "re": "treasury|\\b(2|3|5|7|10|20|30)-?(y|yr|year)\\b.*(auction|note|bond)|bond auction|note auction|bill auction",
  "measures": "The US Treasury sells government debt to investors through auctions. Results show how strong demand was, including the yield at which it sold.",
  "matters": "Treasury yields are a benchmark for borrowing costs across the economy. Weak demand can push yields up.",
  "reaction": "Auction results sometimes move yields briefly, especially for longer maturities. Reactions are not guaranteed.",
  "links": [
   {
    "t": "TreasuryDirect: Auctions",
    "u": "https://www.treasurydirect.gov/auctions/"
   },
   {
    "t": "Fiscal Data: Auction results",
    "u": "https://fiscaldata.treasury.gov/auctions-query/"
   }
  ]
 },
 {
  "id": "industrial",
  "name": "Industrial Production",
  "re": "industrial production|capacity utilization",
  "measures": "How much US factories, mines and utilities are producing, and how much of their capacity is being used. Published by the Federal Reserve.",
  "matters": "It shows the strength of the goods-producing side of the economy.",
  "reaction": "Usually a modest mover.",
  "links": [
   {
    "t": "Federal Reserve: Industrial production release",
    "u": "https://www.federalreserve.gov/releases/g17/current/default.htm"
   }
  ]
 },
 {
  "id": "earnings",
  "name": "Earnings Reports (Basics)",
  "re": "earnings|\\beps\\b|reports (before|after)",
  "measures": "Public companies report profit and revenue every quarter, usually with a conference call. 'EPS' is earnings per share. Results are compared with analyst estimates.",
  "matters": "Earnings show how businesses are actually doing, and large companies can move whole stock indexes.",
  "reaction": "Stocks often move more on whether results and guidance beat or miss expectations than on the numbers themselves. Heavyweight reports can move index futures. Reactions are not guaranteed.",
  "links": [
   {
    "t": "Investor.gov: What is an earnings report?",
    "u": "https://www.investor.gov/introduction-investing/investing-basics/glossary/earnings-report"
   }
  ]
 }
];
  var LIST=RAW.map(function(e){e.rx=new RegExp(e.re,'i');return e;});
  function find(title){
    var s=String(title==null?'':title);if(!s)return null;
    for(var i=0;i<LIST.length;i++){if(LIST[i].rx.test(s))return LIST[i];}
    return null;
  }
  window.SHWOOP_EXPLAINERS={list:LIST,find:find,disclaimer:'Reactions are not guaranteed. This is general education, not investment advice or a prediction.'};
})();
